// Definição mestre das colunas (portada do Confere_NFE)
// [chave, rótulo, largura(px), alinhamento, tipo]
export const COLUNAS = [
  { chave: 'COD', rotulo: 'Cód.', largura: 80, alinhamento: 'left', tipo: 'texto' },
  { chave: 'DESCRICAO', rotulo: 'Descrição', largura: 300, alinhamento: 'left', tipo: 'texto' },
  { chave: 'disponibilidade', rotulo: 'Disponibilidade', largura: 160, alinhamento: 'left', tipo: 'status' },
  { chave: 'UND', rotulo: 'Un.', largura: 50, alinhamento: 'center', tipo: 'texto' },
  { chave: 'QUAN', rotulo: 'Qtd', largura: 70, alinhamento: 'right', tipo: 'num' },
  { chave: 'ENT', rotulo: 'Entrada', largura: 95, alinhamento: 'center', tipo: 'data' },
  { chave: 'REM', rotulo: 'Remarc.', largura: 95, alinhamento: 'center', tipo: 'data' },
  { chave: 'RS_LISTA', rotulo: 'Lista', largura: 100, alinhamento: 'right', tipo: 'moeda' },
  // Lista ÷ fator de conversão: preço por unidade de estoque, comparável entre notas
  { chave: 'RS_LISTA_UN', rotulo: 'Lista ÷ conv.', largura: 110, alinhamento: 'right', tipo: 'moeda' },
  // Custo do produto por unidade de estoque (produtocad.precocomp), o mesmo "P. Custo" da Remarcação
  { chave: 'RS_CUSTO', rotulo: 'Custo atual', largura: 105, alinhamento: 'right', tipo: 'moeda' },
  // Custo gravado na nota no momento da entrada (ITNFENTCAD.custven); zerado -> preço de lista por unidade
  { chave: 'RS_CUSTO_NOTA', rotulo: 'Custo na nota', largura: 115, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'RS_LISTA_ANT', rotulo: 'Ant. ÷ conv.', largura: 110, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'VAR_LISTA', rotulo: 'Var. lista', largura: 100, alinhamento: 'right', tipo: 'pct_custo' },
  // Custo na nota sobre o da compra anterior do mesmo produto
  { chave: 'VAR_CUSTO', rotulo: 'Var. custo', largura: 100, alinhamento: 'right', tipo: 'pct_custo' },
  { chave: 'ICMS', rotulo: 'ICMS', largura: 90, alinhamento: 'right', tipo: 'icms' },
  { chave: 'FRETE', rotulo: 'Frete', largura: 90, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'valoripi', rotulo: 'IPI', largura: 85, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'RS_VEN_REAL', rotulo: 'Venda atual', largura: 105, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'MKP', rotulo: 'MKP', largura: 85, alinhamento: 'right', tipo: 'pct' },
  { chave: 'MKP_REAL', rotulo: 'MKP Real', largura: 95, alinhamento: 'right', tipo: 'pct' },
  { chave: 'DIF_MKP', rotulo: 'Dif. MKP', largura: 100, alinhamento: 'right', tipo: 'pct_diff' },
  { chave: 'RS_VENDA_SUG', rotulo: 'Sugerido', largura: 110, alinhamento: 'right', tipo: 'moeda' },
  { chave: 'CONVER', rotulo: 'Conv.', largura: 70, alinhamento: 'right', tipo: 'num' },
];

export const MAPA_COLUNAS = Object.fromEntries(COLUNAS.map((c) => [c.chave, c]));

// Nome personalizado de coluna: até 40 caracteres, por usuário
export const TAMANHO_MAXIMO_ROTULO = 40;

/** Colunas com o nome que o usuário deu (sem nome próprio, fica o padrão) */
export const comRotulos = (colunas, rotulos = {}) =>
  colunas.map((c) => (rotulos[c.chave] ? { ...c, rotulo: rotulos[c.chave] } : c));
export const COLUNAS_PADRAO = COLUNAS.map((c) => c.chave);

