"""
Rotas de Operações - Módulo de Precificação (Remarcação de Preços)
Atualizações de Preço, Custo e Markup.
"""
import math

from fastapi import APIRouter, Depends, HTTPException, Query

from auth.seguranca import requer_permissao
from .services import OperationsService
from sql_repo import Scripts

router = APIRouter(prefix="/precificacao", tags=["Precificação - Operações"])


def _login_de(usuario: dict) -> str:
    """Login de quem fez a alteração, para a auditoria (antes saía sempre 'SISTEMA')."""
    return str(usuario.get("usuario_id") or usuario.get("nome") or "SISTEMA")


_VALOR_MAXIMO = 1_000_000_000  # acima disso é erro de digitação e estouraria a coluna no banco


def _exigir_valor_valido(valor: float, nome: str, minimo_exclusivo: float = 0.0) -> None:
    """Recusa valores que estragariam o cadastro: zero, negativos, 'nan', infinito."""
    if not math.isfinite(valor) or valor <= minimo_exclusivo or valor > _VALOR_MAXIMO:
        raise HTTPException(
            status_code=422,
            detail=f"{nome} inválido ({valor}). Nada foi gravado.",
        )

AMBIENTES = {
    "producao": "Bdenter",
    "demo": "bddemo",
    "treina": "bdtreina"
}

@router.put("/remarcar", dependencies=[Depends(requer_permissao("precificacao:editar"))])
async def remarcar_preco(
    codigo: str, 
    novo_preco: float, 
    ambiente: str = Query("treina", enum=["producao", "demo", "treina"]),
    usuario: dict = Depends(requer_permissao("precificacao:editar"))
):
    """Atualiza o preço de venda de um produto."""
    _exigir_valor_valido(novo_preco, "Preço de venda")
    db_name = AMBIENTES[ambiente]
    
    sucesso = await OperationsService.remarcar_preco(
        db_name=db_name,
        codigo=codigo,
        novo_preco=novo_preco,
        usuario_login=_login_de(usuario)
    )
    
    if sucesso is True:
        return {"status": "sucesso", "mensagem": f"Preço atualizado para R$ {novo_preco}"}
    raise HTTPException(status_code=500, detail=f"Erro: {sucesso}")


@router.put("/atualizar-custo", dependencies=[Depends(requer_permissao("precificacao:editar"))])
async def atualizar_custo(
    codigo: str, 
    novo_custo: float, 
    ambiente: str = Query("treina", enum=["producao", "demo", "treina"]),
    usuario: dict = Depends(requer_permissao("precificacao:editar"))
):
    """Atualiza o custo de um produto."""
    _exigir_valor_valido(novo_custo, "Custo")
    db_name = AMBIENTES[ambiente]
    
    sucesso = await OperationsService.atualizar_custo(
        db_name=db_name,
        codigo=codigo,
        novo_custo=novo_custo,
        usuario_login=_login_de(usuario)
    )
    
    if sucesso:
        return {"message": f"Custo do produto {codigo} atualizado com sucesso!"}
    else:
        raise HTTPException(status_code=500, detail=f"Falha ao atualizar o custo do produto {codigo}")


@router.put("/atualizar-mkp", dependencies=[Depends(requer_permissao("precificacao:editar"))])
async def atualizar_markup(
    codigo: str, 
    novo_mkp: float,
    ambiente: str = Query("treina", enum=["producao", "demo", "treina"]),
    usuario: dict = Depends(requer_permissao("precificacao:editar"))
):
    """Atualiza o markup de um produto."""
    _exigir_valor_valido(novo_mkp, "Markup", minimo_exclusivo=-100.0)
    db_name = AMBIENTES[ambiente]
    
    sucesso = await OperationsService.atualizar_markup(
        db_name=db_name,
        codigo=codigo,
        novo_mkp=novo_mkp,
        usuario_login=_login_de(usuario)
    )
    
    if sucesso is True:
        return {"status": "sucesso", "mensagem": f"Markup do produto {codigo} ajustado para {novo_mkp}%"}
    raise HTTPException(status_code=500, detail=f"Erro: {sucesso}")
