"""
Rotas do módulo Conferência de Entradas
Apenas endpoints e permissões; regra de negócio em services.py
"""
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, Path, Query, status

from auth.seguranca import requer_permissao
from .schemas import (
    Base, BuscaNotasResponse, ConferenciaRemarcacao, BuscaProdutosResponse, ConferenciaNota, ConferirRequest,
    ConferirItensRequest, HistoricoProduto, ItensConferidosResponse, NotaRecente, PreferenciasModulo,
    StatusConferencia,
)
from .services import (
    ConferenciaService,
    DIAS_RECENTES_MAXIMO, DIAS_RECENTES_PADRAO,
    LIMITE_ENTRADAS_MAXIMO, LIMITE_ENTRADAS_PADRAO,
    MESES_FORNECEDORES_MAXIMO, MESES_FORNECEDORES_PADRAO,
)


router = APIRouter(prefix="/conferencia-entradas", tags=["Conferência de Entradas"])

PERMISSAO = "conferencia_entradas:consultar"
PERMISSAO_CONFERIR = "conferencia_entradas:conferir"
NUMORD_MAXIMO = 2_147_483_647  # maior valor de uma coluna INT do SQL Server


def _usuario(current_user: dict) -> str:
    return current_user.get("nome", "SISTEMA")


def _login(current_user: dict) -> str:
    return current_user.get("usuario_id") or "SISTEMA"


# ---------- Por nota ----------

@router.get("/notas", response_model=BuscaNotasResponse)
async def buscar_notas(
    numero: str = Query(..., min_length=1, max_length=20),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Busca nota pelo número. Se houver mais de uma, devolve a lista para seleção."""
    return await ConferenciaService.buscar_por_numero(numero, base, _usuario(current_user))


@router.get("/notas-recentes", response_model=List[NotaRecente])
async def notas_recentes(
    dias: int = Query(DIAS_RECENTES_PADRAO, ge=1, le=DIAS_RECENTES_MAXIMO),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Notas que chegaram nos últimos `dias`, com itens fora do markup e status de conferência."""
    return await ConferenciaService.notas_recentes(dias, base, _usuario(current_user))


@router.get("/notas/{numord}", response_model=ConferenciaNota)
async def conferir_nota(
    numord: int = Path(..., ge=1, le=NUMORD_MAXIMO),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Itens da nota (por numord) com custos, markups, venda sugerida, variação de lista e totais."""
    return await ConferenciaService.conferir_nota(numord, base, _usuario(current_user))


@router.post("/notas/{numord}/conferencia", response_model=StatusConferencia, status_code=status.HTTP_201_CREATED)
async def marcar_conferida(
    dados: ConferirRequest,
    numord: int = Path(..., ge=1, le=NUMORD_MAXIMO),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO_CONFERIR)),
):
    """Marca a nota como conferida, registrando usuário, data e os totais do momento."""
    return await ConferenciaService.marcar_conferida(numord, base, current_user, dados.observacao)


@router.delete("/notas/{numord}/conferencia", status_code=status.HTTP_204_NO_CONTENT)
async def desmarcar_conferida(
    numord: int = Path(..., ge=1, le=NUMORD_MAXIMO),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO_CONFERIR)),
):
    """Desfaz a marcação de conferida."""
    await ConferenciaService.desmarcar_conferida(numord, base, current_user)


@router.post("/notas/{numord}/itens-conferidos", response_model=ItensConferidosResponse)
async def conferir_itens(
    dados: ConferirItensRequest,
    numord: int = Path(..., ge=1, le=NUMORD_MAXIMO),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO_CONFERIR)),
):
    """Marca ou desmarca itens da nota como conferidos (conferência item a item)."""
    conferidos = await ConferenciaService.conferir_itens(numord, base, current_user, dados.codigos, dados.conferido)
    return {"itens_conferidos": conferidos}


@router.get("/remarcacao/conferencia", response_model=Optional[ConferenciaRemarcacao])
async def conferencia_para_remarcacao(
    ambiente: Literal["producao", "demo", "treina"] = Query(...),
    numero: Optional[str] = Query(None, max_length=20),
    numord: Optional[int] = Query(None, ge=1, le=NUMORD_MAXIMO),
    current_user: dict = Depends(requer_permissao("precificacao:consultar", PERMISSAO)),
):
    """Quem conferiu a nota consultada na Remarcação (por número da nota ou numord)."""
    return await ConferenciaService.conferencia_para_remarcacao(
        ambiente, _usuario(current_user), numero=numero, numord=numord,
    )


# ---------- Por produto ----------

@router.get("/produtos", response_model=BuscaProdutosResponse)
async def buscar_produtos(
    termo: str = Query(..., min_length=1, max_length=100),
    base: Base = Query("real"),
    limite: int = Query(LIMITE_ENTRADAS_PADRAO, ge=1, le=LIMITE_ENTRADAS_MAXIMO),
    meses: int = Query(MESES_FORNECEDORES_PADRAO, ge=1, le=MESES_FORNECEDORES_MAXIMO),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Busca produto por código ou descrição. Produto único já vem com o histórico de entradas."""
    return await ConferenciaService.buscar_produtos(termo, base, _usuario(current_user), limite, meses)


@router.get("/produtos/{codpro}/entradas", response_model=HistoricoProduto)
async def historico_produto(
    codpro: str,
    base: Base = Query("real"),
    limite: int = Query(LIMITE_ENTRADAS_PADRAO, ge=1, le=LIMITE_ENTRADAS_MAXIMO),
    meses: int = Query(MESES_FORNECEDORES_PADRAO, ge=1, le=MESES_FORNECEDORES_MAXIMO),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Histórico de entradas de um produto e comparação de fornecedores no período."""
    return await ConferenciaService.historico_produto(codpro, base, _usuario(current_user), limite, meses)


# ---------- Preferências do usuário ----------

@router.get("/preferencias", response_model=PreferenciasModulo)
async def obter_preferencias(current_user: dict = Depends(requer_permissao(PERMISSAO))):
    """Colunas, cores, buscas recentes e limite de alerta do usuário logado."""
    return await ConferenciaService.obter_preferencias(_login(current_user))


@router.put("/preferencias", response_model=PreferenciasModulo)
async def salvar_preferencias(
    dados: PreferenciasModulo,
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Salva as preferências do módulo sem alterar as de outros módulos."""
    return await ConferenciaService.salvar_preferencias(_login(current_user), dados.model_dump(exclude_none=True))
