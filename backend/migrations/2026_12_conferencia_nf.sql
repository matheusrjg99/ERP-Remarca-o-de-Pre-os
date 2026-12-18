-- ============================================================
-- MIGRATION: Módulo Conferência de NF (portado do Confere_NFE)
-- Data: 2026-12
-- Idempotente. Apenas cria a permissão do módulo.
-- A permissão NÃO é atribuída a nenhum cargo: libere em Gestão de Acesso.
-- Administrador / TI / admin_total já têm acesso.
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'conferencia_nf:consultar')
BEGIN
    INSERT INTO dbo.permissoes (codigo, descricao, modulo)
    VALUES ('conferencia_nf:consultar', 'Consultar e conferir notas fiscais de entrada', 'conferencia_nf');
    PRINT 'Permissão conferencia_nf:consultar inserida.';
END
GO
