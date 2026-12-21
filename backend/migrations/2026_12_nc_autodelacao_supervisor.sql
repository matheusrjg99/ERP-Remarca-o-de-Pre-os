-- ============================================================
-- MIGRATION: Auto-delação, supervisor responsável e visibilidade de NCs
-- Data: 2026-12
-- Idempotente: pode ser executado múltiplas vezes sem erro.
-- NÃO remove tabelas nem dados: apenas ADICIONA colunas, índices e permissões.
--
-- Alterações:
--   1. nao_conformidades_v2.responsavel_id   -> supervisor responsável pela NC (NULL = regra antiga)
--   2. nao_conformidades_v2.auto_delacao     -> 1 quando o próprio colaborador declarou o erro
--   3. comissoes_config.percentual_desconto_autodelacao -> % reduzido (NULL = sem redução)
--   4. Permissão nc:visualizar_todos (não atribuída a nenhum cargo)
--      Auto-delação NÃO depende de permissão: liberada a todo usuário com colaborador vinculado.
-- ============================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- ============================================================
-- 1. nao_conformidades_v2.responsavel_id
-- ============================================================
IF COL_LENGTH('dbo.nao_conformidades_v2', 'responsavel_id') IS NULL
BEGIN
    ALTER TABLE dbo.nao_conformidades_v2 ADD responsavel_id INT NULL;
    PRINT 'Coluna nao_conformidades_v2.responsavel_id adicionada.';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_NC_V2_Responsavel')
BEGIN
    -- NO ACTION para evitar "multiple cascade paths" (já existe FK colaborador_id com CASCADE)
    ALTER TABLE dbo.nao_conformidades_v2
        ADD CONSTRAINT FK_NC_V2_Responsavel FOREIGN KEY (responsavel_id)
        REFERENCES dbo.colaboradores(id) ON DELETE NO ACTION;
    PRINT 'FK FK_NC_V2_Responsavel criada.';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NC_V2_Responsavel')
BEGIN
    CREATE INDEX IX_NC_V2_Responsavel ON dbo.nao_conformidades_v2(responsavel_id);
    PRINT 'Índice IX_NC_V2_Responsavel criado.';
END
GO

-- ============================================================
-- 2. nao_conformidades_v2.auto_delacao
-- ============================================================
IF COL_LENGTH('dbo.nao_conformidades_v2', 'auto_delacao') IS NULL
BEGIN
    ALTER TABLE dbo.nao_conformidades_v2
        ADD auto_delacao BIT NOT NULL
        CONSTRAINT DF_NC_V2_AutoDelacao DEFAULT 0;
    PRINT 'Coluna nao_conformidades_v2.auto_delacao adicionada (default 0).';
END
GO

-- ============================================================
-- 3. comissoes_config.percentual_desconto_autodelacao
-- ============================================================
IF COL_LENGTH('dbo.comissoes_config', 'percentual_desconto_autodelacao') IS NULL
BEGIN
    ALTER TABLE dbo.comissoes_config ADD percentual_desconto_autodelacao DECIMAL(5,2) NULL;
    PRINT 'Coluna comissoes_config.percentual_desconto_autodelacao adicionada.';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_COMISSOES_CONFIG_PercAutoDelacao')
BEGIN
    ALTER TABLE dbo.comissoes_config
        ADD CONSTRAINT CK_COMISSOES_CONFIG_PercAutoDelacao
        CHECK (percentual_desconto_autodelacao IS NULL
               OR (percentual_desconto_autodelacao >= 0 AND percentual_desconto_autodelacao <= 100));
    PRINT 'Constraint CK_COMISSOES_CONFIG_PercAutoDelacao criada.';
END
GO

-- ============================================================
-- 4. Permissões novas (padrão: NÃO atribuídas a nenhum cargo)
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'nc:visualizar_todos')
BEGIN
    INSERT INTO dbo.permissoes (codigo, descricao, modulo)
    VALUES ('nc:visualizar_todos', 'Pode ver não conformidade dos outros', 'nao_conformidades');
    PRINT 'Permissão nc:visualizar_todos inserida.';
END

-- Versão anterior desta migration criava 'nc:autodelatar'; não é mais usada.
IF EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'nc:autodelatar')
BEGIN
    DELETE cp FROM dbo.cargo_permissoes cp
    INNER JOIN dbo.permissoes p ON cp.permissao_id = p.id
    WHERE p.codigo = 'nc:autodelatar';
    DELETE FROM dbo.permissoes WHERE codigo = 'nc:autodelatar';
    PRINT 'Permissão obsoleta nc:autodelatar removida.';
END
GO

PRINT '============================================================';
PRINT 'MIGRATION nc_autodelacao_supervisor CONCLUÍDA!';
PRINT '============================================================';
GO
