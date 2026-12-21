"""
Services do módulo Conferência de Entradas
Regra de negócio do Confere_NFE (busca de nota, itens e totais) estendida
para o histórico de entradas por produto.
"""
import json
import time
import logging
from decimal import Decimal
from typing import Any, Dict, List, Optional

from fastapi import HTTPException

from database import executar_query
from .queries import QUERIES, QUERIES_APP


logger = logging.getLogger(__name__)

# Chave lógica -> banco real no SQL Server
BANCOS = {
    "real": "bddemo",
    "fiscal": "Bdenter",
}

# Diferença de markup (pontos percentuais) a partir da qual o item é sinalizado
LIMITE_DIF_MKP = 1.0

# Banco da aplicação (tabelas do Sophon: usuários, conferências)
BANCO_APP = "Bddemo"

# Ambiente da Remarcação -> base da conferência (treina não tem conferências)
BASE_DO_AMBIENTE = {"demo": "real", "producao": "fiscal"}

# Chave do módulo dentro de API_USUARIOS.preferencias_json
CHAVE_PREFERENCIAS = "conferencia_entradas"

# Quantidade máxima de entradas no histórico de um produto
LIMITE_ENTRADAS_PADRAO = 30
LIMITE_ENTRADAS_MAXIMO = 200

# Período (meses) da comparação de fornecedores de um produto
MESES_FORNECEDORES_PADRAO = 12
MESES_FORNECEDORES_MAXIMO = 60

# Período (dias) da lista de notas recentes
DIAS_RECENTES_PADRAO = 7
DIAS_RECENTES_MAXIMO = 90


def _resolver_banco(base: str) -> str:
    banco = BANCOS.get(base)
    if not banco:
        raise HTTPException(status_code=400, detail="Base inválida. Use 'real' ou 'fiscal'.")
    return banco


def _checar_erro(resultado: Any) -> None:
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])


def _num(valor: Any) -> float:
    try:
        return float(valor or 0)
    except (TypeError, ValueError):
        return 0.0


def _opt(valor: Any) -> Optional[float]:
    return None if valor is None else _num(valor)


def _normalizar(linha: Dict[str, Any]) -> Dict[str, Any]:
    """Decimal -> float para serialização consistente."""
    return {k: (float(v) if isinstance(v, Decimal) else v) for k, v in linha.items()}


async def _consultar(base: str, query: str, params: tuple, usuario: str, endpoint: str) -> List[Dict[str, Any]]:
    resultado = await executar_query(
        banco=_resolver_banco(base), query=query, params=params,
        usuario=usuario, endpoint=endpoint,
    )
    _checar_erro(resultado)
    return [_normalizar(r) for r in (resultado or [])]


async def _consultar_app(query: str, params: tuple, usuario: str, endpoint: str, is_select: bool = True) -> Any:
    resultado = await executar_query(
        banco=BANCO_APP, query=query, params=params,
        usuario=usuario, endpoint=endpoint, is_select=is_select,
    )
    _checar_erro(resultado)
    return [_normalizar(r) for r in (resultado or [])] if is_select else resultado


def _variacao_pct(atual: Any, anterior: Any) -> Optional[float]:
    """Variação percentual de `atual` sobre `anterior` (None se não há base de comparação)."""
    if atual is None or not anterior:
        return None
    return round((_num(atual) / _num(anterior) - 1) * 100, 2)


# Tabela de itens conferidos já verificada/criada neste processo
_TABELA_ITENS_OK = False
_ULTIMA_TENTATIVA_TABELA = -1e9
# Códigos por comando (o SQL Server aceita até 2100 parâmetros)
_LOTE_ITENS = 1000


