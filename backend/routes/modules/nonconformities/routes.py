"""
Rotas de Não Conformidades (NCs)
Apenas definição de endpoints, injeção de dependências e retorno de respostas HTTP
Regra de negócio delegada para services.py
"""
from datetime import datetime
from fastapi import APIRouter, HTTPException, status, Depends
from typing import List, Optional

from auth.seguranca import requer_permissao, verificar_hierarquia_permissao, get_current_user
from .schemas import (
    NaoConformidade,
    NaoConformidadeCreate,
    NaoConformidadeUpdate,
    AutoDelacaoCreate,
    AutoDelacaoContexto,
    SupervisorVinculado,
)
from .services import NaoConformidadeService


router = APIRouter(prefix="/nao-conformidades", tags=["Não Conformidades"])


# ========================================================================
# Helpers de visibilidade
# ========================================================================

PERMISSAO_VER_TODOS = "nc:visualizar_todos"


def pode_ver_todas_ncs(current_user: dict) -> bool:
    """Administrador/TI ou quem tem 'nc:visualizar_todos' vê NCs de todo mundo"""
    if current_user.get("cargo") in ["Administrador", "TI"]:
        return True
    return verificar_hierarquia_permissao(PERMISSAO_VER_TODOS, current_user.get("permissoes", []))


async def colaborador_id_do_usuario(current_user: dict) -> Optional[int]:
    colab = await NaoConformidadeService.buscar_colaborador_do_usuario(current_user.get("usuario_id"))
    return colab["id"] if colab else None


async def garantir_acesso_nc(nc_id: int, current_user: dict) -> None:
    """Bloqueia (404) acesso a NCs que o usuário não pode visualizar"""
    if pode_ver_todas_ncs(current_user):
        return
    colab_id = await colaborador_id_do_usuario(current_user)
    if not await NaoConformidadeService.pode_ver_nc(nc_id, colab_id):
        raise HTTPException(status_code=404, detail="NC não encontrada")


@router.get("", response_model=List[NaoConformidade])
async def listar_ncs(
    colaborador_id: Optional[int] = None,
    status: Optional[str] = None,
    mes: Optional[int] = None,
    ano: Optional[int] = None,
    current_user: dict = Depends(requer_permissao("nc:visualizar"))
):
    """Lista NCs com dados do colaborador (JOIN).

    Sem 'nc:visualizar_todos' o usuário vê apenas as próprias NCs
    e as dos subordinados em que é o supervisor responsável.
    """
    restringir = None
    if not pode_ver_todas_ncs(current_user):
        restringir = await colaborador_id_do_usuario(current_user)
        if restringir is None:
            return []  # usuário sem colaborador vinculado não vê NCs

    resultado = await NaoConformidadeService.listar_todos(
        colaborador_id=colaborador_id,
        status=status,
        mes=mes,
        ano=ano,
        restringir_a_colaborador_id=restringir
    )
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    return resultado if resultado else []


@router.post("", response_model=NaoConformidade, status_code=status.HTTP_201_CREATED, 
             dependencies=[Depends(requer_permissao("nc:criar"))])
async def criar_nc(nc: NaoConformidadeCreate):
    """Cria nova Não Conformidade vinculada a um ID de colaborador"""
    # Valida se o colaborador existe
    valida = await NaoConformidadeService.validar_colaborador(colaborador_id=nc.colaborador_id)
    
    if not valida:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    return await _criar_nc(
        colaborador_id=nc.colaborador_id,
        descricao=nc.descricao,
        data_ocorrencia=nc.data_ocorrencia,
        status_nc=nc.status,
        responsavel_id=nc.responsavel_id,
        auto_delacao=False
    )


