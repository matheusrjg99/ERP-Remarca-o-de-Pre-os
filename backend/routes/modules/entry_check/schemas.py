"""
Schemas Pydantic do módulo Conferência de Entradas
"""
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel

# 'real' -> bddemo | 'fiscal' -> Bdenter
Base = Literal["real", "fiscal"]


# ---------- Por nota ----------

class NotaResumo(BaseModel):
    numord: int
    numnota: Optional[Union[int, str]] = None
    data: Optional[str] = None
    valor_total: Optional[float] = None
    fornecedor: Optional[str] = None


class ResumoNota(BaseModel):
    nota: Optional[str] = None
    fornecedor: Optional[str] = None
    data: Optional[str] = None
    quantidade_itens: int
    custo_total: float
    venda_total: float
    itens_acima_markup: int
    itens_abaixo_markup: int


class ConferenciaNota(BaseModel):
    numord: int
    base: Base
    resumo: ResumoNota
    itens: List[Dict[str, Any]]


class BuscaNotasResponse(BaseModel):
    """found -> nota única já conferida | select_note -> escolher em `notas`"""
    action: Literal["found", "select_note"]
    notas: List[NotaResumo] = []
    conferencia: Optional[ConferenciaNota] = None


# ---------- Por produto ----------

class ProdutoResumo(BaseModel):
    codpro: Union[int, str]
    descricao: Optional[str] = None
    fornecedor: Optional[str] = None
    disponibilidade: Optional[str] = None


class ResumoProduto(BaseModel):
    codpro: Union[int, str]
    descricao: Optional[str] = None
    disponibilidade: Optional[str] = None
    custo_atual: Optional[float] = None
    venda_atual: Optional[float] = None
    venda_sugerida: Optional[float] = None
    mkp: Optional[float] = None
    mkp_real: Optional[float] = None
    dif_mkp: Optional[float] = None
    ultima_remarcacao: Optional[str] = None
    quantidade_entradas: int
    ultima_entrada: Optional[str] = None
    ultimo_preco_lista: Optional[float] = None
    variacao_lista_pct: Optional[float] = None


class HistoricoProduto(BaseModel):
    base: Base
    resumo: ResumoProduto
    entradas: List[Dict[str, Any]]


class BuscaProdutosResponse(BaseModel):
    """found -> produto único com histórico | select_product -> escolher em `produtos`"""
    action: Literal["found", "select_product"]
    produtos: List[ProdutoResumo] = []
    historico: Optional[HistoricoProduto] = None
