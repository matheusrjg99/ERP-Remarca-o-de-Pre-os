"""
Services do módulo Conferência de NF
Regra de negócio portada do Confere_NFE (app/services/nota_service.py e
janela_principal.py): busca de nota por número, itens por numord e totais.
"""
from decimal import Decimal
from typing import Any, Dict, List

from fastapi import HTTPException

from database import executar_query
from .queries import QUERIES


# Chave lógica -> banco real no SQL Server
BANCOS = {
    "real": "bddemo",
    "fiscal": "Bdenter",
}


def _resolver_banco(base: str) -> str:
    banco = BANCOS.get(base)
    if not banco:
        raise HTTPException(status_code=400, detail="Base inválida. Use 'real' ou 'fiscal'.")
    return banco


def _checar_erro(resultado: Any) -> None:
    if isinstance(resultado, dict) and "erro" in resultado:
        raise HTTPException(status_code=500, detail=resultado["erro"])


def _num(valor: Any) -> float:
    try:
        return float(valor or 0)
    except (TypeError, ValueError):
        return 0.0


def _normalizar(linha: Dict[str, Any]) -> Dict[str, Any]:
    """Decimal -> float para serialização consistente."""
    return {k: (float(v) if isinstance(v, Decimal) else v) for k, v in linha.items()}


class ConferenciaNFService:

    @staticmethod
    async def buscar_notas(numero: str, base: str, usuario: str) -> List[Dict[str, Any]]:
        numero = (numero or "").strip()
        if not numero.isdigit():
            raise HTTPException(status_code=400, detail="Informe um número de nota válido (somente dígitos).")

        resultado = await executar_query(
            banco=_resolver_banco(base),
            query=QUERIES["buscar_notas_por_numero"],
            params=(numero,),
            usuario=usuario,
            endpoint="/conferencia-nf/notas",
        )
        _checar_erro(resultado)
        return [_normalizar(n) for n in (resultado or [])]

    @staticmethod
    async def conferir_nota(numord: int, base: str, usuario: str) -> Dict[str, Any]:
        resultado = await executar_query(
            banco=_resolver_banco(base),
            query=QUERIES["itens_nota"],
            params=(numord,),
            usuario=usuario,
            endpoint=f"/conferencia-nf/nf/{numord}",
        )
        _checar_erro(resultado)
        itens = [_normalizar(i) for i in (resultado or [])]

        primeiro = itens[0] if itens else {}
        resumo = {
            "nota": str(primeiro.get("nota")) if primeiro.get("nota") is not None else None,
            "fornecedor": primeiro.get("Fornecedor"),
            "quantidade_itens": len(itens),
            # Totais = preço unitário x quantidade, somados por item
            "custo_total": round(sum(_num(i.get("RS_CUSTO")) * _num(i.get("QUAN")) for i in itens), 2),
            "venda_total": round(sum(_num(i.get("RS_VEN_REAL")) * _num(i.get("QUAN")) for i in itens), 2),
        }
        return {"numord": numord, "base": base, "resumo": resumo, "itens": itens}

    @staticmethod
    async def buscar_por_numero(numero: str, base: str, usuario: str) -> Dict[str, Any]:
        """0 notas -> 404 | 1 nota -> já confere | N notas -> pede seleção."""
        notas = await ConferenciaNFService.buscar_notas(numero, base, usuario)
        if not notas:
            raise HTTPException(status_code=404, detail="Nenhuma nota encontrada para esse número.")
        if len(notas) > 1:
            return {"action": "select_note", "notas": notas}
        conferencia = await ConferenciaNFService.conferir_nota(int(notas[0]["numord"]), base, usuario)
        return {"action": "found", "notas": notas, "conferencia": conferencia}
