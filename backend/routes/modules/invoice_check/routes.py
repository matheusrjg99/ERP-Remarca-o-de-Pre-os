"""
Rotas do módulo Conferência de NF
Apenas endpoints e permissões; regra de negócio em services.py
"""
from fastapi import APIRouter, Depends, Query

from auth.seguranca import requer_permissao
from .schemas import Base, BuscaNotasResponse, ConferenciaResponse
from .services import ConferenciaNFService


router = APIRouter(prefix="/conferencia-nf", tags=["Conferência de NF"])

PERMISSAO = "conferencia_nf:consultar"


@router.get("/notas", response_model=BuscaNotasResponse)
async def buscar_notas(
    numero: str = Query(..., min_length=1, max_length=20),
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Busca nota pelo número. Se houver mais de uma, devolve a lista para seleção."""
    return await ConferenciaNFService.buscar_por_numero(numero, base, current_user.get("nome", "SISTEMA"))


@router.get("/notas/{numord}", response_model=ConferenciaResponse)
async def conferir_nota(
    numord: int,
    base: Base = Query("real"),
    current_user: dict = Depends(requer_permissao(PERMISSAO)),
):
    """Itens da nota (por numord) com custos, markups, venda sugerida e totais."""
    return await ConferenciaNFService.conferir_nota(numord, base, current_user.get("nome", "SISTEMA"))
