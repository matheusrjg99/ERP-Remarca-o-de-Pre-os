"""
Services para módulo de Não Conformidades
Contém toda a regra de negócio e queries SQL
"""
from typing import List, Optional, Dict, Any, Union
from datetime import datetime
from database import executar_query


class NaoConformidadeService:
    """Serviço de Não Conformidades - encapsula lógica de negócio e acesso ao banco"""

    # Visibilidade sem 'nc:visualizar_todos': NCs próprias + NCs dos subordinados
    # em que o usuário é o supervisor responsável (ou NCs antigas sem responsável).
    # Usa o mesmo colaborador_id 3x como parâmetro.
    _FILTRO_VISIBILIDADE = """(
        nc.colaborador_id = ?
        OR nc.responsavel_id = ?
        OR (nc.responsavel_id IS NULL AND nc.colaborador_id IN (
            SELECT r.subordinado_id FROM dbo.colaboradores_responsaveis r
            WHERE r.responsavel_id = ? AND r.ativo = 1
        ))
    )"""

    @staticmethod
    async def buscar_colaborador_do_usuario(login_ou_id: Union[str, int]) -> Optional[Dict[str, Any]]:
        """Retorna {id, nome} do colaborador vinculado ao usuário logado (ou None)"""
        query = """
            SELECT TOP 1 c.id, c.nome
            FROM dbo.colaboradores c
            INNER JOIN dbo.API_USUARIOS u ON c.usuario_id = u.id
            WHERE (u.login = ? OR CAST(u.id AS NVARCHAR(50)) = ?)
              AND (c.ativo = 1 OR c.ativo IS NULL)
            ORDER BY c.id
        """
        chave = str(login_ou_id)
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(chave, chave),
            usuario="SISTEMA",
            endpoint="/nao-conformidades/meu-colaborador"
        )
        if isinstance(resultado, list) and resultado:
            return resultado[0]
        return None

    @staticmethod
    async def listar_supervisores(colaborador_id: int) -> List[Dict[str, Any]]:
        """Supervisores ATIVOS vinculados ao colaborador"""
        query = """
            SELECT r.responsavel_id, resp.nome AS nome_responsavel, r.percentual_desconto
            FROM dbo.colaboradores_responsaveis r
            INNER JOIN dbo.colaboradores resp ON r.responsavel_id = resp.id
            WHERE r.subordinado_id = ? AND r.ativo = 1
              AND (resp.ativo = 1 OR resp.ativo IS NULL)
            ORDER BY resp.nome
        """
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(colaborador_id,),
            usuario="SISTEMA",
            endpoint="/nao-conformidades/supervisores"
        )
        return resultado if isinstance(resultado, list) else []

    @staticmethod
    async def resolver_responsavel(colaborador_id: int, responsavel_id: Optional[int]) -> Optional[int]:
        """Aplica a regra do supervisor responsável:
        - 0 supervisores  -> None (lança normal)
        - 1 supervisor    -> ele mesmo (automático)
        - 2+ supervisores -> responsavel_id é obrigatório e deve ser um deles

        Levanta ValueError com mensagem amigável quando inválido.
        """
        supervisores = await NaoConformidadeService.listar_supervisores(colaborador_id)
        ids = [s["responsavel_id"] for s in supervisores]

        if not ids:
            if responsavel_id is not None:
                raise ValueError("Este colaborador não possui supervisor vinculado")
            return None

        if len(ids) == 1:
            if responsavel_id is not None and responsavel_id != ids[0]:
                raise ValueError("Supervisor informado não está vinculado a este colaborador")
            return ids[0]

        if responsavel_id is None:
            raise ValueError("Colaborador possui mais de um supervisor: informe o supervisor responsável")
        if responsavel_id not in ids:
            raise ValueError("Supervisor informado não está vinculado a este colaborador")
        return responsavel_id

    @staticmethod
    async def pode_ver_nc(nc_id: int, colaborador_id_usuario: Optional[int]) -> bool:
        """Verifica se a NC é visível para o colaborador (próprias + subordinados)"""
        if colaborador_id_usuario is None:
            return False
        query = (
            "SELECT nc.id FROM nao_conformidades_v2 nc WHERE nc.id = ? AND "
            + NaoConformidadeService._FILTRO_VISIBILIDADE
        )
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(nc_id, colaborador_id_usuario, colaborador_id_usuario, colaborador_id_usuario),
            usuario="SISTEMA",
            endpoint=f"/nao-conformidades/{nc_id}"
        )
        return isinstance(resultado, list) and len(resultado) > 0

    @staticmethod
    async def listar_todos(
        colaborador_id: Optional[int] = None,
        status: Optional[str] = None,
        mes: Optional[int] = None,
        ano: Optional[int] = None,
        restringir_a_colaborador_id: Optional[int] = None
    ) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Lista NCs com dados do colaborador (JOIN) com filtros opcionais.

        restringir_a_colaborador_id: quando informado, retorna apenas as NCs
        visíveis para esse colaborador (próprias + subordinados).
        """
        query = """
            SELECT 
                nc.id, nc.descricao, nc.data_ocorrencia, nc.status,
                nc.colaborador_id, c.nome as nome_colaborador,
                nc.responsavel_id, resp.nome as nome_responsavel,
                ISNULL(nc.auto_delacao, 0) as auto_delacao,
                nc.criado_em, nc.atualizado_em
            FROM nao_conformidades_v2 nc
            INNER JOIN colaboradores c ON nc.colaborador_id = c.id
            LEFT JOIN colaboradores resp ON nc.responsavel_id = resp.id
            WHERE 1=1
        """
        params = []

        if restringir_a_colaborador_id is not None:
            query += " AND " + NaoConformidadeService._FILTRO_VISIBILIDADE
            params.extend([restringir_a_colaborador_id] * 3)

        if colaborador_id:
            query += " AND nc.colaborador_id = ?"
            params.append(colaborador_id)
        
        if status:
            query += " AND nc.status = ?"
            params.append(status)
        
        # Filtro por mês e ano
        if mes and ano:
            query += " AND MONTH(nc.data_ocorrencia) = ? AND YEAR(nc.data_ocorrencia) = ?"
            params.extend([mes, ano])
        elif mes:
            query += " AND MONTH(nc.data_ocorrencia) = ?"
            params.append(mes)
        elif ano:
            query += " AND YEAR(nc.data_ocorrencia) = ?"
            params.append(ano)

        query += " ORDER BY nc.data_ocorrencia DESC"

        return await executar_query(
            banco="Bddemo",
            query=query,
            params=tuple(params),
            usuario="SISTEMA",
            endpoint="/nao-conformidades"
        )

    @staticmethod
    async def validar_colaborador(colaborador_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Valida se o colaborador existe"""
        query = "SELECT id FROM colaboradores WHERE id = ?"
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(colaborador_id,),
            usuario="SISTEMA",
            endpoint="/nao-conformidades"
        )

    @staticmethod
    async def criar(
        colaborador_id: int,
        descricao: str,
        data_ocorrencia: datetime,
        status: str,
        responsavel_id: Optional[int] = None,
        auto_delacao: bool = False
    ) -> Union[bool, Dict[str, str]]:
        """Cria nova Não Conformidade"""
        query = """
            INSERT INTO nao_conformidades_v2 
            (colaborador_id, descricao, data_ocorrencia, status, responsavel_id, auto_delacao) 
            VALUES (?, ?, ?, ?, ?, ?)
        """
        params = (colaborador_id, descricao, data_ocorrencia, status,
                  responsavel_id, 1 if auto_delacao else 0)
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint="/nao-conformidades",
            is_select=False
        )

    @staticmethod
    async def buscar_por_id(nc_id: int) -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Busca NC por ID com dados do colaborador"""
        query = """
            SELECT nc.id, nc.descricao, nc.data_ocorrencia, nc.status,
                   nc.colaborador_id, c.nome as nome_colaborador,
                   nc.responsavel_id, resp.nome as nome_responsavel,
                   ISNULL(nc.auto_delacao, 0) as auto_delacao,
                   nc.criado_em, nc.atualizado_em
            FROM nao_conformidades_v2 nc
            JOIN colaboradores c ON nc.colaborador_id = c.id
            LEFT JOIN colaboradores resp ON nc.responsavel_id = resp.id
            WHERE nc.id = ?
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(nc_id,),
            usuario="SISTEMA",
            endpoint=f"/nao-conformidades/{nc_id}"
        )

    @staticmethod
    async def buscar_ultima() -> Union[List[Dict[str, Any]], Dict[str, str]]:
        """Busca a última NC criada (usado após insert)"""
        query = """
            SELECT nc.id, nc.descricao, nc.data_ocorrencia, nc.status,
                   nc.colaborador_id, c.nome as nome_colaborador,
                   nc.responsavel_id, resp.nome as nome_responsavel,
                   ISNULL(nc.auto_delacao, 0) as auto_delacao,
                   nc.criado_em, nc.atualizado_em
            FROM nao_conformidades_v2 nc
            JOIN colaboradores c ON nc.colaborador_id = c.id
            LEFT JOIN colaboradores resp ON nc.responsavel_id = resp.id
            WHERE nc.id = (SELECT TOP 1 id FROM nao_conformidades_v2 ORDER BY ID DESC)
        """
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(),
            usuario="SISTEMA",
            endpoint="/nao-conformidades"
        )

    @staticmethod
    async def atualizar(
        nc_id: int,
        descricao: Optional[str] = None,
        data_ocorrencia: Optional[datetime] = None,
        status: Optional[str] = None,
        colaborador_id: Optional[int] = None,
        responsavel_id: Optional[int] = None,
        alterar_responsavel: bool = False
    ) -> Union[bool, Dict[str, str]]:
        """Atualiza campos de uma NC (apenas os fornecidos).

        alterar_responsavel=True grava responsavel_id mesmo quando for None
        (necessário ao trocar o colaborador para um sem supervisor).
        """
        updates = []
        params = []
        
        if descricao is not None:
            updates.append("descricao = ?")
            params.append(descricao)
        
        if data_ocorrencia is not None:
            updates.append("data_ocorrencia = ?")
            params.append(data_ocorrencia)
        
        if status is not None:
            updates.append("status = ?")
            params.append(status)
        
        if colaborador_id is not None:
            updates.append("colaborador_id = ?")
            params.append(colaborador_id)

        if alterar_responsavel:
            updates.append("responsavel_id = ?")
            params.append(responsavel_id)
        
        if not updates:
            raise ValueError("Nenhum campo para atualizar")
        
        updates.append("atualizado_em = GETDATE()")
        params.append(nc_id)
        
        query = f"""
            UPDATE nao_conformidades_v2 
            SET {', '.join(updates)}
            WHERE id = ?
        """
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=tuple(params),
            usuario="SISTEMA",
            endpoint=f"/nao-conformidades/{nc_id}",
            is_select=False
        )

    @staticmethod
    async def atualizar_status(nc_id: int, novo_status: str) -> Union[bool, Dict[str, str]]:
        """Atualiza apenas o status de uma NC"""
        query = """
            UPDATE nao_conformidades_v2 
            SET status = ?, atualizado_em = GETDATE()
            WHERE id = ?
        """
        params = (novo_status, nc_id)
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=params,
            usuario="SISTEMA",
            endpoint=f"/nao-conformidades/{nc_id}",
            is_select=False
        )

    @staticmethod
    async def excluir(nc_id: int) -> Union[bool, Dict[str, str]]:
        """Exclui uma NC (e suas contestações em cascade)"""
        query = "DELETE FROM nao_conformidades_v2 WHERE id = ?"
        
        return await executar_query(
            banco="Bddemo",
            query=query,
            params=(nc_id,),
            usuario="SISTEMA",
            endpoint=f"/nao-conformidades/{nc_id}",
            is_select=False
        )
