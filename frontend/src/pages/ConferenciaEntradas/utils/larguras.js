import { createContext, useContext } from 'react';

// Largura das colunas escolhida pelo usuário (arrastando a borda do cabeçalho).
// Sem largura escolhida, a coluna mostra o conteúdo inteiro (a tabela rola para o lado).
// Guardado nas preferências: { nota: { DESCRICAO: 260 }, produto: {...}, ... }

export const TABELAS_COM_LARGURA = ['nota', 'produto', 'fornecedores', 'recentes'];
export const LARGURA_MINIMA = 40;
export const LARGURA_MAXIMA = 3000;
// Espaço lateral das células (px-3 = 12px de cada lado)
const RECUO_CELULA = 24;

export const LargurasContext = createContext({ larguras: {}, definir: () => {} });

/** Larguras de uma tabela e a função para mudar (px, ou null para voltar ao conteúdo inteiro) */
export function useLarguras(tabela) {
  const { larguras, definir } = useContext(LargurasContext);
  return {
    larguras: larguras?.[tabela] || SEM_LARGURAS,
    definir: (chave, px) => definir(tabela, chave, px),
  };
}

const SEM_LARGURAS = Object.freeze({});

/** Nome da variável CSS da coluna: durante o arraste só ela muda, sem redesenhar as linhas */
export const variavelLargura = (chave) => `--larg-${String(chave).replace(/[^\w-]/g, '_')}`;

/** Variáveis CSS de todas as colunas com largura escolhida, para o style da <table> */
export const estiloLarguras = (larguras) =>
  Object.fromEntries(Object.entries(larguras).map(([chave, px]) => [variavelLargura(chave), `${px}px`]));

/** Limite do conteúdo da célula quando o usuário escolheu a largura da coluna */
export const estiloConteudo = (chave) => ({ maxWidth: `calc(var(${variavelLargura(chave)}) - ${RECUO_CELULA}px)` });

/** Estilo do <th> de uma coluna: largura escolhida (variável CSS) ou a mínima padrão */
export function estiloCabecalho(chave, larguraSalva, larguraPadrao) {
  if (larguraSalva == null) return larguraPadrao ? { minWidth: larguraPadrao } : undefined;
  const v = `var(${variavelLargura(chave)})`;
  return { width: v, minWidth: v, maxWidth: v };
}

export function normalizarLarguras(bruto) {
  return Object.fromEntries(
    TABELAS_COM_LARGURA.map((t) => {
      const valores = bruto?.[t] && typeof bruto[t] === 'object' ? bruto[t] : {};
      const limpos = Object.entries(valores)
        .map(([chave, px]) => [chave, Math.round(Number(px))])
        .filter(([, px]) => Number.isFinite(px) && px >= LARGURA_MINIMA && px <= LARGURA_MAXIMA);
      return [t, Object.fromEntries(limpos)];
    }),
  );
}