// Disponibilidades conhecidas (chave normalizada -> rótulo exibido)
export const DISPONIBILIDADES = [
  { chave: 'fora de linha', rotulo: 'Fora de Linha' },
  { chave: 'de linha', rotulo: 'De Linha' },
  { chave: 'encomenda', rotulo: 'Encomenda' },
  { chave: 'não disponível para venda', rotulo: 'Não Disponível para Venda' },
  { chave: 'fora do mix', rotulo: 'Fora do Mix' },
  { chave: 'ponta de estoque', rotulo: 'Ponta de Estoque' },
];

// Sem cor configurada -> zebra normal
export const CORES_PADRAO = Object.fromEntries(DISPONIBILIDADES.map((d) => [d.chave, '']));

// Diferença de markup acima de ±1 ponto percentual é sinalizada (mesmo valor do backend)
export const LIMITE_DIF_MKP = 1;

// Alerta de aumento de custo: variação do preço de lista sobre a compra anterior (%)
export const LIMITE_AUMENTO_LISTA_PADRAO = 5;


/** Item cujo preço de lista subiu mais que o limite em relação à compra anterior */
export const custoSubiu = (item, limite) =>
  item.VAR_LISTA !== null && item.VAR_LISTA !== undefined && Number(item.VAR_LISTA) > limite;

// Mesmo padrão da Remarcação:
// - valores em reais: 2 casas, sem "R$" nas tabelas (5,50); os cartões de resumo mantêm o "R$"
// - percentuais: 1 casa (45,3%)
// - datas: DD/MM/AA
const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const duasCasas = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const umaCasa = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const paraNumero = (valor) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

export const formatarMoeda = (valor) => moeda.format(paraNumero(valor));
export const formatarPercentual = (valor) => `${umaCasa.format(paraNumero(valor))}%`;
/** Diferença com sinal, como na Remarcação: +2,5% / -1,0% */
export const formatarDiferenca = (valor) => `${paraNumero(valor) > 0 ? '+' : ''}${formatarPercentual(valor)}`;

/**
 * ICMS tem duas origens (a consulta escolhe com ISNULL): a alíquota da pesquisa, em %,
 * ou, sem pesquisa, o ICMS-ST da nota em R$ por unidade (valsubstri ÷ quant).
 * ICMS_TIPO diz qual veio: 'pct' ou 'valor'.
 */
export const icmsEmValor = (linha) => linha?.ICMS_TIPO === 'valor';
export const dicaIcms = (linha) =>
  linha?.ICMS_TIPO === 'valor'
    ? 'ICMS-ST da nota, em reais por unidade (sem alíquota na pesquisa)'
    : linha?.ICMS_TIPO === 'pct' ? 'Alíquota de ICMS da pesquisa' : undefined;

export function formatarValor(valor, tipo, linha) {
  if (valor === null || valor === undefined || valor === '') return '—';
  switch (tipo) {
    case 'icms':
      return icmsEmValor(linha) ? duasCasas.format(paraNumero(valor)) : formatarPercentual(valor);
    case 'moeda':
      return duasCasas.format(paraNumero(valor));
    case 'pct':
    case 'pct_diff':
    case 'pct_custo':
      return formatarPercentual(valor);
    case 'data': {
      const partes = String(valor).split('-');
      return partes.length === 3 ? `${partes[2].slice(0, 2)}/${partes[1]}/${partes[0].slice(-2)}` : String(valor);
    }
    case 'num':
      return duasCasas.format(paraNumero(valor));
    case 'inteiro':
      return paraNumero(valor).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
    default:
      return String(valor);
  }
}

/** Nos cartões de resumo, valores em reais mantêm o "R$" (na tabela, não) */
export const valorDoCartao = (valor, tipo) =>
  tipo === 'moeda' && valor !== null && valor !== undefined && valor !== '' ? formatarMoeda(valor) : formatarValor(valor, tipo);

