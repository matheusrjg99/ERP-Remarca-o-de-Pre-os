from datetime import datetime, timedelta
from jose import jwt, JWTError
from passlib.context import CryptContext
from functools import wraps
from fastapi import HTTPException, status, Depends
from fastapi.security import OAuth2PasswordBearer
from typing import List, Optional
import logging

import os
import secrets
import time
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # sem python-dotenv: vale só o ambiente do sistema
    load_dotenv = None

_PASTA_BACKEND = Path(__file__).resolve().parent.parent
_ARQUIVO_CHAVE = _PASTA_BACKEND / ".chave_secreta"
# Valores que já foram publicados no repositório: nunca servem como chave
_CHAVES_PUBLICAS = {
    "",
    "chave_secreta_provisoria_mudar_depois",
    "sua_chave_secreta_muito_segura_aqui",
}


def _carregar_chave_secreta() -> str:
    """
    Chave que assina os acessos (JWT). Ordem:
    1. SECRET_KEY do .env ou do ambiente, se não for um valor de exemplo;
    2. arquivo backend/.chave_secreta (criado sozinho na primeira vez, fora do git).
    Assim o sistema sobe sem configuração e a chave não fica no código.
    """
    if load_dotenv:
        load_dotenv(_PASTA_BACKEND / ".env")
    chave = os.getenv("SECRET_KEY", "").strip()
    if chave not in _CHAVES_PUBLICAS:
        return chave
    try:
        # Criação exclusiva: com vários processos subindo juntos, só um grava
        fd = os.open(_ARQUIVO_CHAVE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as arquivo:
            arquivo.write(secrets.token_urlsafe(48))
    except FileExistsError:
        pass
    except OSError as erro:
        logging.warning(f"Não foi possível gravar {_ARQUIVO_CHAVE} ({erro}); chave válida até reiniciar.")
        return secrets.token_urlsafe(48)
    chave = _ARQUIVO_CHAVE.read_text().strip()
    if len(chave) < 32:
        raise RuntimeError(f"Arquivo {_ARQUIVO_CHAVE} inválido: apague-o para gerar outro.")
    return chave


# Configurações de Segurança
SECRET_KEY = _carregar_chave_secreta()
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440

# MUDANÇA AQUI: Trocamos 'bcrypt' por 'pbkdf2_sha256'
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

# Schema OAuth2 para extração do token
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

# Hierarquia de Níveis de Privilégio (quanto maior o número, mais privilegiado)
NIVEIS_PRIVILEGIO = {
    "excluir": 4,
    "editar": 3,
    "criar": 3,
    "remarcar": 2,
    "consultar": 1,
    "visualizar": 1,
    "listar": 1,
}

def verificar_hierarquia_permissao(permissao_requerida: str, permissoes_usuario: list) -> bool:
    """
    Verifica se o usuário possui a permissão requerida, considerando:
    1. Permissão exata
    2. Curinga do módulo (ex: 'precificacao:*' ou 'cadastros:colaboradores:*')
    3. Permissão de módulo sem ação (ex: 'cadastros:colaboradores')
    4. Admin total
    5. Hierarquia implícita (ações de nível superior incluem inferiores)
    
    Args:
        permissao_requerida: String no formato "modulo:acao" ou "modulo:submodulo:acao"
        permissoes_usuario: Lista de permissões do usuário
    
    Returns:
        bool: True se autorizado, False caso contrário
    """
    # Admin total tem acesso a tudo
    if "admin_total" in permissoes_usuario:
        return True
    
    # Permissão exata
    if permissao_requerida in permissoes_usuario:
        return True
    
    # Verificar hierarquia implícita
    if ":" not in permissao_requerida:
        return False
    
    # Divide a permissão requerida em partes
    partes_requerida = permissao_requerida.split(":")
    acao_requerida = partes_requerida[-1]  # Última parte é a ação
    modulo_requerido = ":".join(partes_requerida[:-1])  # Tudo antes da ação é o módulo
    
    # Verifica se o usuário tem acesso total ao módulo (permissão sem ação específica)
    if modulo_requerido in permissoes_usuario:
        return True
    
    # Curinga do módulo completo (ex: "cadastros:colaboradores:*")
    if f"{modulo_requerido}:*" in permissoes_usuario:
        return True
    
    # Curinga do primeiro nível (ex: "cadastros:*")
    if f"{partes_requerida[0]}:*" in permissoes_usuario:
        return True
    
    nivel_requerido = NIVEIS_PRIVILEGIO.get(acao_requerida.lower(), 0)
    
    # Se não há nível definido, não aplica hierarquia
    if nivel_requerido == 0:
        return False
    
    # Verificar se o usuário tem alguma permissão do mesmo módulo com nível superior
    for permissao in permissoes_usuario:
        if ":" not in permissao:
            continue
        
        partes_usuario = permissao.split(":")
        acao_usuario = partes_usuario[-1]  # Última parte é a ação
        modulo_usuario = ":".join(partes_usuario[:-1])  # Tudo antes da ação é o módulo
        
        # Só compara permissões do mesmo módulo
        if modulo_usuario != modulo_requerido:
            continue
        
        # Ignora curingas (já tratados acima)
        if acao_usuario == "*":
            continue
        
        nivel_usuario = NIVEIS_PRIVILEGIO.get(acao_usuario.lower(), 0)
        
        # Se a ação do usuário também não está no dicionário, não concede hierarquia
        if nivel_usuario == 0:
            continue
        
        # Se o usuário tem uma permissão de nível superior no mesmo módulo, autoriza
        if nivel_usuario > nivel_requerido:
            return True
    
    return False


def requer_permissao(*permissoes_necessarias: str):
    """
    Decorador que valida se o usuário possui QUALQUER UMA das permissões necessárias.
    Implementa hierarquia implícita: níveis superiores herdam inferiores.
    
    Uso: 
        @requer_permissao("precificacao:consultar")
        @requer_permissao("nc:criar", "cadastros:colaboradores:visualizar")  # OR lógico
    
    Returns uma dependência do FastAPI que pode ser usada com Depends().
    """
    
    async def verificar(current_user: dict = Depends(get_current_user)):
        permissoes_usuario = current_user.get("permissoes", [])
        cargo = current_user.get("cargo", "")
        username = current_user.get("nome", "desconhecido")
        
        # LOG: Entrada da verificação
        logging.debug(f"[DEBUG PERMISSAO] Usuário: {username} | Cargo: {cargo}")
        logging.debug(f"[DEBUG PERMISSAO] Permissões requeridas: {permissoes_necessarias}")
        logging.debug(f"[DEBUG PERMISSAO] Permissões do usuário: {permissoes_usuario}")
        
        # Admin total (cargos especiais) tem acesso a tudo
        if cargo in ["Administrador", "TI"] or "admin_total" in permissoes_usuario:
            logging.debug(f"[DEBUG PERMISSAO] Acesso concedido (ADMIN/CARGO ESPECIAL)")
            return current_user
        
        # Verifica cada permissão necessária (OR lógico)
        for permissao_necessaria in permissoes_necessarias:
            tem_permissao = verificar_hierarquia_permissao(permissao_necessaria, permissoes_usuario)
            
            logging.debug(f"[DEBUG PERMISSAO] Verificando '{permissao_necessaria}': {tem_permissao}")
            
            if tem_permissao:
                logging.debug(f"[DEBUG PERMISSAO] Acesso concedido para {username} via '{permissao_necessaria}'")
                return current_user
        
        # Se nenhuma permissão foi satisfeita
        permissoes_formatadas = " OU ".join(permissoes_necessarias)
        logging.error(f"[ACESSO NEGADO] {username} não tem nenhuma das permissões: {permissoes_formatadas}")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permissão insuficiente. Requer uma das: {permissoes_formatadas}"
        )
    
    return verificar


