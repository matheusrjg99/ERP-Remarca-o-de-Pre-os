"""
Services do módulo Conferência de Entradas
Regra de negócio do Confere_NFE (busca de nota, itens e totais) estendida
para o histórico de entradas por produto.
"""
from decimal import Decimal
from typing import Any, Dict, List, Optional

from fastapi import HTTPException

from database import executar_query
from .queries import QUERIES


# Chave lógica -> banco real no SQL Server
BANCOS = {
    "real": "bddemo",
    "fiscal": "Bdenter",
}

# Diferença de markup (pontos percentuais) a partir da qual o item é sinalizado
LIMITE_DIF_MKP = 1.0

# Quantidade máxima de entradas no histórico de um produto
LIMITE_ENTRADAS_PADRAO = 30
LIMITE_ENTRADAS_MAXIMO = 200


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


class ConferenciaService:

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
        return {"numord": numord, "base": base, "resumo": resumo, "itens": itens}

    @staticmethod
    async def buscar_por_numero(numero: str, base: str, usuario: str) -> Dict[str, Any]:
        """0 notas -> 404 | 1 nota -> já confere | N notas -> pede seleção."""
        notas = await ConferenciaService.buscar_notas(numero, base, usuario)
        if not notas:
            raise HTTPException(status_code=404, detail="Nenhuma nota encontrada para esse número.")
        if len(notas) > 1:
            return {"action": "select_note", "notas": notas}
        conferencia = await ConferenciaService.conferir_nota(int(notas[0]["numord"]), base, usuario)
        return {"action": "found", "notas": notas, "conferencia": conferencia}

    # ---------- Por produto ----------

    @staticmethod
    async def historico_produto(codpro: str, base: str, usuario: str, limite: int = LIMITE_ENTRADAS_PADRAO) -> Dict[str, Any]:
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
        lista_ultima = _opt(atual.get("RS_LISTA"))
        lista_anterior = _opt(entradas[1].get("RS_LISTA")) if len(entradas) > 1 else None
        variacao = (
            round((lista_ultima / lista_anterior - 1) * 100, 2)
            if lista_ultima is not None and lista_anterior else None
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
        return {"base": base, "resumo": resumo, "entradas": entradas}

    @staticmethod
    async def buscar_produtos(termo: str, base: str, usuario: str, limite: int = LIMITE_ENTRADAS_PADRAO) -> Dict[str, Any]:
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

        historico = await ConferenciaService.historico_produto(str(unico["codpro"]).strip(), base, usuario, limite)
        return {"action": "found", "produtos": [unico], "historico": historico}
