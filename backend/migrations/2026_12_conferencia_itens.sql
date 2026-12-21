-- ============================================================
-- MIGRATION: Conferência de Entradas — conferência item a item
-- Data: 2026-12
-- Idempotente. Executar no banco da aplicação (Bddemo).
--
-- O sistema tenta criar esta tabela sozinho no primeiro uso. Rode este
-- arquivo à mão só se o usuário do banco não tiver permissão para criar
-- tabelas (a tela avisa: "Conferência por item indisponível").
-- ============================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.conferencias_entradas_itens', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.conferencias_entradas_itens (
        id             INT IDENTITY(1,1) PRIMARY KEY,
        base           VARCHAR(10)  NOT NULL,   -- 'real' (bddemo) ou 'fiscal' (Bdenter)
        numord         INT          NOT NULL,
        codpro         VARCHAR(30)  NOT NULL,
        usuario_login  VARCHAR(50)  NOT NULL,
        usuario_nome   VARCHAR(100) NULL,
        data_hora      DATETIME     NOT NULL CONSTRAINT DF_ConfEntradasItens_DataHora DEFAULT GETDATE(),
        CONSTRAINT UQ_ConfEntradasItens UNIQUE (base, numord, codpro),
        CONSTRAINT CK_ConfEntradasItens_Base CHECK (base IN ('real', 'fiscal'))
    );
    PRINT 'Tabela dbo.conferencias_entradas_itens criada.';
END
GO

PRINT 'MIGRATION conferencia_itens CONCLUÍDA!';
GO