async def _criar_nc(
    colaborador_id: int,
    descricao: str,
    data_ocorrencia: datetime,
    status_nc: str,
    responsavel_id: Optional[int],
    auto_delacao: bool
) -> dict:
    """Valida o supervisor responsável, grava e retorna a NC criada"""
    if not descricao or not descricao.strip():
        raise HTTPException(status_code=400, detail="A descrição é obrigatória")

    try:
        responsavel_final = await NaoConformidadeService.resolver_responsavel(
            colaborador_id=colaborador_id,
            responsavel_id=responsavel_id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    sucesso = await NaoConformidadeService.criar(
        colaborador_id=colaborador_id,
        descricao=descricao,
        data_ocorrencia=data_ocorrencia,
        status=status_nc,
        responsavel_id=responsavel_final,
        auto_delacao=auto_delacao
    )
    
    if sucesso is not True:
        raise HTTPException(status_code=500, detail="Erro ao criar NC")
    
    # Retorna completo com nome
    resultado = await NaoConformidadeService.buscar_ultima()
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    return resultado[0] if resultado else {}


# ========================================================================
# Supervisores vinculados / Auto-delação
# ========================================================================

@router.get("/supervisores/{colaborador_id}", response_model=List[SupervisorVinculado],
            dependencies=[Depends(requer_permissao("nc:criar"))])
async def listar_supervisores_colaborador(colaborador_id: int):
    """Supervisores ativos do colaborador (a tela pergunta quando houver mais de um)"""
    return await NaoConformidadeService.listar_supervisores(colaborador_id)


@router.get("/auto-delacao/contexto", response_model=AutoDelacaoContexto)
async def contexto_auto_delacao(current_user: dict = Depends(get_current_user)):
    """Colaborador vinculado ao usuário logado + seus supervisores.

    Auto-delação é liberada por padrão para todo usuário com colaborador vinculado
    (não depende de permissão). 404 quando não há vínculo.
    """
    colab = await NaoConformidadeService.buscar_colaborador_do_usuario(current_user.get("usuario_id"))
    if not colab:
        raise HTTPException(status_code=404, detail="Nenhum colaborador vinculado ao seu usuário")

    supervisores = await NaoConformidadeService.listar_supervisores(colab["id"])
    return {
        "colaborador_id": colab["id"],
        "nome_colaborador": colab["nome"],
        "supervisores": supervisores,
    }


@router.post("/auto-delacao", response_model=NaoConformidade, status_code=status.HTTP_201_CREATED)
async def criar_auto_delacao(
    dados: AutoDelacaoCreate,
    current_user: dict = Depends(get_current_user)
):
    """O próprio colaborador declara o erro (desconto com percentual reduzido).
    Liberado para todo usuário com colaborador vinculado."""
    colab = await NaoConformidadeService.buscar_colaborador_do_usuario(current_user.get("usuario_id"))
    if not colab:
        raise HTTPException(status_code=404, detail="Nenhum colaborador vinculado ao seu usuário")

    return await _criar_nc(
        colaborador_id=colab["id"],
        descricao=dados.descricao,
        data_ocorrencia=dados.data_ocorrencia or datetime.now(),
        status_nc="Pendente",
        responsavel_id=dados.responsavel_id,
        auto_delacao=True
    )


@router.put("/{nc_id}", response_model=NaoConformidade)
async def atualizar_nc(
    nc_id: int,
    nc_update: NaoConformidadeUpdate,
    current_user: dict = Depends(requer_permissao("nc:editar"))
):
    """Atualiza campos de uma NC (apenas os fornecidos)"""
    await garantir_acesso_nc(nc_id, current_user)

    # Se trocar colaborador ou supervisor, revalida o supervisor responsável
    alterar_responsavel = False
    responsavel_final = None
    if nc_update.colaborador_id is not None or nc_update.responsavel_id is not None:
        atual = await NaoConformidadeService.buscar_por_id(nc_id=nc_id)
        if not isinstance(atual, list) or not atual:
            raise HTTPException(status_code=404, detail="NC não encontrada")
        colaborador_alvo = nc_update.colaborador_id or atual[0]["colaborador_id"]
        try:
            responsavel_final = await NaoConformidadeService.resolver_responsavel(
                colaborador_id=colaborador_alvo,
                responsavel_id=nc_update.responsavel_id
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        alterar_responsavel = True

    try:
        sucesso = await NaoConformidadeService.atualizar(
            nc_id=nc_id,
            descricao=nc_update.descricao,
            data_ocorrencia=nc_update.data_ocorrencia,
            status=nc_update.status,
            colaborador_id=nc_update.colaborador_id,
            responsavel_id=responsavel_final,
            alterar_responsavel=alterar_responsavel
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    if sucesso is not True:
        raise HTTPException(status_code=500, detail="Erro ao atualizar NC")
    
    # Retorna atualizado
    resultado = await NaoConformidadeService.buscar_por_id(nc_id=nc_id)
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    if not resultado:
        raise HTTPException(status_code=404, detail="NC não encontrada")
    
    return resultado[0]


@router.post("/{nc_id}/deferir", response_model=NaoConformidade)
async def deferir_nc(nc_id: int, current_user: dict = Depends(requer_permissao("nc:auditoria"))):
    """Marca NC como Deferida"""
    await garantir_acesso_nc(nc_id, current_user)
    return await _atualizar_status_nc(nc_id, "Deferido")


@router.post("/{nc_id}/indeferir", response_model=NaoConformidade)
async def indeferir_nc(nc_id: int, current_user: dict = Depends(requer_permissao("nc:auditoria"))):
    """Marca NC como Indeferida"""
    await garantir_acesso_nc(nc_id, current_user)
    return await _atualizar_status_nc(nc_id, "Indeferido")


@router.post("/{nc_id}/resolver", response_model=NaoConformidade)
async def resolver_nc(nc_id: int, current_user: dict = Depends(requer_permissao("nc:auditoria"))):
    """Marca NC como Resolvida"""
    await garantir_acesso_nc(nc_id, current_user)
    return await _atualizar_status_nc(nc_id, "Resolvido")


async def _atualizar_status_nc(nc_id: int, novo_status: str) -> NaoConformidade:
    """Função auxiliar para atualizar status"""
    sucesso = await NaoConformidadeService.atualizar_status(
        nc_id=nc_id,
        novo_status=novo_status
    )
    
    if sucesso is not True:
        raise HTTPException(status_code=500, detail=f"Erro ao marcar NC como {novo_status}")
    
    # Retorna atualizado
    resultado = await NaoConformidadeService.buscar_por_id(nc_id=nc_id)
    
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])
    
    if not resultado:
        raise HTTPException(status_code=404, detail="NC não encontrada")
    
    return resultado[0]


@router.delete("/{nc_id}")
async def deletar_nc(nc_id: int, current_user: dict = Depends(requer_permissao("nc:excluir"))):
    """Exclui uma NC (e suas contestações em cascade)"""
    await garantir_acesso_nc(nc_id, current_user)
    sucesso = await NaoConformidadeService.excluir(nc_id=nc_id)
    
    if sucesso is not True:
        raise HTTPException(status_code=500, detail="Erro ao excluir NC")
    
    return {"message": "NC excluída com sucesso"}
