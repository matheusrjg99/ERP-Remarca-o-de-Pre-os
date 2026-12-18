import { COLUNAS_PADRAO, CORES_PADRAO, LIMITE_AUMENTO_LISTA_PADRAO } from './colunas';

/**
 * Preferências do módulo.
 * Fonte principal: servidor (API_USUARIOS.preferencias_json, chave 'conferencia_entradas'),
 * para acompanhar o usuário em qualquer computador.
 * O localStorage guarda uma cópia para abrir a tela na hora e funcionar se o servidor falhar.
 */

const MAX_RECENTES = 6;

const chaveStorage = () => {
  const usuario = localStorage.getItem('usuario') || 'anonimo';
  return `sophon:conferencia_entradas:prefs:${usuario}`;
};

/** Garante formato válido, descartando colunas e disponibilidades desconhecidas */
export function normalizar(bruto = {}) {
  const visiveis = Array.isArray(bruto.visiveis)
    ? [...new Set(bruto.visiveis.filter((c) => COLUNAS_PADRAO.includes(c)))]
    : [];
  const cores = { ...CORES_PADRAO };
  Object.keys(CORES_PADRAO).forEach((k) => {
    if (typeof bruto.cores?.[k] === 'string') cores[k] = bruto.cores[k];
  });
  const recentes = {
    nota: Array.isArray(bruto.recentes?.nota) ? bruto.recentes.nota.slice(0, MAX_RECENTES) : [],
    produto: Array.isArray(bruto.recentes?.produto) ? bruto.recentes.produto.slice(0, MAX_RECENTES) : [],
  };
  const limite = Number(bruto.limite_aumento_lista);
  return {
    visiveis: visiveis.length ? visiveis : [...COLUNAS_PADRAO],
    cores,
    recentes,
    limite_aumento_lista: Number.isFinite(limite) && limite >= 0 ? limite : LIMITE_AUMENTO_LISTA_PADRAO,
  };
}

export function lerLocal() {
  try {
    return JSON.parse(localStorage.getItem(chaveStorage())) || null;
  } catch {
    return null;
  }
}

export function gravarLocal(prefs) {
  localStorage.setItem(chaveStorage(), JSON.stringify(prefs));
}

/** Servidor sem nada salvo para o módulo */
export const servidorVazio = (dados) =>
  !dados || Object.values(dados).every((v) => v === null || v === undefined);

/** Coloca `termo` no topo das buscas recentes do modo */
export function comRecente(prefs, modo, termo) {
  const lista = [termo, ...prefs.recentes[modo].filter((t) => t !== termo)].slice(0, MAX_RECENTES);
  return { ...prefs, recentes: { ...prefs.recentes, [modo]: lista } };
}
