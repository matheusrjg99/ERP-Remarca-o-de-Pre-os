import api from '@/api/axios';

/**
 * Serviço de Conferência de Entradas
 * Endpoints: /conferencia-entradas/*
 * base: 'real' (bddemo) | 'fiscal' (Bdenter)
 */
export const entryCheckService = {
  /** Nota pelo número: { action: 'found', conferencia } | { action: 'select_note', notas } */
  buscarNota: async (numero, base = 'real') => {
    const response = await api.get('/conferencia-entradas/notas', { params: { numero, base } });
    return response.data;
  },

  /** Itens e totais de uma nota (por numord) */
  conferirNota: async (numord, base = 'real') => {
    const response = await api.get(`/conferencia-entradas/notas/${numord}`, { params: { base } });
    return response.data;
  },

  /** Produto por código ou descrição: { action: 'found', historico } | { action: 'select_product', produtos } */
  buscarProduto: async (termo, base = 'real', limite = 30) => {
    const response = await api.get('/conferencia-entradas/produtos', { params: { termo, base, limite } });
    return response.data;
  },

  /** Histórico de entradas de um produto */
  historicoProduto: async (codpro, base = 'real', limite = 30) => {
    const response = await api.get(
      `/conferencia-entradas/produtos/${encodeURIComponent(codpro)}/entradas`,
      { params: { base, limite } },
    );
    return response.data;
  },
};
