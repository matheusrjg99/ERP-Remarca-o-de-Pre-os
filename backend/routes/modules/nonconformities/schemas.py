"""
Schemas Pydantic para módulo de Não Conformidades
Define modelos de validação de entrada e saída
"""
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class NaoConformidadeBase(BaseModel):
    descricao: str
    data_ocorrencia: datetime
    status: str = 'Pendente'  # Pendente, Contestado, Deferido, Indeferido, Resolvido


class NaoConformidadeCreate(NaoConformidadeBase):
    colaborador_id: int
    # Obrigatório apenas quando o colaborador tem mais de um supervisor vinculado
    responsavel_id: Optional[int] = None


class AutoDelacaoCreate(BaseModel):
    """Auto-delação: o colaborador é sempre o vinculado ao usuário logado"""
    descricao: str
    data_ocorrencia: Optional[datetime] = None
    responsavel_id: Optional[int] = None


class SupervisorVinculado(BaseModel):
    responsavel_id: int
    nome_responsavel: str


class AutoDelacaoContexto(BaseModel):
    """Dados para a tela de auto-delação"""
    colaborador_id: int
    nome_colaborador: str
    supervisores: List[SupervisorVinculado] = []


class NaoConformidadeUpdate(BaseModel):
    descricao: Optional[str] = None
    data_ocorrencia: Optional[datetime] = None
    status: Optional[str] = None
    colaborador_id: Optional[int] = None
    responsavel_id: Optional[int] = None


class NaoConformidade(NaoConformidadeBase):
    id: int
    colaborador_id: int
    nome_colaborador: str
    responsavel_id: Optional[int] = None
    nome_responsavel: Optional[str] = None
    auto_delacao: bool = False
    criado_em: datetime
    atualizado_em: Optional[datetime] = None

    class Config:
        from_attributes = True