_CACHE_USUARIO_ATIVO: dict = {}  # login -> (ativo, instante da consulta)
_VALIDADE_CACHE_ATIVO = 60  # segundos


async def _usuario_ativo(login: str) -> bool:
    """Confere no banco se o login ainda está ativo (resultado guardado por 1 minuto).
    Se o banco não responder, não derruba quem já entrou."""
    agora = time.monotonic()
    guardado = _CACHE_USUARIO_ATIVO.get(login)
    if guardado and agora - guardado[1] < _VALIDADE_CACHE_ATIVO:
        return guardado[0]
    from database import executar_query
    resultado = await executar_query(
        banco="Bddemo",
        query="SELECT ativo FROM API_USUARIOS WHERE login = ?",
        params=(login,),
        usuario="SISTEMA",
        endpoint="/auth/verificacao",
    )
    if not isinstance(resultado, list):
        return True
    ativo = bool(resultado and resultado[0].get("ativo"))
    _CACHE_USUARIO_ATIVO[login] = (ativo, agora)
    return ativo


async def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    """
    Dependência do FastAPI para injetar o usuário atual nas rotas.
    Decodifica o JWT e retorna o payload com permissões.
    
    Nota: As permissões são validadas no momento da criação do token.
    Para validação em tempo real contra o banco, usar get_current_user_with_db().
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        
        # LOG: Payload completo do token
        logging.debug(f"[DEBUG TOKEN] Payload completo: {payload}")
        
        usuario_id = payload.get("sub")
        
        # LOG: Detalhes do payload
        logging.debug(f"[DEBUG TOKEN] 'sub' (usuario_id): {usuario_id}")
        logging.debug(f"[DEBUG TOKEN] Tipo de 'sub': {type(usuario_id)}")
        logging.debug(f"[DEBUG TOKEN] 'nome': {payload.get('nome')}")
        logging.debug(f"[DEBUG TOKEN] 'email': {payload.get('email')}")
        logging.debug(f"[DEBUG TOKEN] 'cargo': {payload.get('cargo')}")
        logging.debug(f"[DEBUG TOKEN] 'permissoes': {payload.get('permissoes', [])}")
        
        if usuario_id is None:
            logging.error("[DEBUG TOKEN] 'sub' é None - token inválido")
            raise credentials_exception
    except JWTError:
        logging.error("[DEBUG TOKEN] JWTError ao decodificar token")
        raise credentials_exception
    
    # Usuário desativado perde o acesso em até 1 minuto, sem esperar o acesso expirar
    if not await _usuario_ativo(str(usuario_id)):
        raise credentials_exception

    # LOG: Dados retornados
    user_data = {
        "usuario_id": payload.get("sub"),
        "nome": payload.get("nome"),
        "email": payload.get("email"),
        "cargo": payload.get("cargo"),
        "permissoes": payload.get("permissoes", []),
    }
    
    logging.debug(f"[DEBUG TOKEN] Retornando usuário: {user_data}")
    
    return user_data


async def get_current_user_with_db(token: str = Depends(oauth2_scheme), db=None) -> dict:
    """
    Dependência do FastAPI que valida o usuário e busca permissões atualizadas no banco.
    Usar quando precisar de permissões em tempo real (ex: após mudança de cargo).
    """
    from database import Database
    
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        usuario_id = payload.get("sub")
        login = payload.get("sub")  # Assume que 'sub' é o login
        
        logging.debug(f"[DEBUG TOKEN DB] 'sub': {usuario_id} | login: {login}")
        
        if usuario_id is None and login is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    # Busca permissões atualizadas no banco
    if db is None:
        db = Database()
    
    permissoes = await obter_permissoes_usuario(login or str(usuario_id))
    
    if not permissoes:
        raise credentials_exception
    
    # Busca dados do usuário
    query_usuario = """
        SELECT 
            u.id as usuario_id,
            u.nome,
            u.email,
            c.nome as cargo
        FROM USUARIOS u
        INNER JOIN CARGOS c ON u.cargo_id = c.id
        WHERE u.id = ? OR u.login = ?
    """
    
    resultado = await db.executar_query(query_usuario, (usuario_id, login))
    
    if not resultado:
        raise credentials_exception
    
    row = resultado[0]
    
    return {
        "usuario_id": row['usuario_id'],
        "nome": row['nome'],
        "email": row['email'],
        "cargo": row['cargo'],
        "permissoes": permissoes
    }

def verificar_senha(senha_plana: str, senha_hash: str) -> bool:
    """Compara a senha digitada com o hash salvo no banco."""
    try:
        return pwd_context.verify(senha_plana, senha_hash)
    except Exception:
        return False

def gerar_hash_senha(senha: str) -> str:
    """Criptografa uma senha nova usando PBKDF2."""
    return pwd_context.hash(senha)

def criar_token_acesso(dados: dict) -> str:
    """Gera o Token JWT contendo as informações do usuário."""
    dados_token = dados.copy()
    expiracao = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    dados_token.update({"exp": expiracao})
    
    token_codificado = jwt.encode(dados_token, SECRET_KEY, algorithm=ALGORITHM)
    return token_codificado

async def obter_permissoes_usuario(login: str) -> list:
    """
    Busca as permissões do usuário no banco de dados baseado no seu cargo.
    Retorna lista de códigos de permissão (ex: ['nc:criar', 'nc:listar', ...]).
    
    IMPORTANTE: A query usa LEFT JOIN para retornar permissões vazias se o usuário
    não tiver cargo atribuído, evitando que usuários sem cargo recebam permissões
    indevidas por INNER JOINs falharem.
    
    Usuários com login 'SISTEMA' recebem automaticamente a permissão admin_total.
    """
    from database import executar_query
    
    # Se for admin/sistema, retorna todas as permissões
    if login.upper() == "SISTEMA":
        return ["admin_total"]
    
    # Busca dados do usuário incluindo cargo_id
    query_usuario_completo = """
        SELECT login, nome, cargo_id 
        FROM dbo.API_USUARIOS 
        WHERE login = ? AND ativo = 1
    """
    
    try:
        resultado_usuario = await executar_query(
            banco="Bddemo",
            query=query_usuario_completo,
            params=(login,),
            usuario="SISTEMA",
            endpoint="/auth/permissoes"
        )
        
        if not resultado_usuario or isinstance(resultado_usuario, dict) or len(resultado_usuario) == 0:
            return []
        
        usuario_info = resultado_usuario[0]
        cargo_id = usuario_info.get('cargo_id')
        
        
        if cargo_id is None:
            return []
        
        # Verifica se o cargo está ativo
        query_verifica_cargo = """
            SELECT id, nome, ativo 
            FROM dbo.cargos 
            WHERE id = ? AND ativo = 1
        """
        resultado_cargo = await executar_query(
            banco="Bddemo",
            query=query_verifica_cargo,
            params=(cargo_id,),
            usuario="SISTEMA",
            endpoint="/auth/permissoes-cargo"
        )
        
        if not resultado_cargo or isinstance(resultado_cargo, dict) or len(resultado_cargo) == 0:
            return []
        
        
        # Query otimizada: busca permissões do cargo ativo
        query = """
            SELECT DISTINCT LTRIM(RTRIM(p.codigo)) as codigo
            FROM dbo.cargo_permissoes cp
            INNER JOIN dbo.permissoes p ON cp.permissao_id = p.id 
                AND p.ativo = 1 
                AND p.codigo IS NOT NULL 
                AND LTRIM(RTRIM(p.codigo)) <> ''
            WHERE cp.cargo_id = ?
        """
        
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(cargo_id,),
            usuario="SISTEMA",
            endpoint="/auth/permissoes"
        )
        
        
        if not resultado or isinstance(resultado, dict):
            return []
        
        # Filtra rigorosamente: apenas strings não vazias (segurança extra)
        permissoes = []
        for row in resultado:
            codigo = row.get('codigo')
            if codigo and isinstance(codigo, str) and codigo.strip():
                permissoes.append(codigo.strip())
        
        permissoes_finais = list(set(permissoes))  # Remove duplicatas extras
        return permissoes_finais
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return []