// Custo da nota que estava zerado e foi trocado pelo preço de lista (por unidade de estoque)
export const DICA_CUSTO_DA_LISTA = 'Custo zerado na nota: usado o preço de lista (÷ conversão)';
export const custoDaLista = (linha) => Number(linha?.CUSTO_NOTA_DA_LISTA) === 1;

/**
 * Cor configurada pelo usuário para a disponibilidade do item (usada na etiqueta da coluna).
 * Retorna a cor (hex) ou '' sem cor.
 */
export function corDaLinha(item, cores) {
  const disp = String(item?.disponibilidade || '').toLowerCase().trim();
  if (!disp) return '';
  // Usa a disponibilidade mais específica contida no texto:
  // evita que "de linha" capture "fora de linha"
  const chave = Object.keys(cores)
    .filter((k) => disp.includes(k))
    .sort((a, b) => b.length - a.length)[0];
  return chave ? cores[chave] || '' : '';
}

// Colunas do histórico de entradas de um produto
export const COLUNAS_ENTRADAS = [
  { chave: 'DATA_NOTA', rotulo: 'Data', alinhamento: 'left', tipo: 'data' },
  { chave: 'nota', rotulo: 'Nota', alinhamento: 'left', tipo: 'texto' },
  { chave: 'Fornecedor', rotulo: 'Fornecedor', alinhamento: 'left', tipo: 'texto' },
  { chave: 'disponibilidade', rotulo: 'Disponibilidade', alinhamento: 'left', tipo: 'status' },
  { chave: 'QUAN', rotulo: 'Qtd', alinhamento: 'right', tipo: 'num' },
  { chave: 'UND', rotulo: 'Un.', alinhamento: 'center', tipo: 'texto' },
  { chave: 'RS_LISTA', rotulo: 'Lista', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'RS_LISTA_UN', rotulo: 'Lista ÷ conv.', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'RS_CUSTO_NOTA', rotulo: 'Custo na nota', alinhamento: 'right', tipo: 'moeda' },
  // Variação do custo na nota sobre a entrada anterior
  { chave: 'VAR_CUSTO', rotulo: 'Var. custo', alinhamento: 'right', tipo: 'pct_custo' },
  { chave: 'ICMS', rotulo: 'ICMS', alinhamento: 'right', tipo: 'icms' },
  { chave: 'FRETE', rotulo: 'Frete', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'valoripi', rotulo: 'IPI', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'CONVER', rotulo: 'Conv.', alinhamento: 'right', tipo: 'num' },
];

// Comparação de fornecedores do produto (preços e quantidades por unidade de estoque)
export const COLUNAS_FORNECEDORES = [
  { chave: 'fornecedor', rotulo: 'Fornecedor', alinhamento: 'left', tipo: 'texto' },
  { chave: 'compras', rotulo: 'Compras', alinhamento: 'right', tipo: 'inteiro' },
  { chave: 'quantidade', rotulo: 'Qtd comprada (estoque)', alinhamento: 'right', tipo: 'num' },
  { chave: 'ultimo_custo', rotulo: 'Último custo', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'menor_custo', rotulo: 'Menor custo', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'media_custo', rotulo: 'Custo médio', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'ultimo_lista', rotulo: 'Última lista', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'menor_lista', rotulo: 'Menor lista', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'media_lista', rotulo: 'Lista média', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'ultima_compra', rotulo: 'Última compra', alinhamento: 'left', tipo: 'data' },
];

