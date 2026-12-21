// Indicadores do painel de detalhamento (cartões acima da tabela), escolhidos por usuário.
// Cada painel tem um catálogo; o usuário escolhe quais aparecem, a ordem, o nome e as cores:
// uma cor normal e, opcionalmente, uma cor quando o valor fica acima de um limite e outra
// quando fica abaixo de outro.
import {
  DISPONIBILIDADES, LIMITE_DIF_MKP, TAMANHO_MAXIMO_ROTULO, corDaLinha, formatarPercentual, paraNumero,
} from './colunas';

export const COR = {
  neutro: '#f4f4f5',
  azul: '#60a5fa',
  verde: '#34d399',
  vermelho: '#fb7185',
  amarelo: '#fbbf24',
};
export const CORES_SUGERIDAS = ['#f4f4f5', '#60a5fa', '#34d399', '#fb7185', '#fbbf24', '#c084fc', '#f472b6', '#a1a1aa'];

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const soma = (itens, campo) => itens.reduce((s, i) => s + paraNumero(i[campo]), 0);
const contar = (itens, teste) => itens.filter(teste).length;
const sinal = (v) => (v > 0 ? '+' : '');

/**
 * Catálogo por painel. Cada indicador:
 * - valor(ctx): número, texto ou data
 * - tipo: formato (moeda, pct, inteiro, num, data)
 * - detalhe(ctx): linha pequena opcional
 * - filtro: id do filtro da tabela ligado ao clicar (só nota)
 * - cor: { valor(ctx), descricao } quando a regra de cor olha outro número que não o exibido
 */
