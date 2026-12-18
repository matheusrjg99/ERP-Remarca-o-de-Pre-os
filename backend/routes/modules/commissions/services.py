"""
Services para módulo de Comissões
Contém toda a regra de negócio e queries SQL
"""
from typing import List, Dict, Any, Union, Optional
from datetime import date
from database import executar_query


class ComissaoService:
    """Serviço de Comissões - encapsula lógica de negócio e acesso ao banco"""

    @staticmethod
    async def listar_configuracoes() -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Lista todas as configurações de comissão dos colaboradores ativos"""
        query = """
            SELECT cc.id, cc.colaborador_id, c.nome as nome_colaborador, 
                   cc.salario_base, cc.percentual_desconto, cc.percentual_desconto_autodelacao, cc.criado_em, cc.atualizado_em
            FROM comissoes_config cc
            INNER JOIN colaboradores c ON cc.colaborador_id = c.id
            WHERE c.ativo = 1
            ORDER BY c.nome
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(),
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes"
        )

    @staticmethod
    async def buscar_config_por_colaborador(colaborador_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Busca configuração de comissão por colaborador"""
        query = """
            SELECT id FROM comissoes_config WHERE colaborador_id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(colaborador_id,),
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes"
        )

    @staticmethod
    async def criar_configuracao(
        colaborador_id: int,
        salario_base: float,
        percentual_desconto: float,
        percentual_desconto_autodelacao: Optional[float] = None
    ) -> Union[bool, Dict[str, str]]:
        """Cria nova configuração de comissão"""
        query = """
            INSERT INTO comissoes_config
                (colaborador_id, salario_base, percentual_desconto, percentual_desconto_autodelacao, criado_em)
            VALUES (?, ?, ?, ?, GETDATE())
        """
        params = (colaborador_id, salario_base, percentual_desconto, percentual_desconto_autodelacao)
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes",
            is_select=False
        )

    @staticmethod
    async def atualizar_configuracao(
        config_id: int,
        salario_base: float,
        percentual_desconto: float,
        percentual_desconto_autodelacao: Optional[float] = None
    ) -> Union[bool, Dict[str, str]]:
        """Atualiza configuração de comissão existente"""
        query = """
            UPDATE comissoes_config 
            SET salario_base = ?, percentual_desconto = ?, percentual_desconto_autodelacao = ?,
                atualizado_em = GETDATE()
            WHERE id = ?
        """
        params = (salario_base, percentual_desconto, percentual_desconto_autodelacao, config_id)
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes",
            is_select=False
        )

    @staticmethod
    async def atualizar_configuracao_por_colaborador(
        colaborador_id: int,
        salario_base: float,
        percentual_desconto: float,
        percentual_desconto_autodelacao: Optional[float] = None
    ) -> Union[bool, Dict[str, str]]:
        """Cria ou atualiza configuração de comissão para um colaborador"""
        query = """
            UPDATE comissoes_config 
            SET salario_base = ?, percentual_desconto = ?, percentual_desconto_autodelacao = ?,
                atualizado_em = GETDATE()
            WHERE colaborador_id = ?
        """
        params = (salario_base, percentual_desconto, percentual_desconto_autodelacao, colaborador_id)
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes",
            is_select=False
        )

    @staticmethod
    async def buscar_config_por_id(config_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Busca configuração de comissão por ID"""
        query = """
            SELECT cc.id, cc.colaborador_id, c.nome as nome_colaborador, 
                   cc.salario_base, cc.percentual_desconto, cc.percentual_desconto_autodelacao, cc.criado_em, cc.atualizado_em
            FROM comissoes_config cc
            INNER JOIN colaboradores c ON cc.colaborador_id = c.id
            WHERE cc.id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(config_id,),
            usuario="SISTEMA",
            endpoint=f"/comissoes/configuracoes/{config_id}"
        )

    @staticmethod
    async def buscar_config_apos_salvar(colaborador_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Retorna configuração após salvar (criar ou atualizar)"""
        query = """
            SELECT cc.id, cc.colaborador_id, c.nome as nome_colaborador, 
                   cc.salario_base, cc.percentual_desconto, cc.percentual_desconto_autodelacao, cc.criado_em, cc.atualizado_em
            FROM comissoes_config cc
            INNER JOIN colaboradores c ON cc.colaborador_id = c.id
            WHERE cc.colaborador_id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(colaborador_id,),
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes"
        )

    @staticmethod
    async def excluir_configuracao(config_id: int) -> Union[bool, Dict[str, str]]:
        """Exclui uma configuração de comissão"""
        query = "DELETE FROM comissoes_config WHERE id = ?"
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(config_id,),
            usuario="SISTEMA",
            endpoint="/comissoes/configuracoes",
            is_select=False
        )

    # ========================================================================
    # CRUD - RELAÇÕES RESPONSÁVEL ↔ SUBORDINADO
    # Nota: modo silencioso — não grava auditoria (decisão 6C)
    # ========================================================================

    # Endpoint "silencioso" que já está na blacklist do database.py
    _ENDPOINT_SILENCIOSO = "/api/usuarios/cadastro"

    @staticmethod
    async def listar_responsaveis() -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Lista todas as relações responsável ↔ subordinado com nomes resolvidos"""
        query = """
            SELECT 
                r.id,
                r.responsavel_id,
                resp.nome AS nome_responsavel,
                r.subordinado_id,
                sub.nome AS nome_subordinado,
                r.percentual_desconto,
                r.ativo,
                r.criado_em,
                r.atualizado_em
            FROM dbo.colaboradores_responsaveis r
            INNER JOIN dbo.colaboradores resp ON r.responsavel_id = resp.id
            INNER JOIN dbo.colaboradores sub ON r.subordinado_id = sub.id
            WHERE resp.ativo = 1 AND sub.ativo = 1
            ORDER BY resp.nome, sub.nome
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(),
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO
        )

    @staticmethod
    async def listar_responsaveis_por_colaborador(colaborador_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Lista relações onde o colaborador é o RESPONSÁVEL"""
        query = """
            SELECT 
                r.id,
                r.subordinado_id,
                sub.nome AS nome_subordinado,
                r.percentual_desconto,
                r.ativo
            FROM dbo.colaboradores_responsaveis r
            INNER JOIN dbo.colaboradores sub ON r.subordinado_id = sub.id
            WHERE r.responsavel_id = ?
            ORDER BY sub.nome
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(colaborador_id,),
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO
        )

    @staticmethod
    async def buscar_relacao(relacao_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Busca uma relação específica por ID"""
        query = """
            SELECT 
                r.id,
                r.responsavel_id,
                resp.nome AS nome_responsavel,
                r.subordinado_id,
                sub.nome AS nome_subordinado,
                r.percentual_desconto,
                r.ativo,
                r.criado_em,
                r.atualizado_em
            FROM dbo.colaboradores_responsaveis r
            INNER JOIN dbo.colaboradores resp ON r.responsavel_id = resp.id
            INNER JOIN dbo.colaboradores sub ON r.subordinado_id = sub.id
            WHERE r.id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(relacao_id,),
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO
        )

    @staticmethod
    async def criar_relacao(
        responsavel_id: int,
        subordinado_id: int,
        percentual_desconto: float
    ) -> Union[bool, Dict[str, str]]:
        """Cria relação. Levanta erro se já existir (UNIQUE) ou self (CHECK)."""
        query = """
            INSERT INTO dbo.colaboradores_responsaveis 
                (responsavel_id, subordinado_id, percentual_desconto, ativo, criado_em)
            VALUES (?, ?, ?, 1, GETDATE())
        """
        params = (responsavel_id, subordinado_id, percentual_desconto)
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO,
            is_select=False
        )

    @staticmethod
    async def atualizar_relacao(
        relacao_id: int,
        percentual_desconto: Optional[float] = None,
        ativo: Optional[bool] = None
    ) -> Union[bool, Dict[str, str]]:
        """Atualiza relação (patch parcial — só o que foi passado)"""
        campos = []
        params = []

        if percentual_desconto is not None:
            campos.append("percentual_desconto = ?")
            params.append(percentual_desconto)

        if ativo is not None:
            campos.append("ativo = ?")
            params.append(1 if ativo else 0)

        if not campos:
            return True  # nada a atualizar

        campos.append("atualizado_em = GETDATE()")
        params.append(relacao_id)

        query = f"""
            UPDATE dbo.colaboradores_responsaveis
            SET {', '.join(campos)}
            WHERE id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=tuple(params),
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO,
            is_select=False
        )

    @staticmethod
    async def excluir_relacao(relacao_id: int) -> Union[bool, Dict[str, str]]:
        """Exclui relação permanentemente"""
        query = "DELETE FROM dbo.colaboradores_responsaveis WHERE id = ?"
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(relacao_id,),
            usuario="SISTEMA",
            endpoint=ComissaoService._ENDPOINT_SILENCIOSO,
            is_select=False
        )


    # ========================================================================
    # CÁLCULO DE DESCONTOS (base comum: relatório + minha comissão)
    #
    # Regras:
    # - NCs com status 'Deferido' NÃO debitam.
    # - Desconto próprio por NC: salario_base × % efetivo
    #     % efetivo = % auto-delação (se a NC for auto-delação e o % estiver
    #                 configurado) senão % normal do colaborador.
    # - Desconto do supervisor por NC de subordinado:
    #     salario_base_supervisor × % da relação × fator
    #     fator = % auto-delação / % normal do subordinado (se auto-delação),
    #             senão 1 (mesma proporção de redução do colaborador).
    # - A NC debita APENAS o supervisor responsável (nc.responsavel_id).
    #   NCs sem responsável (antigas) mantêm a regra anterior: debitam
    #   todos os supervisores ativos do subordinado.
    # ========================================================================

    @staticmethod
    def _cte_nc_base(filtro_periodo: str) -> str:
        """CTE com cada NC debitável e seus percentuais efetivos"""
        return f"""
            nc_base AS (
                SELECT
                    nc.id,
                    nc.colaborador_id,
                    nc.responsavel_id,
                    CAST(ISNULL(nc.auto_delacao, 0) AS INT) AS auto_delacao,
                    CASE
                        WHEN ISNULL(nc.auto_delacao, 0) = 1 AND cfg.percentual_desconto_autodelacao IS NOT NULL
                            THEN cfg.percentual_desconto_autodelacao
                        ELSE ISNULL(cfg.percentual_desconto, 0)
                    END AS perc_efetivo,
                    CASE
                        WHEN ISNULL(nc.auto_delacao, 0) = 1 AND cfg.percentual_desconto_autodelacao IS NOT NULL
                             AND ISNULL(cfg.percentual_desconto, 0) > 0
                            THEN cfg.percentual_desconto_autodelacao * 1.0 / cfg.percentual_desconto
                        ELSE 1.0
                    END AS fator_supervisor
                FROM dbo.nao_conformidades_v2 nc
                OUTER APPLY (
                    SELECT TOP 1 c2.percentual_desconto, c2.percentual_desconto_autodelacao
                    FROM dbo.comissoes_config c2
                    WHERE c2.colaborador_id = nc.colaborador_id
                    ORDER BY c2.id DESC
                ) cfg
                WHERE nc.status <> 'Deferido' {filtro_periodo}
            ),
            ncs_sub AS (
                SELECT
                    r.responsavel_id,
                    r.subordinado_id,
                    sub.nome AS nome_subordinado,
                    r.percentual_desconto AS percentual_relacao,
                    COUNT(nb.id) AS total_ncs,
                    ISNULL(SUM(nb.auto_delacao), 0) AS total_ncs_autodelacao,
                    ISNULL(SUM(r.percentual_desconto * nb.fator_supervisor), 0) AS soma_perc
                FROM dbo.colaboradores_responsaveis r
                INNER JOIN dbo.colaboradores sub ON r.subordinado_id = sub.id
                LEFT JOIN nc_base nb
                    ON nb.colaborador_id = r.subordinado_id
                    AND (nb.responsavel_id = r.responsavel_id OR nb.responsavel_id IS NULL)
                WHERE r.ativo = 1 AND sub.ativo = 1
                GROUP BY r.responsavel_id, r.subordinado_id, sub.nome, r.percentual_desconto
            )"""

    @staticmethod
    async def _calcular_descontos(
        filtro_periodo: str,
        params_periodo: list,
        endpoint: str,
        colaborador_id: Optional[int] = None
    ) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Calcula descontos (próprios + subordinados) de todos os colaboradores
        ativos, ou de um único colaborador quando colaborador_id for informado."""
        cte = ComissaoService._cte_nc_base(filtro_periodo)
        filtro_colab = " AND c.id = ?" if colaborador_id is not None else ""
        params_colab = [colaborador_id] if colaborador_id is not None else []

        query = f"""
            WITH {cte}
            SELECT
                c.id AS colaborador_id,
                c.nome AS nome_colaborador,
                ISNULL(cfg.salario_base, 0) AS salario_base,
                ISNULL(cfg.percentual_desconto, 0) AS percentual_desconto,
                cfg.percentual_desconto_autodelacao,
                ISNULL(np.qtd, 0) AS total_ncs_proprias,
                ISNULL(np.qtd_auto, 0) AS total_ncs_autodelacao,
                ISNULL(np.soma_perc, 0) AS soma_perc_proprias,
                ISNULL(ags.qtd, 0) AS total_ncs_subordinados,
                ISNULL(ags.soma_perc, 0) AS soma_perc_subordinados
            FROM dbo.colaboradores c
            OUTER APPLY (
                SELECT TOP 1 c2.salario_base, c2.percentual_desconto, c2.percentual_desconto_autodelacao
                FROM dbo.comissoes_config c2
                WHERE c2.colaborador_id = c.id
                ORDER BY c2.id DESC
            ) cfg
            LEFT JOIN (
                SELECT colaborador_id,
                       COUNT(*) AS qtd,
                       SUM(auto_delacao) AS qtd_auto,
                       SUM(perc_efetivo) AS soma_perc
                FROM nc_base
                GROUP BY colaborador_id
            ) np ON np.colaborador_id = c.id
            LEFT JOIN (
                SELECT responsavel_id,
                       SUM(total_ncs) AS qtd,
                       SUM(soma_perc) AS soma_perc
                FROM ncs_sub
                GROUP BY responsavel_id
            ) ags ON ags.responsavel_id = c.id
            WHERE c.ativo = 1 {filtro_colab}
            ORDER BY c.nome
        """
        linhas = await executar_query(
            banco="Bddemo",
            query=query,
            params=tuple(list(params_periodo) + params_colab),
            usuario="SISTEMA",
            endpoint=endpoint
        )
        if isinstance(linhas, dict):
            return linhas  # erro propagado
        if not isinstance(linhas, list):
            return []

        # Detalhes por subordinado (uma única query para todos os responsáveis)
        filtro_resp = " WHERE responsavel_id = ?" if colaborador_id is not None else ""
        query_det = f"""
            WITH {cte}
            SELECT responsavel_id, subordinado_id, nome_subordinado, percentual_relacao,
                   total_ncs, total_ncs_autodelacao, soma_perc
            FROM ncs_sub
            {filtro_resp}
            ORDER BY nome_subordinado
        """
        detalhes = await executar_query(
            banco="Bddemo",
            query=query_det,
            params=tuple(list(params_periodo) + params_colab),
            usuario="SISTEMA",
            endpoint=endpoint
        )
        detalhes_por_resp: Dict[int, List[Dict[str, Any]]] = {}
        if isinstance(detalhes, list):
            for d in detalhes:
                detalhes_por_resp.setdefault(d["responsavel_id"], []).append(d)

        resultado = []
        for l in linhas:
            salario_base = float(l.get("salario_base") or 0)
            perc = float(l.get("percentual_desconto") or 0)
            perc_auto = l.get("percentual_desconto_autodelacao")
            perc_auto = float(perc_auto) if perc_auto is not None else None

            valor_desconto_proprio = salario_base * float(l.get("soma_perc_proprias") or 0) / 100.0
            valor_desconto_subordinados = salario_base * float(l.get("soma_perc_subordinados") or 0) / 100.0
            total_ncs_proprias = int(l.get("total_ncs_proprias") or 0)
            total_ncs_subordinados = int(l.get("total_ncs_subordinados") or 0)

            detalhes_sub = [
                {
                    "subordinado_id": d["subordinado_id"],
                    "nome_subordinado": d["nome_subordinado"],
                    "percentual_relacao": float(d["percentual_relacao"] or 0),
                    "total_ncs": int(d["total_ncs"] or 0),
                    "total_ncs_autodelacao": int(d["total_ncs_autodelacao"] or 0),
                    "valor_desconto": salario_base * float(d["soma_perc"] or 0) / 100.0,
                }
                for d in detalhes_por_resp.get(l["colaborador_id"], [])
            ]

            valor_total_desconto = valor_desconto_proprio + valor_desconto_subordinados
            resultado.append({
                "colaborador_id": l["colaborador_id"],
                "nome_colaborador": l["nome_colaborador"],
                "salario_base": salario_base,
                "percentual_desconto": perc,
                "percentual_desconto_autodelacao": perc_auto,
                "valor_por_nc": salario_base * perc / 100.0,
                "valor_por_nc_autodelacao": (
                    salario_base * perc_auto / 100.0 if perc_auto is not None else salario_base * perc / 100.0
                ),
                "total_ncs_proprias": total_ncs_proprias,
                "total_ncs_autodelacao": int(l.get("total_ncs_autodelacao") or 0),
                "valor_desconto_proprio": valor_desconto_proprio,
                "total_ncs_subordinados": total_ncs_subordinados,
                "valor_desconto_subordinados": valor_desconto_subordinados,
                "detalhes_subordinados": detalhes_sub,
                "total_ncs": total_ncs_proprias + total_ncs_subordinados,
                "valor_total_desconto": valor_total_desconto,
                "salario_final": salario_base - valor_total_desconto,
            })
        return resultado

    @staticmethod
    async def gerar_relatorio(
        mes: Optional[int] = None,
        ano: Optional[int] = None
    ) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Gera relatório de comissões com cálculo HIERÁRQUICO (ver regras acima)."""
        hoje = date.today()
        if mes is None:
            mes = hoje.month
        if ano is None:
            ano = hoje.year

        data_inicio = date(int(ano), int(mes), 1).isoformat()
        filtro = (
            " AND nc.data_ocorrencia >= CAST(? AS DATE) "
            " AND nc.data_ocorrencia < DATEADD(DAY, 1, EOMONTH(CAST(? AS DATE)))"
        )
        return await ComissaoService._calcular_descontos(
            filtro_periodo=filtro,
            params_periodo=[data_inicio, data_inicio],
            endpoint="/comissoes/relatorio"
        )

    # ========================================================================
    # MINHA COMISSÃO (VISÃO DO COLABORADOR)
    # ========================================================================

    @staticmethod
    async def calcular_minha_comissao(
        usuario_id: int,
        mes: Optional[int] = None,
        ano: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Calcula a comissão do usuário logado (com breakdown hierárquico).

        Args:
            usuario_id: Pode ser o ID numérico OU o login do usuário
            mes: Mês para filtro (opcional)
            ano: Ano para filtro (opcional)
        """

        def _resposta_vazia(mensagem_erro: str) -> Dict[str, Any]:
            return {
                "erro": mensagem_erro,
                "colaborador_id": None,
                "nome_colaborador": None,
                "salario_base": 0,
                "percentual_desconto": 0,
                "percentual_desconto_autodelacao": None,
                "valor_por_nc": 0,
                "valor_por_nc_autodelacao": 0,
                "total_ncs_proprias": 0,
                "total_ncs_autodelacao": 0,
                "valor_desconto_proprio": 0,
                "total_ncs_subordinados": 0,
                "valor_desconto_subordinados": 0,
                "detalhes_subordinados": [],
                "total_ncs": 0,
                "valor_total_desconto": 0,
                "salario_final": 0,
                "periodo": {"mes": mes, "ano": ano},
                "ncs": []
            }

        def _filtro_periodo(campo_data: str) -> str:
            if mes and ano:
                return f" AND MONTH({campo_data}) = ? AND YEAR({campo_data}) = ?"
            if mes:
                return f" AND MONTH({campo_data}) = ?"
            if ano:
                return f" AND YEAR({campo_data}) = ?"
            return ""

        def _params_periodo() -> list:
            if mes and ano:
                return [mes, ano]
            if mes:
                return [mes]
            if ano:
                return [ano]
            return []

        # 1. Resolve o ID numérico do usuário (aceita login ou ID)
        if isinstance(usuario_id, str):
            resultado = await executar_query(
                banco="Bddemo",
                query="SELECT id FROM dbo.API_USUARIOS WHERE login = ? AND ativo = 1",
                params=(usuario_id,),
                usuario="SISTEMA",
                endpoint="/minha-comissao/resolver-usuario"
            )
            if not resultado or isinstance(resultado, dict) or len(resultado) == 0:
                return _resposta_vazia("Usuário não encontrado")
            usuario_id_numerico = resultado[0]["id"]
        else:
            usuario_id_numerico = usuario_id

        # 2. Busca o colaborador vinculado
        resultado = await executar_query(
            banco="Bddemo",
            query="SELECT id, nome FROM dbo.COLABORADORES WHERE usuario_id = ? AND ativo = 1",
            params=(usuario_id_numerico,),
            usuario="SISTEMA",
            endpoint="/minha-comissao/colaborador"
        )
        if not resultado or isinstance(resultado, dict) or len(resultado) == 0:
            return _resposta_vazia("Nenhum colaborador vinculado ao seu usuário")

        colaborador_id = resultado[0]["id"]

        # 3. Cálculo (mesma regra do relatório)
        calculo = await ComissaoService._calcular_descontos(
            filtro_periodo=_filtro_periodo("nc.data_ocorrencia"),
            params_periodo=_params_periodo(),
            endpoint="/minha-comissao/calculo",
            colaborador_id=colaborador_id
        )
        if isinstance(calculo, dict) or not calculo:
            return _resposta_vazia(
                calculo.get("erro", "Erro ao calcular comissão") if isinstance(calculo, dict)
                else "Erro ao calcular comissão"
            )
        dados = calculo[0]

        # 4. Lista das NCs próprias debitadas
        query_ncs = (
            "SELECT id, descricao, data_ocorrencia, status, "
            "       CAST(ISNULL(auto_delacao, 0) AS BIT) AS auto_delacao "
            "FROM dbo.nao_conformidades_v2 "
            "WHERE colaborador_id = ? AND status <> 'Deferido'"
            + _filtro_periodo("data_ocorrencia")
            + " ORDER BY data_ocorrencia DESC"
        )
        ncs = await executar_query(
            banco="Bddemo",
            query=query_ncs,
            params=tuple([colaborador_id] + _params_periodo()),
            usuario="SISTEMA",
            endpoint="/minha-comissao/ncs"
        )

        dados["periodo"] = {"mes": mes, "ano": ano}
        dados["ncs"] = ncs if isinstance(ncs, list) else []
        return dados
