import {
  COLUNAS, COLUNAS_ENTRADAS, COLUNAS_PADRAO, CORES_PADRAO, LIMITE_AUMENTO_LISTA_PADRAO, TAMANHO_MAXIMO_ROTULO,
} from './colunas';

/**
 * Preferências do módulo.
 * Fonte principal: servidor (API_USUARIOS.preferencias_json, chave 'conferencia_entradas'),
 * para acompanhar o usuário em qualquer computador.
 * O localStorage guarda uma cópia para abrir a tela na hora e funcionar se o servidor falhar.
 */

const MAX_RECENTES = 6;

// Ajustes aplicados uma única vez às colunas que o usuário já tinha salvo:
// a coluna fica visível, logo depois da âncora (v2: coluna nova; v3: Custo ao lado da lista; v4: Custo na nota)
const AJUSTES_COLUNAS = [
  { chave: 'RS_LISTA_UN', depoisDe: 'RS_LISTA', versao: 2 },
  { chave: 'RS_CUSTO', depoisDe: 'RS_LISTA_UN', versao: 3 },
  { chave: 'RS_CUSTO_NOTA', depoisDe: 'RS_CUSTO', versao: 4 },
];
export const VERSAO_COLUNAS = 4;

function aplicarAjustes(visiveis, versao) {
  let lista = [...visiveis];
  AJUSTES_COLUNAS.filter((c) => versao < c.versao).forEach((c) => {
    lista = lista.filter((k) => k !== c.chave);
    const pos = lista.indexOf(c.depoisDe);
    lista.splice(pos >= 0 ? pos + 1 : lista.length, 0, c.chave);
  });
  return lista;
}

const CHAVES_RENOMEAVEIS = new Set([...COLUNAS, ...COLUNAS_ENTRADAS].map((c) => c.chave));

/** Só nomes de colunas conhecidas, sem espaços sobrando e no tamanho máximo */
export function normalizarRotulos(bruto) {
  const rotulos = {};
  if (bruto && typeof bruto === 'object') {
    Object.entries(bruto).forEach(([chave, nome]) => {
      const limpo = typeof nome === 'string' ? nome.trim().slice(0, TAMANHO_MAXIMO_ROTULO) : '';
      if (CHAVES_RENOMEAVEIS.has(chave) && limpo) rotulos[chave] = limpo;
    });
  }
  return rotulos;
}

const chaveStorage = () => {
  const usuario = localStorage.getItem('usuario') || 'anonimo';
  return `sophon:conferencia_entradas:prefs:${usuario}`;
};

/** Garante formato válido, descartando colunas e disponibilidades desconhecidas */
export function normalizar(bruto = {}) {
  const versao = Number(bruto.versao_colunas) || 1;
  const visiveis = Array.isArray(bruto.visiveis)
    ? aplicarAjustes([...new Set(bruto.visiveis.filter((c) => COLUNAS_PADRAO.includes(c)))], versao)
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
    versao_colunas: VERSAO_COLUNAS,
    rotulos: normalizarRotulos(bruto.rotulos),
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
