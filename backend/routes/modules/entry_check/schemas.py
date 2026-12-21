"""
Schemas Pydantic do módulo Conferência de Entradas
"""
from typing import Annotated, Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field

# 'real' -> bddemo | 'fiscal' -> Bdenter
Base = Literal["real", "fiscal"]


# ---------- Status de conferência ----------

class StatusConferencia(BaseModel):
    usuario_nome: Optional[str] = None
    data_hora: Optional[str] = None
    observacao: Optional[str] = None


class ConferenciaRemarcacao(BaseModel):
    """Status de conferência de uma nota consultada na Remarcação."""
    numord: int
    numnota: Optional[Union[int, str]] = None
    conferencia: Optional[StatusConferencia] = None


class ConferirRequest(BaseModel):
    observacao: Optional[str] = Field(None, max_length=200)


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


class ItemConferido(BaseModel):
    usuario_nome: Optional[str] = None
    data_hora: Optional[str] = None


class ConferenciaNota(BaseModel):
    numord: int
    base: Base
    resumo: ResumoNota
    itens: List[Dict[str, Any]]
    status_conferencia: Optional[StatusConferencia] = None
    # Conferência item a item: código do produto -> quem conferiu e quando
    itens_conferidos: Dict[str, ItemConferido] = {}
    # False quando a tabela de itens não existe e não pôde ser criada (falta permissão no banco)
    conferencia_itens_disponivel: bool = True


class ConferirItensRequest(BaseModel):
    """Marca (conferido=true) ou desmarca itens da nota, pelo código do produto."""
    codigos: List[Annotated[str, Field(min_length=1, max_length=30)]] = Field(..., min_length=1, max_length=5000)
    conferido: bool


class ItensConferidosResponse(BaseModel):
    itens_conferidos: Dict[str, ItemConferido] = {}


class BuscaNotasResponse(BaseModel):
    """found -> nota única já conferida | select_note -> escolher em `notas`"""
    action: Literal["found", "select_note"]
    notas: List[NotaResumo] = []
    conferencia: Optional[ConferenciaNota] = None


class NotaRecente(BaseModel):
    numord: int
    numnota: Optional[Union[int, str]] = None
    data: Optional[str] = None
    fornecedor: Optional[str] = None
    valor_total: Optional[float] = None
    itens: int
    itens_abaixo_markup: int
    itens_acima_markup: int
    status_conferencia: Optional[StatusConferencia] = None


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


class FornecedorProduto(BaseModel):
    fornecedor: str
    compras: int
    quantidade: Optional[float] = None
    menor_lista: Optional[float] = None
    media_lista: Optional[float] = None
    ultimo_lista: Optional[float] = None
    menor_custo: Optional[float] = None
    media_custo: Optional[float] = None
    ultimo_custo: Optional[float] = None
    ultima_compra: Optional[str] = None


class HistoricoProduto(BaseModel):
    base: Base
    resumo: ResumoProduto
    entradas: List[Dict[str, Any]]
    fornecedores: List[FornecedorProduto] = []
    meses_fornecedores: int


class BuscaProdutosResponse(BaseModel):
    """found -> produto único com histórico | select_product -> escolher em `produtos`"""
    action: Literal["found", "select_product"]
    produtos: List[ProdutoResumo] = []
    historico: Optional[HistoricoProduto] = None


# ---------- Preferências (guardadas em API_USUARIOS.preferencias_json) ----------

class PreferenciasTabela(BaseModel):
    """Colunas visíveis (na ordem) e nomes personalizados de uma tabela do módulo."""
    visiveis: Optional[List[str]] = Field(None, max_length=50)
    rotulos: Optional[Dict[str, Annotated[str, Field(max_length=40)]]] = Field(None, max_length=60)


class RegraCorIndicador(BaseModel):
    limite: float = Field(..., ge=-1e9, le=1e9)
    cor: str = Field(..., pattern=r"^#[0-9a-fA-F]{6}$")


class PreferenciaIndicador(BaseModel):
    """Um cartão do painel de detalhamento: nome, cor normal e cores para valor alto/baixo."""
    chave: str = Field(..., max_length=60)
    rotulo: Optional[str] = Field(None, max_length=40)
    cor: Optional[str] = Field(None, pattern=r"^#[0-9a-fA-F]{6}$")
    alto: Optional[RegraCorIndicador] = None
    baixo: Optional[RegraCorIndicador] = None


class PreferenciasModulo(BaseModel):
    visiveis: Optional[List[str]] = Field(None, max_length=50)
    cores: Optional[Dict[str, str]] = None
    recentes: Optional[Dict[str, List[str]]] = None
    limite_aumento_lista: Optional[float] = Field(None, ge=0, le=1000)
    # Versão da lista de colunas que o usuário salvou (colunas novas entram visíveis uma única vez)
    versao_colunas: Optional[int] = Field(None, ge=1, le=100)
    # Nome que o usuário deu a cada coluna (chave da coluna -> nome exibido)
    rotulos: Optional[Dict[str, Annotated[str, Field(max_length=40)]]] = Field(None, max_length=60)
    # As outras tabelas (a da nota usa visiveis/rotulos acima, por compatibilidade)
    tabelas: Optional[Dict[Literal["produto", "fornecedores", "recentes"], PreferenciasTabela]] = None
    # Cartões do painel de detalhamento de cada visão, na ordem do usuário
    indicadores: Optional[Dict[Literal["nota", "produto"], List[PreferenciaIndicador]]] = None
    # Largura (px) das colunas arrastadas pelo usuário em cada tabela; ausente = conteúdo inteiro
    larguras: Optional[Dict[
        Literal["nota", "produto", "fornecedores", "recentes"],
        Dict[Annotated[str, Field(max_length=60)], Annotated[int, Field(ge=40, le=3000)]],
    ]] = None
