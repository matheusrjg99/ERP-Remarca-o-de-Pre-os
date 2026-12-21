"""
Rotas de Contestações
Apenas definição de endpoints, injeção de dependências e retorno de respostas HTTP
Regra de negócio delegada para services.py
"""
from fastapi import APIRouter, HTTPException, status, Depends
from typing import List

from auth.seguranca import requer_permissao
from .schemas import NCContestacao, NCContestacaoCreate
from .services import ContestacaoService
from routes.modules.nonconformities.routes import garantir_acesso_nc


router = APIRouter(prefix="/contestacoes", tags=["Contestações"])


@router.get("/{nc_id}", response_model=List[NCContestacao])
async def listar_contestacoes(nc_id: int, current_user: dict = Depends(requer_permissao("nc:visualizar"))):
    """Lista todas as mensagens de uma NC específica"""
    await garantir_acesso_nc(nc_id, current_user)
    resultado = await ContestacaoService.listar_por_nc(nao_conformidade_id=nc_id)
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    return resultado if resultado else []


@router.post("", response_model=NCContestacao, status_code=status.HTTP_201_CREATED)
async def adicionar_contestacao(
    contestacao: NCContestacaoCreate,
    current_user: dict = Depends(requer_permissao("nc:auditoria", "nc:contestar"))
):
    """
    Adiciona mensagem ao chat da NC.
    Aceita tanto nc:auditoria quanto nc:contestar.
    """
    await garantir_acesso_nc(contestacao.nao_conformidade_id, current_user)
    sucesso = await ContestacaoService.criar(
        nao_conformidade_id=contestacao.nao_conformidade_id,
        mensagem=contestacao.mensagem,
        usuario=contestacao.usuario
    )
    
    if sucesso is not True:
        raise HTTPException(status_code=500, detail="Erro ao adicionar contestação")
    
    # Retorna a mensagem criada
    resultado = await ContestacaoService.buscar_ultima_mensagem(
        nao_conformidade_id=contestacao.nao_conformidade_id
    )
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    return resultado[0] if resultado else {}