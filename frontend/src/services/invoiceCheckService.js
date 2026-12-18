import api from '@/api/axios';

/**
 * Serviço de Conferência de NF
 * Endpoints: /conferencia-nf/*
 * base: 'real' (bddemo) | 'fiscal' (Bdenter)
 */
export const invoiceCheckService = {
  /**
   * Busca nota pelo número.
   * Retorna { action: 'found', conferencia } ou { action: 'select_note', notas }
   */
  buscarPorNumero: async (numero, base = 'real') => {
    const response = await api.get('/conferencia-nf/notas', { params: { numero, base } });
    return response.data;
  },

  /** Itens e totais de uma nota (por numord) */
  conferirNota: async (numord, base = 'real') => {
    const response = await api.get(`/conferencia-nf/notas/${numord}`, { params: { base } });
    return response.data;
  },
};