class ConferenciaService:

    # ---------- Status de conferência (tabela dbo.conferencias_entradas) ----------

    @staticmethod
    async def status_conferencias(
        base: str, numords: List[int], usuario: str, tolerante: bool = False,
    ) -> Dict[int, Dict[str, Any]]:
        """
        Status de conferência por numord. Com `tolerante`, uma falha (ex.: migration
        ainda não aplicada) não impede a consulta da nota: só fica sem status.
        """
        if not numords:
            return {}
        query = QUERIES_APP["status_conferencias"].format(placeholders=",".join("?" * len(numords)))
        try:
            linhas = await _consultar_app(query, (base, *numords), usuario, "/conferencia-entradas/status")
        except HTTPException as e:
            if not tolerante:
                raise
            logger.warning(f"Status de conferência indisponível: {e.detail}")
            return {}
        return {
            int(l["numord"]): {k: l.get(k) for k in ("usuario_nome", "data_hora", "observacao")}
            for l in linhas
        }

    @staticmethod
    async def marcar_conferida(numord: int, base: str, usuario: dict, observacao: Optional[str]) -> Dict[str, Any]:
        login = usuario.get("usuario_id") or "SISTEMA"
        nome = usuario.get("nome") or login
        existente = await ConferenciaService.status_conferencias(base, [numord], nome)
        if numord in existente:
            raise HTTPException(status_code=409, detail="Esta nota já foi marcada como conferida.")

        # Totais calculados no servidor: o registro guarda a situação da nota no momento da conferência
        conferencia = await ConferenciaService.conferir_nota(numord, base, nome)
        resumo = conferencia["resumo"]
        if not resumo["quantidade_itens"]:
            raise HTTPException(status_code=404, detail="Nota sem itens; não há o que conferir.")

        try:
            await _consultar_app(
                QUERIES_APP["inserir_conferencia"],
                (
                    base, numord, resumo["nota"], (resumo["fornecedor"] or "")[:150], login, nome,
                    (observacao or "").strip()[:500] or None,
                    resumo["quantidade_itens"], resumo["itens_abaixo_markup"],
                    resumo["custo_total"], resumo["venda_total"],
                ),
                nome, "/conferencia-entradas/conferir", is_select=False,
            )
        except HTTPException as e:
            # Outra pessoa marcou ao mesmo tempo (restrição UNIQUE base+numord)
            if "UQ_ConfEntradas" in str(e.detail) or "2627" in str(e.detail):
                raise HTTPException(status_code=409, detail="Esta nota já foi marcada como conferida.")
            raise
        status = await ConferenciaService.status_conferencias(base, [numord], nome)
        return status.get(numord, {})

    @staticmethod
    async def desmarcar_conferida(numord: int, base: str, usuario: dict) -> None:
        nome = usuario.get("nome") or usuario.get("usuario_id") or "SISTEMA"
        await _consultar_app(
            QUERIES_APP["remover_conferencia"], (base, numord), nome,
            "/conferencia-entradas/desfazer-conferencia", is_select=False,
        )

    @staticmethod
    async def conferencia_para_remarcacao(
        ambiente: str, usuario: str, numero: Optional[str] = None, numord: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        """
        Quem conferiu a nota que a Remarcação acabou de carregar. Nunca falha a tela de
        Remarcação: sem base equivalente, nota ambígua ou erro na consulta, devolve None.
        """
        base = BASE_DO_AMBIENTE.get(ambiente)
        if not base:
            return None
        numnota = None
        if numord is None:
            if not numero or not numero.isdigit():
                return None
            try:
                notas = await ConferenciaService.buscar_notas(numero, base, usuario)
            except HTTPException as e:
                logger.warning(f"Nota {numero} não localizada para status de conferência: {e.detail}")
                return None
            if len(notas) != 1:
                return None
            numord, numnota = int(notas[0]["numord"]), notas[0].get("numnota")
        try:
            status = await ConferenciaService.status_conferencias(base, [numord], usuario)
        except HTTPException as e:
            # Sem como saber se foi conferida (ex.: tabela ainda não criada): não mostra nada
            logger.warning(f"Status de conferência indisponível para a Remarcação: {e.detail}")
            return None
        return {"numord": numord, "numnota": numnota, "conferencia": status.get(numord)}

    # ---------- Notas recentes ----------

    @staticmethod
    async def notas_recentes(dias: int, base: str, usuario: str) -> List[Dict[str, Any]]:
        notas = await _consultar(
            base, QUERIES["notas_recentes"], (LIMITE_DIF_MKP, LIMITE_DIF_MKP, dias), usuario,
            "/conferencia-entradas/recentes",
        )
        status = await ConferenciaService.status_conferencias(
            base, [int(n["numord"]) for n in notas], usuario, tolerante=True
        )
        for n in notas:
            n["status_conferencia"] = status.get(int(n["numord"]))
        return notas

    # ---------- Preferências ----------

    @staticmethod
    async def _ler_preferencias_json(login: str) -> Dict[str, Any]:
        """Lê o JSON inteiro do usuário. Falha (em vez de devolver vazio) para não sobrescrever outras chaves."""
        linhas = await _consultar_app(QUERIES_APP["ler_preferencias"], (login,), login, "/conferencia-entradas/preferencias")
        if not linhas:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")
        bruto = linhas[0].get("preferencias_json")
        if not bruto:
            return {}
        try:
            dados = json.loads(bruto)
        except json.JSONDecodeError:
            raise HTTPException(status_code=500, detail="Preferências do usuário estão corrompidas.")
        return dados if isinstance(dados, dict) else {}

    @staticmethod
    async def obter_preferencias(login: str) -> Dict[str, Any]:
        dados = await ConferenciaService._ler_preferencias_json(login)
        modulo = dados.get(CHAVE_PREFERENCIAS)
        return modulo if isinstance(modulo, dict) else {}

    @staticmethod
    async def salvar_preferencias(login: str, preferencias: Dict[str, Any]) -> Dict[str, Any]:
        """Atualiza só a chave do módulo, preservando preferências de outros módulos (ex.: Remarcação)."""
        dados = await ConferenciaService._ler_preferencias_json(login)
        atual = dados.get(CHAVE_PREFERENCIAS) if isinstance(dados.get(CHAVE_PREFERENCIAS), dict) else {}
        atual.update({k: v for k, v in preferencias.items() if v is not None})
        dados[CHAVE_PREFERENCIAS] = atual
        await _consultar_app(
            QUERIES_APP["gravar_preferencias"], (json.dumps(dados, ensure_ascii=False), login), login,
            "/conferencia-entradas/preferencias", is_select=False,
        )
        return atual


    # ---------- Por nota ----------

    @staticmethod
    async def buscar_notas(numero: str, base: str, usuario: str) -> List[Dict[str, Any]]:
        numero = (numero or "").strip()
        if not numero.isdigit():
            raise HTTPException(status_code=400, detail="Informe um número de nota válido (somente dígitos).")
        return await _consultar(
            base, QUERIES["buscar_notas_por_numero"], (numero,), usuario, "/conferencia-entradas/notas"
        )

    @staticmethod
    async def conferir_nota(numord: int, base: str, usuario: str) -> Dict[str, Any]:
        itens = await _consultar(
            base, QUERIES["itens_nota"], (numord,), usuario, f"/conferencia-entradas/nf/{numord}"
        )
        if not itens:
            # Nota inexistente ou só de devolução (série DV...), que não conta como entrada
            raise HTTPException(status_code=404, detail="Nota de entrada não encontrada (devoluções, série DV, não entram).")
        # Variação do preço de lista desta nota sobre a compra anterior do mesmo produto,
        # comparando por unidade de estoque (lista / fator de conversão)
        for i in itens:
            i["VAR_LISTA"] = _variacao_pct(i.get("RS_LISTA_UN"), i.get("RS_LISTA_ANT"))
            # Custo na nota sobre o da compra anterior (mesma regra do histórico do produto)
            i["VAR_CUSTO"] = _variacao_pct(i.get("RS_CUSTO_NOTA"), i.get("RS_CUSTO_NOTA_ANT"))
        primeiro = itens[0] if itens else {}
        resumo = {
            "nota": str(primeiro["nota"]) if primeiro.get("nota") is not None else None,
            "fornecedor": primeiro.get("Fornecedor"),
            "data": primeiro.get("DATA_NOTA"),
            "quantidade_itens": len(itens),
            # Totais = preço unitário x quantidade, somados por item
            "custo_total": round(sum(_num(i.get("RS_CUSTO")) * _num(i.get("QUAN")) for i in itens), 2),
            "venda_total": round(sum(_num(i.get("RS_VEN_REAL")) * _num(i.get("QUAN")) for i in itens), 2),
            "itens_acima_markup": sum(1 for i in itens if _num(i.get("DIF_MKP")) > LIMITE_DIF_MKP),
            "itens_abaixo_markup": sum(1 for i in itens if _num(i.get("DIF_MKP")) < -LIMITE_DIF_MKP),
        }
        status = await ConferenciaService.status_conferencias(base, [numord], usuario, tolerante=True)
        conferidos = await ConferenciaService.itens_conferidos(base, numord, usuario, tolerante=True)
        return {
            "numord": numord, "base": base, "resumo": resumo, "itens": itens,
            "status_conferencia": status.get(numord),
            "itens_conferidos": conferidos or {},
            "conferencia_itens_disponivel": conferidos is not None,
        }

    # ---------- Conferência item a item (tabela dbo.conferencias_entradas_itens) ----------

    @staticmethod
    async def _garantir_tabela_itens(usuario: str) -> bool:
        """Cria a tabela de itens conferidos na primeira vez (dispensa rodar migration à mão)."""
        global _TABELA_ITENS_OK, _ULTIMA_TENTATIVA_TABELA
        if _TABELA_ITENS_OK:
            return True
        # Sem permissão para criar: não tenta de novo a cada nota aberta (só a cada 5 minutos)
        agora = time.monotonic()
        if agora - _ULTIMA_TENTATIVA_TABELA < 300:
            return False
        _ULTIMA_TENTATIVA_TABELA = agora
        try:
            await _consultar_app(
                QUERIES_APP["criar_tabela_itens"], (), usuario,
                "/conferencia-entradas/preparar-itens", is_select=False,
            )
            _TABELA_ITENS_OK = True
        except HTTPException as e:
            logger.warning(
                "Não foi possível criar dbo.conferencias_entradas_itens "
                f"(rode migrations/2026_12_conferencia_itens.sql): {e.detail}"
            )
        return _TABELA_ITENS_OK

    @staticmethod
    async def itens_conferidos(
        base: str, numord: int, usuario: str, tolerante: bool = False,
    ) -> Optional[Dict[str, Dict[str, Any]]]:
        """Itens já conferidos da nota. Com `tolerante`, devolve None se o recurso estiver indisponível."""
        if not await ConferenciaService._garantir_tabela_itens(usuario):
            if tolerante:
                return None
            raise HTTPException(
                status_code=503,
                detail="Conferência por item indisponível: peça ao administrador para rodar a migration de itens.",
            )
        try:
            linhas = await _consultar_app(
                QUERIES_APP["itens_conferidos"], (base, numord), usuario, "/conferencia-entradas/itens-conferidos",
            )
        except HTTPException as e:
            if not tolerante:
                raise
            logger.warning(f"Itens conferidos indisponíveis: {e.detail}")
            return None
        return {
            str(l["codpro"]).strip(): {"usuario_nome": l.get("usuario_nome"), "data_hora": l.get("data_hora")}
            for l in linhas
        }

    @staticmethod
    async def conferir_itens(
        numord: int, base: str, usuario: dict, codigos: List[str], conferido: bool,
    ) -> Dict[str, Dict[str, Any]]:
        """Marca ou desmarca itens (pelo código do produto) e devolve a lista atualizada."""
        login = usuario.get("usuario_id") or "SISTEMA"
        nome = usuario.get("nome") or login
        if not await ConferenciaService._garantir_tabela_itens(nome):
            raise HTTPException(
                status_code=503,
                detail="Conferência por item indisponível: peça ao administrador para rodar a migration de itens.",
            )
        unicos = list(dict.fromkeys(c.strip() for c in codigos if c and c.strip()))
        for inicio in range(0, len(unicos), _LOTE_ITENS):
            lote = unicos[inicio:inicio + _LOTE_ITENS]
            if conferido:
                query = QUERIES_APP["marcar_itens"].format(valores=",".join("(?)" for _ in lote))
                params = (base, numord, login, nome, *lote, base, numord)
            else:
                query = QUERIES_APP["desmarcar_itens"].format(placeholders=",".join("?" * len(lote)))
                params = (base, numord, *lote)
            try:
                await _consultar_app(query, params, nome, "/conferencia-entradas/conferir-itens", is_select=False)
            except HTTPException as e:
                # Outra pessoa marcou o mesmo item ao mesmo tempo: o resultado desejado já está gravado
                if not ("UQ_ConfEntradasItens" in str(e.detail) or "2627" in str(e.detail)):
                    raise
        return await ConferenciaService.itens_conferidos(base, numord, nome) or {}

    @staticmethod
    async def buscar_por_numero(numero: str, base: str, usuario: str) -> Dict[str, Any]:
        """0 notas -> 404 | 1 nota -> já confere | N notas -> pede seleção."""
        notas = await ConferenciaService.buscar_notas(numero, base, usuario)
        if not notas:
            raise HTTPException(status_code=404, detail="Nenhuma nota de entrada encontrada para esse número (devoluções, série DV, não entram).")
        if len(notas) > 1:
            return {"action": "select_note", "notas": notas}
        conferencia = await ConferenciaService.conferir_nota(int(notas[0]["numord"]), base, usuario)
        return {"action": "found", "notas": notas, "conferencia": conferencia}

    # ---------- Por produto ----------

    @staticmethod
    async def historico_produto(
        codpro: str, base: str, usuario: str,
        limite: int = LIMITE_ENTRADAS_PADRAO, meses: int = MESES_FORNECEDORES_PADRAO,
    ) -> Dict[str, Any]:
        codpro = (codpro or "").strip()
        if not codpro:
            raise HTTPException(status_code=400, detail="Informe o código do produto.")
        limite = max(1, min(int(limite), LIMITE_ENTRADAS_MAXIMO))

        entradas = await _consultar(
            base, QUERIES["entradas_produto"], (limite, codpro), usuario,
            f"/conferencia-entradas/produto/{codpro}",
        )
        if not entradas:
            raise HTTPException(status_code=404, detail="Nenhuma entrada encontrada para esse produto.")

        # Dados de cadastro (custo, venda, markup) são do produto: iguais em todas as linhas
        atual = entradas[0]
        # Por unidade de estoque, para não confundir caixa com unidade
        lista_ultima = _opt(atual.get("RS_LISTA_UN"))
        lista_anterior = _opt(entradas[1].get("RS_LISTA_UN")) if len(entradas) > 1 else None
        variacao = _variacao_pct(lista_ultima, lista_anterior)
        meses = max(1, min(int(meses), MESES_FORNECEDORES_MAXIMO))
        fornecedores = await _consultar(
            base, QUERIES["fornecedores_produto"], (codpro, meses), usuario,
            f"/conferencia-entradas/produto/{codpro}/fornecedores",
        )
        resumo = {
            "codpro": atual.get("COD"),
            "descricao": atual.get("DESCRICAO"),
            "disponibilidade": atual.get("disponibilidade"),
            "custo_atual": _opt(atual.get("RS_CUSTO")),
            "venda_atual": _opt(atual.get("RS_VEN_REAL")),
            "venda_sugerida": _opt(atual.get("RS_VENDA_SUG")),
            "mkp": _opt(atual.get("MKP")),
            "mkp_real": _opt(atual.get("MKP_REAL")),
            "dif_mkp": _opt(atual.get("DIF_MKP")),
            "ultima_remarcacao": atual.get("REM"),
            "quantidade_entradas": len(entradas),
            "ultima_entrada": atual.get("DATA_NOTA"),
            "ultimo_preco_lista": lista_ultima,
            "variacao_lista_pct": variacao,
        }
        return {
            "base": base, "resumo": resumo, "entradas": entradas,
            "fornecedores": fornecedores, "meses_fornecedores": meses,
        }

    @staticmethod
    async def buscar_produtos(
        termo: str, base: str, usuario: str,
        limite: int = LIMITE_ENTRADAS_PADRAO, meses: int = MESES_FORNECEDORES_PADRAO,
    ) -> Dict[str, Any]:
        """Código ou descrição. 0 -> 404 | 1 -> já traz histórico | N -> pede seleção."""
        termo = (termo or "").strip()
        if len(termo) < 2 and not termo.isdigit():
            raise HTTPException(status_code=400, detail="Digite o código ou ao menos 2 letras da descrição.")

        # Códigos são gravados com 5 dígitos (mesma regra da Remarcação)
        codigo = termo.zfill(5) if termo.isdigit() else termo
        produtos = await _consultar(
            base, QUERIES["buscar_produtos"], (codigo, f"%{termo}%", codigo), usuario,
            "/conferencia-entradas/produtos",
        )
        if not produtos:
            raise HTTPException(status_code=404, detail="Nenhum produto encontrado.")

        exato = [p for p in produtos if str(p.get("codpro")).strip() == codigo]
        unico = exato[0] if len(exato) == 1 else (produtos[0] if len(produtos) == 1 else None)
        if unico is None:
            return {"action": "select_product", "produtos": produtos}

        historico = await ConferenciaService.historico_produto(
            str(unico["codpro"]).strip(), base, usuario, limite, meses
        )
        return {"action": "found", "produtos": [unico], "historico": historico}
