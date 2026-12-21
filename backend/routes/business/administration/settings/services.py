"""
Serviços para o módulo de Configurações do Usuário.
Contém toda a lógica de negócio e queries SQL relacionadas a preferências.
"""
import json
import logging
from typing import Dict, Any, Optional

from fastapi import HTTPException
from database import executar_query

logger = logging.getLogger(__name__)

# Chaves do JSON de preferências gravadas por rotas próprias (tamanho da letra, Conferência de
# Entradas). O PUT geral manda o JSON inteiro como a tela o carregou: estas chaves vêm sempre
# do banco, para uma tela aberta antes não apagar o que foi salvo depois em outra.
CHAVES_PROPRIAS = ("tamanho_fonte", "conferencia_entradas")
MODULOS_FONTE = ("remarcacao", "conferencia_entradas")


class SettingsService:
    """Classe de serviço para operações de configurações."""

    def __init__(self, usuario_logado: str):
        self.usuario_logado = usuario_logado
        logger.debug(f"SettingsService inicializado para usuário: {usuario_logado}")

    async def obter_preferencias(self) -> Dict[str, Any]:
        """
        Obtém as preferências salvas do usuário.
        Retorna dicionário vazio se não houver preferências salvas.
        """
        logger.debug(f"Buscando preferências do usuário: {self.usuario_logado}")
        
        try:
            query = "SELECT preferencias_json FROM API_USUARIOS WHERE login = ?"
            resultado = await executar_query(
                banco="Bddemo",
                query=query,
                params=(self.usuario_logado,),
                usuario=self.usuario_logado,
                endpoint="/api/usuario/preferencias"
            )
            
            logger.debug(f"Resultado da query: {resultado}")

            if isinstance(resultado, dict) and "erro" in resultado:
                # Falha do banco não é "sem preferências": a tela usa a cópia local
                raise HTTPException(status_code=503, detail="Preferências indisponíveis no momento.")

            if resultado and resultado[0].get("preferencias_json"):
                preferencias = json.loads(resultado[0]["preferencias_json"])
                logger.info(f"Preferências encontradas para {self.usuario_logado}")
                logger.debug(f"Conteúdo: {preferencias}")
                return preferencias
            else:
                logger.debug(
                    f"Nenhuma preferência encontrada para {self.usuario_logado}. "
                    "Retornando dicionário vazio."
                )
                return {}
                
        except json.JSONDecodeError as e:
            logger.error(
                f"Erro ao decodificar JSON das preferências do usuário "
                f"{self.usuario_logado}: {str(e)}"
            )
            return {}
        except HTTPException:
            raise
        except Exception as e:
            logger.error(
                f"Erro ao obter preferências do usuário {self.usuario_logado}: {str(e)}"
            )
            return {}

    async def _ler_preferencias_brutas(self) -> Dict[str, Any]:
        """Preferências gravadas; levanta erro se a leitura falhar (para não gravar por cima às cegas)."""
        resultado = await executar_query(
            banco="Bddemo",
            query="SELECT preferencias_json FROM API_USUARIOS WHERE login = ?",
            params=(self.usuario_logado,),
            usuario=self.usuario_logado,
            endpoint="/api/usuario/preferencias",
        )
        if isinstance(resultado, dict) and resultado.get("erro"):
            raise RuntimeError(resultado["erro"])
        if not resultado or not resultado[0].get("preferencias_json"):
            return {}
        try:
            dados = json.loads(resultado[0]["preferencias_json"])
        except json.JSONDecodeError:
            return {}
        return dados if isinstance(dados, dict) else {}

    async def salvar_tamanho_fonte(self, modulo: str, tamanho: int) -> bool:
        """Grava só o tamanho da letra do módulo ({modulo: %}), preservando as demais preferências."""
        try:
            dados = await self._ler_preferencias_brutas()
            atual = dados.get("tamanho_fonte")
            if not isinstance(atual, dict):
                # Formato anterior: um número só, que valia para todos os módulos
                atual = {m: atual for m in MODULOS_FONTE} if isinstance(atual, int) else {}
            atual[modulo] = tamanho
            dados["tamanho_fonte"] = atual
            sucesso = await executar_query(
                banco="Bddemo",
                query="UPDATE API_USUARIOS SET preferencias_json = ? WHERE login = ?",
                params=(json.dumps(dados, ensure_ascii=False), self.usuario_logado),
                is_select=False,
                usuario=self.usuario_logado,
                endpoint="/settings/tamanho-fonte",
            )
            return sucesso is True
        except Exception as e:
            logger.error(f"Erro ao salvar tamanho da letra de {self.usuario_logado}: {e}")
            return False

    async def salvar_preferencias(self, preferencias: Dict[str, Any]) -> bool:
        """
        Salva as preferências do usuário no banco de dados.
        Retorna True se sucesso, False caso contrário.
        """
        logger.debug(f"Salvando preferências do usuário: {self.usuario_logado}")
        logger.debug(f"Preferências a serem salvas: {preferencias}")
        
        try:
            atuais = await self._ler_preferencias_brutas()
            preferencias = {k: v for k, v in preferencias.items() if k not in CHAVES_PROPRIAS}
            preferencias.update({k: atuais[k] for k in CHAVES_PROPRIAS if k in atuais})
            json_str = json.dumps(preferencias)
            query = "UPDATE API_USUARIOS SET preferencias_json = ? WHERE login = ?"
            params = (json_str, self.usuario_logado)
            
            sucesso = await executar_query(
                banco="Bddemo",
                query=query,
                params=params,
                is_select=False,
                usuario=self.usuario_logado,
                endpoint="/api/usuario/preferencias"
            )
            
            if sucesso is True:
                logger.info(f"Preferências salvas com sucesso para {self.usuario_logado}")
            else:
                logger.warning(
                    f"Falha ao salvar preferências para {self.usuario_logado}. "
                    f"Retorno: {sucesso}"
                )
            
            return sucesso is True
            
        except (TypeError, ValueError) as e:
            logger.error(
                f"Erro ao codificar preferências em JSON para "
                f"{self.usuario_logado}: {str(e)}"
            )
            return False
        except Exception as e:
            logger.error(
                f"Erro ao salvar preferências do usuário {self.usuario_logado}: {str(e)}"
            )
            return False