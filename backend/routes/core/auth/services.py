"""
Serviços de Autenticação - Lógica de Negócio
Módulo Core: Responsável pelas regras de autenticação e comunicação com o banco.
"""
import time

from fastapi import HTTPException, status
from jose import jwt, JWTError

from database import executar_query
from auth.seguranca import (
    verificar_senha, 
    criar_token_acesso, 
    obter_permissoes_usuario, 
    SECRET_KEY, 
    ALGORITHM
)
from .schemas import LoginData, TokenData, UsuarioInfo, UsuarioSistema


# Limite de tentativas de login: 10 erros em 15 minutos bloqueiam aquele login por 15 minutos
_LIMITE_TENTATIVAS = 10
_JANELA_TENTATIVAS = 15 * 60
_TENTATIVAS_LOGIN: dict = {}  # login -> lista de instantes das falhas


def _falhas_recentes(login: str) -> list:
    chave = login.strip().lower()
    agora = time.monotonic()
    falhas = [t for t in _TENTATIVAS_LOGIN.get(chave, []) if agora - t < _JANELA_TENTATIVAS]
    if falhas:
        _TENTATIVAS_LOGIN[chave] = falhas
    else:
        _TENTATIVAS_LOGIN.pop(chave, None)
    return falhas


def _conferir_bloqueio(login: str) -> None:
    if len(_falhas_recentes(login)) >= _LIMITE_TENTATIVAS:
        raise HTTPException(
            status_code=429,
            detail="Muitas tentativas erradas. Aguarde 15 minutos ou peça ao administrador para conferir a senha.",
        )


def _registrar_falha(login: str) -> None:
    _TENTATIVAS_LOGIN.setdefault(login.strip().lower(), []).append(time.monotonic())


class AuthService:
    """Classe de serviço para operações de autenticação."""
    
    @staticmethod
    async def autenticar_usuario(dados: LoginData) -> dict:
        """
        Autentica um usuário e retorna dados para geração do token.
        
        Args:
            dados: Dados de login (login e senha)
            
        Returns:
            dict: Dados do usuário autenticado
            
        Raises:
            HTTPException: Se usuário não encontrado ou senha incorreta
        """
        query = "SELECT login, senha_hash, cargo_id, nome FROM API_USUARIOS WHERE login = ? AND ativo = 1"
        resultado = await executar_query(
            banco="Bddemo", 
            query=query, 
            params=(dados.login,), 
            usuario="SISTEMA", 
            endpoint="/auth/login"
        )
        
        if isinstance(resultado, dict) and "erro" in resultado:
            raise HTTPException(status_code=503, detail="Banco de dados indisponível. Tente novamente em instantes.")

        _conferir_bloqueio(dados.login)
        usuario_db = resultado[0] if resultado else None
        if not usuario_db or not verificar_senha(dados.senha, usuario_db["senha_hash"]):
            _registrar_falha(dados.login)
            # Mesma mensagem nos dois casos: não revela quais logins existem
            raise HTTPException(status_code=401, detail="Usuário ou senha incorretos")
        _TENTATIVAS_LOGIN.pop(dados.login.strip().lower(), None)
        
        # Buscar permissões do usuário baseado no cargo
        permissoes = await obter_permissoes_usuario(usuario_db["login"])
        
        return {
            "login": usuario_db["login"],
            "nome": usuario_db.get("nome", ""),
            "cargo": usuario_db.get("cargo_id"),
            "permissoes": permissoes
        }
    
    @staticmethod
    async def gerar_token(usuario_data: dict) -> str:
        """
        Gera token JWT com base nos dados do usuário.
        
        Args:
            usuario_data: Dados do usuário autenticado
            
        Returns:
            str: Token JWT
        """
        token_jwt = criar_token_acesso(dados={
            "sub": usuario_data["login"],
            "permissoes": usuario_data["permissoes"],
            "nome": usuario_data["nome"],
            "cargo": usuario_data["cargo"]
        })
        return token_jwt
    
    @staticmethod
    async def listar_usuarios_sistema() -> list:
        """
        Lista todos usuários ativos do sistema.
        
        Returns:
            list: Lista de usuários com informações básicas
        """
        query = """
            SELECT 
                u.id, 
                u.login as username, 
                u.nome,
                u.cargo_id,
                c.nome as cargo_nome
            FROM dbo.API_USUARIOS u
            LEFT JOIN dbo.cargos c ON u.cargo_id = c.id AND c.ativo = 1
            WHERE u.ativo = 1 
            ORDER BY u.nome
        """
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(),
            usuario="SISTEMA",
            endpoint="/auth/usuarios"
        )
        
        if isinstance(resultado, dict) and "erro" in resultado:
            raise HTTPException(status_code=500, detail=resultado["erro"])
        
        return resultado if resultado else []
    
    @staticmethod
    async def obter_dados_usuario(login: str) -> dict:
        """
        Obtém dados completos de um usuário pelo login.
        
        Args:
            login: Login do usuário
            
        Returns:
            dict: Dados do usuário
            
        Raises:
            HTTPException: Se usuário não encontrado
        """
        query = "SELECT id, login, nome, cargo_id FROM API_USUARIOS WHERE login = ? AND ativo = 1"
        resultado = await executar_query(
            banco="Bddemo",
            query=query,
            params=(login,),
            usuario="SISTEMA",
            endpoint="/auth/meus-dados"
        )
        
        if not resultado:
            raise HTTPException(status_code=404, detail="Usuário não encontrado")
        
        return resultado[0]
    
    @staticmethod
    async def validar_token(token: str) -> TokenData:
        """
        Valida e decodifica um token JWT.
        
        Args:
            token: Token JWT a ser validado
            
        Returns:
            TokenData: Dados decodificados do token
            
        Raises:
            HTTPException: Se token inválido ou expirado
        """
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            login: str = payload.get("sub")
            
            if login is None:
                raise HTTPException(status_code=401, detail="Token inválido")
            
            return TokenData(
                sub=payload.get("sub"),
                permissoes=payload.get("permissoes", []),
                nome=payload.get("nome"),
                cargo=payload.get("cargo")
            )
        except JWTError:
            raise HTTPException(status_code=401, detail="Token expirado ou inválido")
