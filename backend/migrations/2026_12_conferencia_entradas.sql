-- ============================================================
-- MIGRATION: Módulo Conferência de Entradas (origem: Confere_NFE)
-- Data: 2026-12
-- Idempotente: pode ser executado múltiplas vezes sem erro.
-- Executar no banco da aplicação (Bddemo), onde ficam permissoes e API_USUARIOS.
--
-- 1. Permissões (NÃO atribuídas a cargos: libere em Gestão de Acesso)
--      conferencia_entradas:consultar -> consultar notas e produtos
--      conferencia_entradas:conferir  -> marcar/desmarcar nota como conferida
--    Se a versão anterior (conferencia_nf:consultar) já foi aplicada, ela é
--    renomeada e os cargos que a tinham continuam com acesso.
-- 2. Tabela dbo.conferencias_entradas (quem conferiu cada nota, quando e
--    os totais no momento da conferência)
-- ============================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- ============================================================
-- 1. Permissões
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

IF NOT EXISTS (SELECT 1 FROM dbo.permissoes WHERE codigo = 'conferencia_entradas:conferir')
BEGIN
    INSERT INTO dbo.permissoes (codigo, descricao, modulo)
    VALUES ('conferencia_entradas:conferir', 'Marcar e desmarcar notas de entrada como conferidas', 'conferencia_entradas');
    PRINT 'Permissão conferencia_entradas:conferir inserida.';
END
GO

-- ============================================================
-- 2. Tabela de conferências
-- ============================================================
IF OBJECT_ID('dbo.conferencias_entradas', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.conferencias_entradas (
        id                   INT IDENTITY(1,1) PRIMARY KEY,
        base                 VARCHAR(10)   NOT NULL,   -- 'real' (bddemo) ou 'fiscal' (Bdenter)
        numord               INT           NOT NULL,
        numnota              VARCHAR(30)   NULL,
        fornecedor           VARCHAR(150)  NULL,
        usuario_login        VARCHAR(50)   NOT NULL,
        usuario_nome         VARCHAR(100)  NULL,
        data_hora            DATETIME      NOT NULL CONSTRAINT DF_ConfEntradas_DataHora DEFAULT GETDATE(),
        observacao           VARCHAR(500)  NULL,
        itens                INT           NULL,
        itens_abaixo_markup  INT           NULL,
        custo_total          DECIMAL(18,2) NULL,
        venda_total          DECIMAL(18,2) NULL,
        CONSTRAINT UQ_ConfEntradas_Base_Numord UNIQUE (base, numord),
        CONSTRAINT CK_ConfEntradas_Base CHECK (base IN ('real', 'fiscal'))
    );
    PRINT 'Tabela dbo.conferencias_entradas criada.';
END
GO

PRINT 'MIGRATION conferencia_entradas CONCLUÍDA!';
GO