// Notas recentes
export const COLUNAS_RECENTES = [
  { chave: 'data', rotulo: 'Chegada', alinhamento: 'left', tipo: 'data' },
  { chave: 'numnota', rotulo: 'Nota', alinhamento: 'left', tipo: 'texto' },
  { chave: 'numord', rotulo: 'Ordem', alinhamento: 'left', tipo: 'texto' },
  { chave: 'fornecedor', rotulo: 'Fornecedor', alinhamento: 'left', tipo: 'texto' },
  { chave: 'valor_total', rotulo: 'Valor', alinhamento: 'right', tipo: 'moeda' },
  { chave: 'itens', rotulo: 'Itens', alinhamento: 'right', tipo: 'inteiro' },
  { chave: 'itens_abaixo_markup', rotulo: 'Abaixo do markup', alinhamento: 'right', tipo: 'inteiro' },
  { chave: 'itens_acima_markup', rotulo: 'Acima do markup', alinhamento: 'right', tipo: 'inteiro' },
  { chave: 'conferida', rotulo: 'Conferência', alinhamento: 'left', tipo: 'texto' },
];

// Todas as tabelas personalizáveis (colunas visíveis, ordem e nomes, por usuário)
export const TABELAS = {
  nota: { titulo: 'Itens da nota', colunas: COLUNAS },
  produto: { titulo: 'Histórico do produto', colunas: COLUNAS_ENTRADAS },
  fornecedores: { titulo: 'Fornecedores', colunas: COLUNAS_FORNECEDORES },
  recentes: { titulo: 'Notas recentes', colunas: COLUNAS_RECENTES },
};

/**
 * Variações de cada entrada sobre a entrada anterior (a lista vem da mais nova para a mais antiga):
 * - VAR_LISTA: preço de lista por unidade de estoque (lista ÷ conversão), para R$ 70 com conversão 10
 *   e R$ 7 com conversão 1 contarem como o mesmo preço
 * - VAR_CUSTO: custo gravado na nota (ITNFENTCAD.custven)
 */
const variacao = (atual, anterior) => {
  const a = Number(atual);
  const b = Number(anterior);
  return Number.isFinite(a) && b ? (a / b - 1) * 100 : null;
};

export function comVariacoes(entradas) {
  return entradas.map((e, i) => {
    const anterior = entradas[i + 1];
    return {
      ...e,
      VAR_LISTA: anterior ? variacao(e.RS_LISTA_UN, anterior.RS_LISTA_UN) : null,
      VAR_CUSTO: anterior && e.RS_CUSTO_NOTA !== null && e.RS_CUSTO_NOTA !== undefined
        ? variacao(e.RS_CUSTO_NOTA, anterior.RS_CUSTO_NOTA)
        : null,
    };
  });
}

/** Ordenação genérica: números como número, datas ISO e texto como texto */
export function ordenar(lista, chave, direcao) {
  if (!chave) return lista;
  const fator = direcao === 'desc' ? -1 : 1;
  return [...lista].sort((a, b) => {
    const va = a[chave];
    const vb = b[chave];
    if (va === null || va === undefined || va === '') return 1;
    if (vb === null || vb === undefined || vb === '') return -1;
    const na = Number(va);
    const nb = Number(vb);
    if (Number.isFinite(na) && Number.isFinite(nb)) return (na - nb) * fator;
    return String(va).localeCompare(String(vb), 'pt-BR') * fator;
  });
}

/** Cor do texto por tipo, como na Remarcação: datas apagadas, números em cinza, descrição clara */
export const corDoTipo = {
  data: 'text-zinc-500',
  moeda: 'text-zinc-400',
  num: 'text-zinc-400',
  inteiro: 'text-zinc-400',
  pct: 'text-zinc-400',
  icms: 'text-zinc-400',
};

export const alinhar = { left: 'text-left', center: 'text-center', right: 'text-right' };

/** Próximo estado de ordenação ao clicar: asc -> desc -> sem ordenação */
export function proximaOrdem(atual, chave) {
  if (atual.chave !== chave) return { chave, direcao: 'asc' };
  if (atual.direcao === 'asc') return { chave, direcao: 'desc' };
  return { chave: null, direcao: 'asc' };
}

// Base da conferência -> ambiente equivalente na Remarcação
export const AMBIENTE_REMARCACAO = { real: 'demo', fiscal: 'producao' };

/** Chave de um item da nota (código do produto sem espaços), usada na conferência item a item */
export const chaveItem = (item) => String(item?.COD ?? '').trim();
