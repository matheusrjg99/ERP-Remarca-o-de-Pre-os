"""
Rotas do módulo Conferência de Entradas
Apenas endpoints e permissões; regra de negócio em services.py
"""
from fastapi import APIRouter, Depends, Query

from auth.seguranca import requer_permissao
from .schemas import Base, BuscaNotasResponse, BuscaProdutosResponse, ConferenciaNota, HistoricoProduto
from .services import ConferenciaService, LIMITE_ENTRADAS_MAXIMO, LIMITE_ENTRADAS_PADRAO


router = APIRouter(prefix="/conferencia-entradas", tags=["Conferência de Entradas"])

PERMISSAO = "conferencia_entradas:consultar"


def _usuario(current_user: dict) -> str:
    return current_user.get("nome", "SISTEMA")


@router.get("/notas", response_model=BuscaNotasResponse)
async def buscar_notas(
    numero: str = Query(..., min_length=1, max_length=20),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Busca nota pelo número. Se houver mais de uma, devolve a lista para seleção."""
    return await ConferenciaService.buscar_por_numero(numero, base, _usuario(current_user))


@router.get("/notas/{numord}", response_model=ConferenciaNota)
async def conferir_nota(
    numord: int,
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Itens da nota (por numord) com custos, markups, venda sugerida e totais."""
    return await ConferenciaService.conferir_nota(numord, base, _usuario(current_user))


@router.get("/produtos", response_model=BuscaProdutosResponse)
async def buscar_produtos(
    termo: str = Query(..., min_length=1, max_length=100),
    base: Base = Query("real"),
    limite: int = Query(LIMITE_ENTRADAS_PADRAO, ge=1, le=LIMITE_ENTRADAS_MAXIMO),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Busca produto por código ou descrição. Produto único já vem com o histórico de entradas."""
    return await ConferenciaService.buscar_produtos(termo, base, _usuario(current_user), limite)


@router.get("/produtos/{codpro}/entradas", response_model=HistoricoProduto)
async def historico_produto(
    codpro: str,
    base: Base = Query("real"),
    limite: int = Query(LIMITE_ENTRADAS_PADRAO, ge=1, le=LIMITE_ENTRADAS_MAXIMO),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Histórico de entradas (notas de compra) de um produto, mais recentes primeiro."""
    return await ConferenciaService.historico_produto(codpro, base, _usuario(current_user), limite)
