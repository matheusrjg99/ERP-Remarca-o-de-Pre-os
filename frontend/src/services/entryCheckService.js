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

  /** Itens, totais e status de conferência de uma nota (por numord) */
  conferirNota: async (numord, base = 'real') => {
    const response = await api.get(`/conferencia-entradas/notas/${numord}`, { params: { base } });
    return response.data;
  },

  /** Notas que chegaram nos últimos `dias`, com status de conferência */
  notasRecentes: async (dias = 7, base = 'real') => {
    const response = await api.get('/conferencia-entradas/notas-recentes', { params: { dias, base } });
    return response.data;
  },

  /** Marca a nota como conferida */
  marcarConferida: async (numord, base = 'real', observacao = '') => {
    const response = await api.post(
      `/conferencia-entradas/notas/${numord}/conferencia`,
      { observacao: observacao || null },
      { params: { base } },
    );
    return response.data;
  },

  /** Desfaz a marcação de conferida */
  desmarcarConferida: async (numord, base = 'real') => {
    await api.delete(`/conferencia-entradas/notas/${numord}/conferencia`, { params: { base } });
  },

  /** Marca (ou desmarca) itens da nota como conferidos; devolve o mapa atualizado da nota */
  conferirItens: async (numord, base = 'real', codigos = [], conferido = true) => {
    const response = await api.post(
      `/conferencia-entradas/notas/${numord}/itens-conferidos`,
      { codigos, conferido },
      { params: { base } },
    );
    return response.data;
  },

  /** Produto por código ou descrição: { action: 'found', historico } | { action: 'select_product', produtos } */
  buscarProduto: async (termo, base = 'real', limite = 30, meses = 12) => {
    const response = await api.get('/conferencia-entradas/produtos', { params: { termo, base, limite, meses } });
    return response.data;
  },

  /** Histórico de entradas de um produto e comparação de fornecedores */
  historicoProduto: async (codpro, base = 'real', limite = 30, meses = 12) => {
    const response = await api.get(
      `/conferencia-entradas/produtos/${encodeURIComponent(codpro)}/entradas`,
      { params: { base, limite, meses } },
    );
    return response.data;
  },

  /** Preferências do módulo para o usuário logado */
  obterPreferencias: async () => {
    const response = await api.get('/conferencia-entradas/preferencias');
    return response.data;
  },

  /** Salva preferências do módulo (só os campos enviados) */
  salvarPreferencias: async (preferencias) => {
    const response = await api.put('/conferencia-entradas/preferencias', preferencias);
    return response.data;
  },
};