export const CATALOGO = {
  nota: [
    { chave: 'itens', rotulo: 'Itens', tipo: 'inteiro', valor: (c) => c.resumo.quantidade_itens },
    {
      chave: 'custo_total', rotulo: 'Custo total', tipo: 'moeda', valor: (c) => c.resumo.custo_total,
      detalhe: () => 'custo atual × qtd. da nota',
    },
    {
      chave: 'venda_total', rotulo: 'Venda total', tipo: 'moeda', valor: (c) => c.resumo.venda_total,
      detalhe: (c) => `venda atual × qtd.${c.markupMedio !== null ? ` · markup médio ${formatarPercentual(c.markupMedio)}` : ''}`,
    },
    { chave: 'markup_medio', rotulo: 'Markup médio', tipo: 'pct', valor: (c) => c.markupMedio },
    {
      chave: 'margem_bruta', rotulo: 'Margem bruta', tipo: 'moeda',
      valor: (c) => (num(c.resumo.venda_total) ?? 0) - (num(c.resumo.custo_total) ?? 0),
      detalhe: () => 'venda total − custo total',
    },
    {
      chave: 'acima_markup', rotulo: 'Acima do markup', tipo: 'inteiro', filtro: 'acima',
      valor: (c) => c.resumo.itens_acima_markup, detalhe: () => 'venda acima do cadastrado',
    },
    {
      chave: 'abaixo_markup', rotulo: 'Abaixo do markup', tipo: 'inteiro', filtro: 'abaixo',
      valor: (c) => c.resumo.itens_abaixo_markup, detalhe: () => 'candidatos a remarcação',
    },
    {
      chave: 'no_markup', rotulo: 'No markup', tipo: 'inteiro', filtro: 'ok',
      valor: (c) => contar(c.itens, (i) => Math.abs(Number(i.DIF_MKP) || 0) <= LIMITE_DIF_MKP),
    },
    {
      chave: 'pct_abaixo', rotulo: 'Itens abaixo do markup', tipo: 'pct', filtro: 'abaixo',
      valor: (c) => (c.itens.length ? (num(c.resumo.itens_abaixo_markup) / c.itens.length) * 100 : null),
      detalhe: () => '% dos itens da nota',
    },
    {
      chave: 'custo_subiu', rotulo: 'Custo subiu', tipo: 'inteiro', filtro: 'custo',
      valor: (c) => c.contagem.custo,
      detalhe: (c) => `lista > ${formatarPercentual(c.limiteAumento)} vs. compra anterior`,
    },
    {
      chave: 'dif_mkp_media', rotulo: 'Diferença média de markup', tipo: 'pct',
      valor: (c) => (c.itens.length ? soma(c.itens, 'DIF_MKP') / c.itens.length : null),
      detalhe: () => 'markup real − cadastrado',
    },
    {
      chave: 'maior_aumento', rotulo: 'Maior aumento de lista', tipo: 'pct',
      valor: (c) => {
        const v = c.itens.map((i) => num(i.VAR_LISTA)).filter((x) => x !== null);
        return v.length ? Math.max(...v) : null;
      },
      detalhe: (c) => {
        const item = [...c.itens].filter((i) => num(i.VAR_LISTA) !== null).sort((a, b) => b.VAR_LISTA - a.VAR_LISTA)[0];
        return item ? `${String(item.COD).trim()} · ${item.DESCRICAO || ''}` : 'sem compra anterior';
      },
    },
    { chave: 'quantidade_total', rotulo: 'Quantidade total', tipo: 'num', valor: (c) => soma(c.itens, 'QUAN') },
    // Um indicador por disponibilidade (itens da nota em cada uma)
    ...DISPONIBILIDADES.map((d) => ({
      chave: `disp_${d.chave.replace(/\s+/g, '_')}`,
      rotulo: `Itens ${d.rotulo.toLowerCase()}`,
      tipo: 'inteiro',
      valor: (c) => contar(c.itens, (i) => String(i.disponibilidade || '').trim().toLowerCase() === d.chave),
    })),
  ],
  produto: [
    {
      chave: 'disponibilidade', rotulo: 'Disponibilidade', tipo: 'status', valor: (c) => c.resumo.disponibilidade,
      // Sem cor escolhida no cartão, usa a cor configurada para a disponibilidade
      corPadrao: (c) => corDaLinha(c.resumo, c.cores || {}),
    },
    { chave: 'custo_atual', rotulo: 'Custo atual', tipo: 'moeda', valor: (c) => c.resumo.custo_atual },
    { chave: 'venda_atual', rotulo: 'Venda atual', tipo: 'moeda', valor: (c) => c.resumo.venda_atual },
    {
      chave: 'venda_sugerida', rotulo: 'Venda sugerida', tipo: 'moeda', valor: (c) => c.resumo.venda_sugerida,
      detalhe: () => 'custo × markup cadastrado',
    },
    {
      chave: 'mkp_real', rotulo: 'Markup real × cadastro', tipo: 'pct', valor: (c) => c.resumo.mkp_real,
      detalhe: (c) => `cadastro ${formatarPercentual(c.resumo.mkp)} · dif. ${formatarPercentual(c.resumo.dif_mkp)}`,
      cor: { valor: (c) => c.resumo.dif_mkp, descricao: 'a diferença para o markup cadastrado (%)' },
    },
    { chave: 'mkp', rotulo: 'Markup cadastrado', tipo: 'pct', valor: (c) => c.resumo.mkp },
    { chave: 'dif_mkp', rotulo: 'Diferença de markup', tipo: 'pct', valor: (c) => c.resumo.dif_mkp, detalhe: () => 'real − cadastrado' },
    {
      chave: 'lucro_unitario', rotulo: 'Lucro por unidade', tipo: 'moeda',
      valor: (c) => (num(c.resumo.venda_atual) === null ? null : num(c.resumo.venda_atual) - (num(c.resumo.custo_atual) ?? 0)),
      detalhe: () => 'venda atual − custo atual',
    },
    {
      chave: 'ultimo_preco_lista', rotulo: 'Último preço de lista', tipo: 'moeda', valor: (c) => c.resumo.ultimo_preco_lista,
      detalhe: (c) => {
        const v = num(c.resumo.variacao_lista_pct);
        return v === null ? 'sem entrada anterior' : `${sinal(v)}${formatarPercentual(v)} vs. entrada anterior`;
      },
      cor: { valor: (c) => c.resumo.variacao_lista_pct, descricao: 'a variação vs. a entrada anterior (%)' },
    },
    { chave: 'variacao_lista', rotulo: 'Variação da lista', tipo: 'pct', valor: (c) => c.resumo.variacao_lista_pct, detalhe: () => 'vs. entrada anterior' },
    {
      chave: 'ultimo_custo_nota', rotulo: 'Último custo na nota', tipo: 'moeda', valor: (c) => c.entradas[0]?.RS_CUSTO_NOTA,
      detalhe: (c) => {
        const v = num(c.entradas[0]?.VAR_CUSTO);
        return v === null ? 'sem entrada anterior' : `${sinal(v)}${formatarPercentual(v)} vs. entrada anterior`;
      },
      cor: { valor: (c) => c.entradas[0]?.VAR_CUSTO, descricao: 'a variação vs. a entrada anterior (%)' },
    },
    { chave: 'variacao_custo', rotulo: 'Variação do custo', tipo: 'pct', valor: (c) => c.entradas[0]?.VAR_CUSTO, detalhe: () => 'custo na nota vs. entrada anterior' },
    { chave: 'quantidade_entradas', rotulo: 'Entradas', tipo: 'inteiro', valor: (c) => c.resumo.quantidade_entradas, detalhe: () => 'no histórico exibido' },
    { chave: 'ultima_entrada', rotulo: 'Última entrada', tipo: 'data', valor: (c) => c.resumo.ultima_entrada },
    { chave: 'ultima_remarcacao', rotulo: 'Última remarcação', tipo: 'data', valor: (c) => c.resumo.ultima_remarcacao },
  ],
};

