"""
Schemas Pydantic do módulo Conferência de NF
"""
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel

# 'real' -> bddemo | 'fiscal' -> Bdenter
Base = Literal["real", "fiscal"]


class NotaResumo(BaseModel):
    numord: int
    numnota: Optional[Union[int, str]] = None
    data: Optional[str] = None
    valor_total: Optional[float] = None
    fornecedor: Optional[str] = None


class BuscaNotasResponse(BaseModel):
    """
    action = 'found'       -> nota única, itens já carregados em `conferencia`
    action = 'select_note' -> mais de uma nota com o mesmo número, escolher em `notas`
    """
    action: Literal["found", "select_note"]
    notas: List[NotaResumo] = []
    conferencia: Optional["ConferenciaResponse"] = None


class ResumoNota(BaseModel):
    nota: Optional[str] = None
    fornecedor: Optional[str] = None
    quantidade_itens: int
    custo_total: float
    venda_total: float


class ConferenciaResponse(BaseModel):
    numord: int
    base: Base
    resumo: ResumoNota
    itens: List[Dict[str, Any]]


BuscaNotasResponse.model_rebuild()
