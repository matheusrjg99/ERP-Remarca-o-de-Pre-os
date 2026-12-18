import { useCallback, useEffect, useState } from 'react';
import { settingsService } from '@/services/settingsService';
import { error as logError } from '@/utils/logger';

// Tamanho da letra, em % do normal: por usuário e por módulo ('remarcacao', 'conferencia_entradas')
export const TAMANHOS_FONTE = [90, 100, 115, 130, 150];

const valido = (v) => TAMANHOS_FONTE.includes(Number(v));
const usuario = () => localStorage.getItem('usuario') || 'anonimo';
const chaveLocal = (modulo) => `sophon:tamanho_fonte:${modulo}:${usuario()}`;
// Formato anterior: um valor só para todos os módulos
const chaveAntiga = () => `sophon:tamanho_fonte:${usuario()}`;

function lerLocal(modulo) {
  const v = Number(localStorage.getItem(chaveLocal(modulo)) ?? localStorage.getItem(chaveAntiga()));
  return valido(v) ? v : 100;
}

/** Valor do módulo no servidor: { modulo: % } ou, no formato anterior, um número só */
function doServidor(dados, modulo) {
  const v = dados?.tamanho_fonte;
  return Number(v && typeof v === 'object' ? v[modulo] : v);
}

/**
 * [tamanho, mudar]: mudar(+1) aumenta, mudar(-1) diminui, mudar(0) volta a 100%.
 * Começa com a cópia deste navegador (sem piscar em 100%) e confirma no servidor.
 * Se o servidor ainda não tem o valor, fica o deste navegador e ele é gravado lá.
 */
export function useTamanhoFonte(modulo) {
  const [tamanho, setTamanho] = useState(() => lerLocal(modulo));

  useEffect(() => {
    let ativo = true;
    settingsService
      .getPreferencias()
      .then((dados) => {
        if (!ativo) return;
        const servidor = doServidor(dados, modulo);
        if (valido(servidor)) {
          setTamanho(servidor);
          localStorage.setItem(chaveLocal(modulo), String(servidor));
        } else {
          const local = lerLocal(modulo);
          if (local !== 100) settingsService.salvarTamanhoFonte(modulo, local).catch(() => {});
        }
      })
      .catch((err) => logError('Tamanho da letra do servidor indisponível; usando o deste navegador.', err));
    return () => {
      ativo = false;
    };
  }, [modulo]);

  const mudar = useCallback((passo) => {
    setTamanho((atual) => {
      const i = TAMANHOS_FONTE.indexOf(atual);
      const novo = passo === 0 ? 100 : TAMANHOS_FONTE[Math.min(Math.max(i + passo, 0), TAMANHOS_FONTE.length - 1)];
      if (novo !== atual) {
        localStorage.setItem(chaveLocal(modulo), String(novo));
        settingsService
          .salvarTamanhoFonte(modulo, novo)
          .catch((err) => logError('Não foi possível salvar o tamanho da letra no servidor.', err));
      }
      return novo;
    });
  }, [modulo]);

  return [tamanho, mudar];
}

/** Estilo do contêiner do módulo: amplia tudo e informa a escala (--escala) para alturas em vh */
export const estiloEscala = (tamanho) => ({ zoom: tamanho / 100, '--escala': tamanho / 100 });

/** Escala aplicada a um elemento, para converter coordenadas do mouse em px do CSS */
export function escalaDe(el) {
  if (!el) return 1;
  return parseFloat(getComputedStyle(el).getPropertyValue('--escala')) || 1;
}
