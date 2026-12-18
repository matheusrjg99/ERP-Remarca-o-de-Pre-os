import aioodbc
import asyncio
import logging
import os
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# Sinais de que a conexão com o SQL Server caiu (rede, firewall, servidor reiniciado),
# e não de erro na consulta: 08S01 = falha de vínculo de comunicação,
# 10053/10054 = conexão abortada/redefinida, "Erro geral de rede"
SINAIS_QUEDA_CONEXAO = ("08S01", "10053", "10054", "ConnectionRead", "ConnectionWrite", "Erro geral de rede", "General network error")


def _conexao_caiu(erro: Exception) -> bool:
    texto = str(erro)
    return any(sinal in texto for sinal in SINAIS_QUEDA_CONEXAO)

class Sql:
    def __init__(self, banco_dados: str):
        # Credenciais via variáveis de ambiente (segurança)
        # Fallback para valores locais apenas em desenvolvimento
        self.servidor = os.getenv("DB_SERVER", "192.168.0.254")
        self.usuario = os.getenv("DB_USER", "microuni")
        self.senha = os.getenv("DB_PASSWORD", "microuni")
        self.banco_dados = banco_dados

    # MUDANÇA 1: Transformamos em async def
    async def get_connection(self):
        try:
            conn_str = (
                f"DRIVER={{SQL Server}};"
                f"SERVER={self.servidor};"
                f"DATABASE={self.banco_dados};"
                f"UID={self.usuario};"
                f"PWD={self.senha};"
                "Connection Timeout=30;"
            )
            # MUDANÇA 2: Usamos await e passamos a string no parâmetro dsn
            return await aioodbc.connect(dsn=conn_str)
        except Exception:
            return None

async def executar_query(
    banco: str,
    query: str,
    params: tuple = None,
    usuario: str = "SISTEMA",
    endpoint: str = "/",
    is_select: bool = True
) -> Any:
    """
    Executa comandos SQL com auditoria automática e legível na tabela API_LOGS (Assíncrono).
    Consulta (SELECT) que perde a conexão no meio é repetida uma vez com conexão nova;
    escrita não é repetida, para não gravar duas vezes.
    """
    resultado = await _executar_query_uma_vez(banco, query, params, usuario, endpoint, is_select)
    if is_select and isinstance(resultado, dict) and resultado.get("conexao_caiu"):
        logger.warning(f"Conexão com {banco} caiu em {endpoint}; repetindo a consulta uma vez.")
        await asyncio.sleep(0.5)
        resultado = await _executar_query_uma_vez(banco, query, params, usuario, endpoint, is_select)
    if isinstance(resultado, dict):
        resultado.pop("conexao_caiu", None)
    return resultado


async def _executar_query_uma_vez(
    banco: str, 
    query: str, 
    params: tuple = None, 
    usuario: str = "SISTEMA", 
    endpoint: str = "/",
    is_select: bool = True
) -> Any:
    """
    Executa comandos SQL com auditoria automática e legível na tabela API_LOGS (Assíncrono).
    """
    db_manager = Sql(banco)
    
    # MUDANÇA 4: Precisamos aguardar a conexão abrir
    conn = await db_manager.get_connection()
    
    if not conn:
        return {"erro": "Falha na conexão com o banco de dados"}

    cursor = None
    try:
        # MUDANÇA 5: Aguardar a criação do cursor
        cursor = await conn.cursor()
        
        # 1. Executa a query principal (Aguardando)
        if params:
            await cursor.execute(query, params)
        else:
            await cursor.execute(query)

        # 2. Processa o resultado se for SELECT
        resultado = None
        if is_select:
            columns = [column[0] for column in cursor.description]
            # MUDANÇA 6: Aguardar a busca das linhas
            linhas = await cursor.fetchall()
            resultado = [dict(zip(columns, row)) for row in linhas]
        
        # 3. REGISTRO DE LOG (AUDITORIA INTELIGENTE E LEGÍVEL)
        # ⚠️ EXCEÇÃO: cadastro de usuário NÃO é auditado
        # (evita bug do driver ODBC legado {SQL Server} com strings longas/hash)
        ENDPOINTS_SEM_AUDITORIA = (
            "/api/usuarios/cadastro",
            "/api/usuarios/status",
            "/api/usuarios/atualizar",
        )

        deve_gravar_log = (
            (not is_select) or ("/nf/" in endpoint) or ("/notas" in endpoint)
        ) and not any(ep in endpoint for ep in ENDPOINTS_SEM_AUDITORIA)
        
        if deve_gravar_log:
            # TRADUTOR DE LOGS: Transforma a ação em um texto humano
            detalhes_log = "Ação registrada." # Texto padrão
            
            if params:
                if "/api/remarcar" in endpoint:
                    detalhes_log = f"Produto: {params[1]} | Alterou Preço de Venda para R$ {params[0]}"
                
                elif "/api/atualizar-custo" in endpoint:
                    detalhes_log = f"Produto: {params[1]} | Alterou Custo para R$ {params[0]}"
                
                elif "/api/atualizar-mkp" in endpoint:
                    detalhes_log = f"Produto: {params[2]} | Alterou Markup para {params[0]}%"
                
                elif "/api/usuarios/status" in endpoint:
                    status_str = "ATIVO" if params[0] == 1 else "INATIVO"
                    detalhes_log = f"Alterou o status do usuário '{params[1]}' para {status_str}"
                    
                elif "/nf/" in endpoint or "/notas" in endpoint:
                    detalhes_log = f"Consultou dados da Ordem/Nota: {params[0]}"
                else:
                    detalhes_log = f"Parâmetros alterados: {str(params)}"

            tipo_op = "CONSULTA_NOTA" if is_select else "ESCRITA/UPDATE"
            
            log_query = """
            INSERT INTO API_LOGS (data_hora, usuario_login, operacao, banco_destino, endpoint, detalhes)
                VALUES (DATEADD(HOUR, -3, GETUTCDATE()), ?, ?, ?, ?, ?)
            """
            # MUDANÇA 7: Aguardar a inserção do log
            await cursor.execute(log_query, (usuario, tipo_op, banco, endpoint, detalhes_log))
        
        # MUDANÇA 8: Aguardar o commit
        await conn.commit()
        return resultado if is_select else True

    except Exception as e:
        # Com a conexão caída, rollback e close também falham: não podem esconder o erro original
        try:
            await conn.rollback()
        except Exception:
            pass
        if _conexao_caiu(e):
            logger.error(f"Conexão com o banco {banco} caiu ({endpoint}): {e}")
            return {"erro": "A conexão com o banco de dados caiu durante a consulta. Tente novamente.", "conexao_caiu": True}
        return {"erro": str(e)}
    finally:
        for fechar in (cursor.close if cursor else None, conn.close):
            if fechar:
                try:
                    await fechar()
                except Exception:
                    pass