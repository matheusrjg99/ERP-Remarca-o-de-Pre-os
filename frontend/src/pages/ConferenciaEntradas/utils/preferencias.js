import { COLUNAS_PADRAO, CORES_PADRAO } from './colunas';

// Preferências por usuário no navegador (no desktop ficavam em %APPDATA%/ConfereNota)
const chaveStorage = () => {
  const usuario = localStorage.getItem('usuario') || 'anonimo';
  return `sophon:conferencia_entradas:prefs:${usuario}`;
};

const MAX_RECENTES = 6;

function ler() {
  try {
    return JSON.parse(localStorage.getItem(chaveStorage())) || {};
  } catch {
    return {};
  }
}

function gravar(parcial) {
  localStorage.setItem(chaveStorage(), JSON.stringify({ ...ler(), ...parcial }));
}

export function carregarColunas() {
  const visiveis = Array.isArray(ler().visiveis) ? ler().visiveis : [];
  const validas = [...new Set(visiveis.filter((c) => COLUNAS_PADRAO.includes(c)))];
  return validas.length ? validas : [...COLUNAS_PADRAO];
}

export function carregarCores() {
  const cores = ler().cores || {};
  const resultado = { ...CORES_PADRAO };
  Object.keys(CORES_PADRAO).forEach((k) => {
    if (typeof cores[k] === 'string') resultado[k] = cores[k];
  });
  return resultado;
}

export function salvarPreferencias(visiveis, cores) {
  gravar({ visiveis, cores });
}

/** Buscas recentes por modo ('nota' | 'produto') */
export function carregarRecentes(modo) {
  const recentes = ler().recentes?.[modo];
  return Array.isArray(recentes) ? recentes : [];
}

export function registrarRecente(modo, termo) {
  const atuais = carregarRecentes(modo).filter((t) => t !== termo);
  const recentes = { ...(ler().recentes || {}), [modo]: [termo, ...atuais].slice(0, MAX_RECENTES) };
  gravar({ recentes });
  return recentes[modo];
}
