-- ============================================================
-- MIGRATION: Módulo Conferência de Entradas (origem: Confere_NFE)
-- Data: 2026-12
-- Idempotente. Apenas cria a permissão do módulo.
-- A permissão NÃO é atribuída a nenhum cargo: libere em Gestão de Acesso.
-- Administrador / TI / admin_total já têm acesso.
--
-- Se a versão anterior (conferencia_nf:consultar) já foi aplicada,
-- a permissão é renomeada e os cargos que a tinham continuam com acesso.
-- ============================================================

IF EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'conferencia_nf:consultar')
   AND NOT EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'conferencia_entradas:consultar')
BEGIN
    UPDATE dbo.permissoes
    SET codigo = 'conferencia_entradas:consultar',
        descricao = 'Conferir entradas por nota fiscal ou por produto',
        modulo = 'conferencia_entradas'
    WHERE codigo = 'conferencia_nf:consultar';
    PRINT 'Permissão conferencia_nf:consultar renomeada para conferencia_entradas:consultar.';
END

IF NOT EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'conferencia_entradas:consultar')
BEGIN
    INSERT INTO dbo.permissoes (codigo, descricao, modulo)
    VALUES ('conferencia_entradas:consultar', 'Conferir entradas por nota fiscal ou por produto', 'conferencia_entradas');
    PRINT 'Permissão conferencia_entradas:consultar inserida.';
END
GO
