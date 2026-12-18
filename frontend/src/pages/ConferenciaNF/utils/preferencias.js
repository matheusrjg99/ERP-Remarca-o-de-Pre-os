import { COLUNAS_PADRAO, CORES_PADRAO } from './colunas';

// Preferências por usuário no navegador (no desktop ficavam em %APPDATA%/ConfereNota)
const chaveStorage = () => {
  const usuario = localStorage.getItem('usuario') || 'anonimo';
  return `sophon:conferencia_nf:prefs:${usuario}`;
};

function ler() {
  try {
    return JSON.parse(localStorage.getItem(chaveStorage())) || {};
  } catch {
    return {};
  }
}

function gravar(dados) {
  localStorage.setItem(chaveStorage(), JSON.stringify(dados));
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
  gravar({ ...ler(), visiveis, cores });
}