export const PAINEIS = { nota: 'Nota fiscal', produto: 'Produto' };
export const MAPA_INDICADORES = Object.fromEntries(
  Object.entries(CATALOGO).map(([p, lista]) => [p, Object.fromEntries(lista.map((i) => [i.chave, i]))]),
);
export const temRegraDeCor = (def) => !['data', 'status'].includes(def.tipo);

// Padrão: os mesmos cartões e cores de antes da personalização
export const INDICADORES_PADRAO = {
  nota: [
    { chave: 'itens' },
    { chave: 'custo_total' },
    { chave: 'venda_total', cor: COR.azul },
    { chave: 'acima_markup', alto: { limite: 0, cor: COR.verde } },
    { chave: 'abaixo_markup', alto: { limite: 0, cor: COR.vermelho } },
    { chave: 'custo_subiu', alto: { limite: 0, cor: COR.vermelho } },
  ],
  produto: [
    { chave: 'disponibilidade' },
    { chave: 'custo_atual' },
    { chave: 'venda_atual', cor: COR.azul },
    { chave: 'venda_sugerida' },
    { chave: 'mkp_real', alto: { limite: LIMITE_DIF_MKP, cor: COR.verde }, baixo: { limite: -LIMITE_DIF_MKP, cor: COR.vermelho } },
    { chave: 'ultimo_preco_lista', alto: { limite: 5, cor: COR.vermelho }, baixo: { limite: 0, cor: COR.verde } },
  ],
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const cor = (v) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : undefined);
function regra(r) {
  if (!r || typeof r !== 'object') return undefined;
  const limite = Number(r.limite);
  const c = cor(r.cor);
  return Number.isFinite(limite) && c ? { limite, cor: c } : undefined;
}

/** Lista válida de um painel: só indicadores conhecidos, sem repetição; vazio vira o padrão */
export function normalizarIndicadores(bruto, painel) {
  if (!Array.isArray(bruto)) return INDICADORES_PADRAO[painel].map((i) => ({ ...i }));
  const vistos = new Set();
  const lista = [];
  bruto.forEach((i) => {
    const def = MAPA_INDICADORES[painel][i?.chave];
    if (!def || vistos.has(i.chave)) return;
    vistos.add(i.chave);
    const rotulo = typeof i.rotulo === 'string' ? i.rotulo.trim().slice(0, TAMANHO_MAXIMO_ROTULO) : '';
    const item = { chave: i.chave };
    if (rotulo) item.rotulo = rotulo;
    if (cor(i.cor)) item.cor = cor(i.cor);
    if (temRegraDeCor(def)) {
      if (regra(i.alto)) item.alto = regra(i.alto);
      if (regra(i.baixo)) item.baixo = regra(i.baixo);
    }
    lista.push(item);
  });
  return lista;
}

/** Cor do valor: acima do limite alto, abaixo do limite baixo, senão a cor normal */
export function corDoIndicador(def, cfg, ctx) {
  const base = cfg.cor || def.corPadrao?.(ctx) || COR.neutro;
  if (!temRegraDeCor(def)) return base;
  const v = num(def.cor ? def.cor.valor(ctx) : def.valor(ctx));
  if (v === null) return base;
  if (cfg.alto && v > cfg.alto.limite) return cfg.alto.cor;
  if (cfg.baixo && v < cfg.baixo.limite) return cfg.baixo.cor;
  return base;
}
