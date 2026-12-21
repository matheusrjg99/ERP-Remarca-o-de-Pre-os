import {
  COLUNAS_PADRAO, CORES_PADRAO, LIMITE_AUMENTO_LISTA_PADRAO, TABELAS, TAMANHO_MAXIMO_ROTULO,
} from './colunas';
import { normalizarIndicadores } from './indicadores';
import { normalizarLarguras } from './larguras';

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
  { chave: 'VAR_CUSTO', depoisDe: 'VAR_LISTA', versao: 8 },
];
export const VERSAO_COLUNAS = 8;

// v5: colunas de custo na comparação de fornecedores, antes das de lista
const CUSTO_FORNECEDORES = ['ultimo_custo', 'menor_custo', 'media_custo'];

function aplicarAjustes(visiveis, versao) {
  let lista = [...visiveis];
  AJUSTES_COLUNAS.filter((c) => versao < c.versao).forEach((c) => {
    lista = lista.filter((k) => k !== c.chave);
    const pos = lista.indexOf(c.depoisDe);
    lista.splice(pos >= 0 ? pos + 1 : lista.length, 0, c.chave);
  });
  return lista;
}

function comCustoFornecedores(visiveis) {
  const lista = visiveis.filter((k) => !CUSTO_FORNECEDORES.includes(k));
  const pos = lista.indexOf('ultimo_lista');
  lista.splice(pos >= 0 ? pos : lista.length, 0, ...CUSTO_FORNECEDORES);
  return lista;
}

const chavesDe = (tabela) => TABELAS[tabela].colunas.map((c) => c.chave);

/** Só nomes de colunas da tabela, sem espaços sobrando e no tamanho máximo */
export function normalizarRotulos(bruto, tabela = 'nota') {
  const validas = new Set(chavesDe(tabela));
  const rotulos = {};
  if (bruto && typeof bruto === 'object') {
    Object.entries(bruto).forEach(([chave, nome]) => {
      const limpo = typeof nome === 'string' ? nome.trim().slice(0, TAMANHO_MAXIMO_ROTULO) : '';
      if (validas.has(chave) && limpo) rotulos[chave] = limpo;
    });
  }
  return rotulos;
}

/** Colunas visíveis conhecidas, sem repetição; vazio vira o padrão (todas) */
function normalizarVisiveis(bruto, tabela) {
  const todas = chavesDe(tabela);
  const lista = Array.isArray(bruto) ? [...new Set(bruto.filter((c) => todas.includes(c)))] : [];
  return lista.length ? lista : todas;
}

// Tabelas guardadas em `tabelas`; a da nota fica em visiveis/rotulos (formato antigo)
export const OUTRAS_TABELAS = ['produto', 'fornecedores', 'recentes'];

/** { visiveis, rotulos } de uma tabela */
export function configDe(prefs, tabela) {
  if (tabela === 'nota') return { visiveis: prefs.visiveis, rotulos: prefs.rotulos };
  return prefs.tabelas[tabela];
}

/** Colunas visíveis da tabela, na ordem do usuário e com os nomes que ele deu */
export function colunasDe(prefs, tabela) {
  const { visiveis, rotulos } = configDe(prefs, tabela);
  const mapa = Object.fromEntries(TABELAS[tabela].colunas.map((c) => [c.chave, c]));
  return visiveis
    .map((k) => mapa[k])
    .filter(Boolean)
    .map((c) => (rotulos[c.chave] ? { ...c, rotulo: rotulos[c.chave] } : c));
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
    rotulos: normalizarRotulos(bruto.rotulos, 'nota'),
    tabelas: Object.fromEntries(
      OUTRAS_TABELAS.map((t) => {
        const salvo = bruto.tabelas?.[t];
        // Antes, os nomes da nota valiam também no histórico do produto: continuam valendo
        const rotulosIniciais = salvo ? salvo.rotulos : t === 'produto' ? bruto.rotulos : null;
        // Histórico do produto: "Var. lista" foi trocada por "Var. custo" na mesma posição
        const visiveisSalvas = t === 'produto' && Array.isArray(salvo?.visiveis)
          ? salvo.visiveis.map((c) => (c === 'VAR_LISTA' ? 'VAR_CUSTO' : c))
          : t === 'fornecedores' && Array.isArray(salvo?.visiveis) && versao < 5
            ? comCustoFornecedores(salvo.visiveis)
            : t === 'recentes' && Array.isArray(salvo?.visiveis) && versao < 6 && !salvo.visiveis.includes('numord')
              // v6: ordem (numord) ao lado do número da nota, para separar notas de mesmo número
              ? salvo.visiveis.flatMap((c) => (c === 'numnota' ? ['numnota', 'numord'] : [c]))
              : salvo?.visiveis;
        // v7: disponibilidade no histórico do produto, logo depois do fornecedor
        const visiveisFinais = t === 'produto' && Array.isArray(visiveisSalvas) && versao < 7 && !visiveisSalvas.includes('disponibilidade')
          ? visiveisSalvas.flatMap((c) => (c === 'Fornecedor' ? ['Fornecedor', 'disponibilidade'] : [c]))
          : visiveisSalvas;
        return [t, { visiveis: normalizarVisiveis(visiveisFinais, t), rotulos: normalizarRotulos(rotulosIniciais, t) }];
      }),
    ),
    // Painel de detalhamento (cartões) de cada visão
    indicadores: {
      nota: normalizarIndicadores(bruto.indicadores?.nota, 'nota'),
      produto: normalizarIndicadores(
        // v7: cartão de disponibilidade no início, para quem já tinha escolhido os cartões
        Array.isArray(bruto.indicadores?.produto) && versao < 7
          && !bruto.indicadores.produto.some((i) => i?.chave === 'disponibilidade')
          ? [{ chave: 'disponibilidade' }, ...bruto.indicadores.produto]
          : bruto.indicadores?.produto,
        'produto',
      ),
    },
    // Largura das colunas arrastada pelo usuário em cada tabela
    larguras: normalizarLarguras(bruto.larguras),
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
