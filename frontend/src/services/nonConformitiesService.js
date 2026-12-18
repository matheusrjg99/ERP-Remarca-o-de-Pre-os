import api from '@/api/axios';

/**
 * Serviço de Não Conformidades
 * Endpoints: /nao-conformidades, /nao-conformidades/{nc_id}/*
 */

export const nonConformitiesService = {
  /**
   * Lista todas as não conformidades
   * GET /nao-conformidades
   */
  getAll: async (filters = {}) => {
    const response = await api.get('/nao-conformidades', { params: filters });
    return response.data;
  },

  /**
   * Busca não conformidades por mês/ano
   * GET /nao-conformidades?mes=X&ano=Y
   */
  getByMonth: async (mes, ano, colaborador_id = null, status = null) => {
    const params = { mes, ano };
    if (colaborador_id) params.colaborador_id = colaborador_id;
    if (status) params.status = status;
    
    const response = await api.get('/nao-conformidades', { params });
    return response.data;
  },

  /**
   * Cria uma nova não conformidade
   * POST /nao-conformidades
   */
  create: async (ncData) => {
    const response = await api.post('/nao-conformidades', ncData);
    return response.data;
  },

  /**
   * Atualiza uma não conformidade
   * PUT /nao-conformidades/{nc_id}
   */
  update: async (ncId, ncData) => {
    const response = await api.put(`/nao-conformidades/${ncId}`, ncData);
    return response.data;
  },

  /** Alias usado pelo ModalEdicao */
  updateById: async (ncId, ncData) => {
    const response = await api.put(`/nao-conformidades/${ncId}`, ncData);
    return response.data;
  },

  /**
   * Supervisores ativos vinculados ao colaborador
   * GET /nao-conformidades/supervisores/{colaborador_id}
   * Retorna [{ responsavel_id, nome_responsavel }]
   */
  getSupervisores: async (colaboradorId) => {
    const response = await api.get(`/nao-conformidades/supervisores/${colaboradorId}`);
    return response.data;
  },

  /**
   * Colaborador vinculado ao usuário logado + supervisores (tela de auto-delação)
   * GET /nao-conformidades/auto-delacao/contexto
   */
  getAutoDelacaoContexto: async () => {
    const response = await api.get('/nao-conformidades/auto-delacao/contexto');
    return response.data;
  },

  /**
   * Registra auto-delação do usuário logado
   * POST /nao-conformidades/auto-delacao
   * Body: { descricao, data_ocorrencia?, responsavel_id? }
   */
  createAutoDelacao: async (data) => {
    const response = await api.post('/nao-conformidades/auto-delacao', data);
    return response.data;
  },

  /**
   * Remove uma não conformidade
   * DELETE /nao-conformidades/{nc_id}
   */
  delete: async (ncId) => {
    const response = await api.delete(`/nao-conformidades/${ncId}`);
    return response.data;
  },

  /**
   * Deferir uma não conformidade
   * POST /nao-conformidades/{nc_id}/deferir
   */
  deferir: async (ncId) => {
    const response = await api.post(`/nao-conformidades/${ncId}/deferir`);
    return response.data;
  },

  /**
   * Indeferir uma não conformidade
   * POST /nao-conformidades/{nc_id}/indeferir
   */
  indeferir: async (ncId) => {
    const response = await api.post(`/nao-conformidades/${ncId}/indeferir`);
    return response.data;
  },

  /**
   * Resolver uma não conformidade
   * POST /nao-conformidades/{nc_id}/resolver
   */
  resolver: async (ncId, resolutionData) => {
    const response = await api.post(`/nao-conformidades/${ncId}/resolver`, resolutionData);
    return response.data;
  },
};
