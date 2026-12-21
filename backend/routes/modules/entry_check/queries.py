"""
Queries SQL do módulo Conferência de Entradas.

Preço de lista: a.preco vem na unidade de compra da nota e a.faconv diz quantas
unidades de estoque ela contém (ex.: caixa com 10 -> faconv 10). Toda comparação
de preço entre notas usa o preço por unidade de estoque (preco / faconv), senão
R$ 70 (faconv 10) e R$ 7 (faconv 1) pareceriam preços diferentes.

A lista de colunas é a do Confere_NFE (consulta de itens da nota). A mesma
base serve às duas consultas: por nota (filtra numord) e por produto (filtra
codpro, histórico de entradas). Assim os cálculos de ICMS, frete, markup e
preço sugerido são idênticos nos dois modos.
"""

# Devoluções não são notas de entrada: série começando com "DV" (DV0, DV1...) entra com o
# preço de venda e fica fora de todas as consultas. Série vazia conta como entrada normal.
_NAO_DEVOLUCAO = "UPPER(LTRIM(ISNULL({t}.serie, ''))) NOT LIKE 'DV%'"

# Preço de lista por unidade de estoque; faconv nulo ou zero conta como 1
_LISTA_UN = "({t}.preco / ISNULL(NULLIF({t}.faconv, 0), 1))"

# Custo na nota (ITNFENTCAD.custven). Algumas notas entram de outro jeito e ficam com custo
# zerado: nesse caso vale o preço de lista (por unidade de estoque, como o custo).
_CUSTO_NOTA = "(CASE WHEN ISNULL({t}.custven, 0) = 0 THEN " + _LISTA_UN + " ELSE {t}.custven END)"

_SELECT_ITENS = """
    SELECT {top}{extra_colunas}
        a.numord AS numord,
        nf.numnota AS nota,
        CONVERT(varchar, nf.dtcheg, 23) AS DATA_NOTA,
        CONVERT(varchar, b.Dtultrea, 23) AS REM,
        CONVERT(varchar, b.DtUltComp, 23) AS ENT,
        a.codpro AS COD,
        c.descricaolonga AS DESCRICAO,
        f.nome AS Fornecedor,
        i.nome AS disponibilidade,
        CAST(a.quant AS DECIMAL(18,2)) AS QUAN,
        a.unidade AS UND,
        CAST(a.preco AS DECIMAL(18,2)) AS RS_LISTA,
        CAST({lista_un} AS DECIMAL(18,4)) AS RS_LISTA_UN,

        CAST(
            ISNULL(icms.VALOR, a.valsubstri / NULLIF(a.quant, 0))
            AS DECIMAL(18,2)
        ) AS ICMS,
        -- Origem do ICMS: 'pct' = alíquota da pesquisa (%); 'valor' = ICMS-ST da nota em R$ por unidade
        CASE WHEN icms.VALOR IS NOT NULL THEN 'pct'
             WHEN a.valsubstri / NULLIF(a.quant, 0) IS NOT NULL THEN 'valor' END AS ICMS_TIPO,

        CAST(ISNULL(frete.VALOR, 0) AS DECIMAL(18,2)) AS FRETE,

        a.valoripi AS valoripi,

        CAST(b.precocomp AS DECIMAL(18,4)) AS RS_CUSTO,
        -- Custo do produto gravado na nota (ITNFENTCAD.custven); zerado -> preço de lista por unidade
        CAST({custo_nota} AS DECIMAL(18,4)) AS RS_CUSTO_NOTA,
        -- 1 quando o custo da nota estava zerado e foi usado o preço de lista
        CASE WHEN ISNULL(a.custven, 0) = 0 THEN 1 ELSE 0 END AS CUSTO_NOTA_DA_LISTA,
        CAST(b.precoven AS DECIMAL(18,4)) AS RS_VEN_REAL,

        CAST(CASE WHEN b.margemluc = 0 THEN 0 ELSE (b.margemluc/(100-b.margemluc))*100 END AS DECIMAL(18,2)) AS MKP,
        CAST(CASE WHEN b.precocomp = 0 THEN 0 ELSE ((b.precoven-b.precocomp)/b.precocomp)*100 END AS DECIMAL(18,2)) AS MKP_REAL,

        CAST(
            (CASE WHEN b.precocomp = 0 THEN 0 ELSE ((b.precoven-b.precocomp)/b.precocomp)*100 END) -
            (CASE WHEN b.margemluc = 0 THEN 0 ELSE (b.margemluc/(100-b.margemluc))*100 END)
            AS DECIMAL(18,2)
        ) AS DIF_MKP,

        CAST(b.precocomp * (1 + (CASE WHEN b.margemluc = 0 THEN 0 ELSE (b.margemluc/(100-b.margemluc))*100 END / 100)) AS DECIMAL(18,4)) AS RS_VENDA_SUG,

        CAST(a.faconv AS DECIMAL(18,2)) AS CONVER

    FROM ITNFENTCAD a
    INNER JOIN produtocad b         ON a.codpro = b.codpro
    INNER JOIN complementoproduto c ON b.codpro = c.codpro
    INNER JOIN NFENTRACAD nf        ON a.numord = nf.numord
    LEFT  JOIN FORNECECAD f         ON nf.codfor = f.oid
    LEFT  JOIN item i               ON b.Disponibilidade = i.OID

    OUTER APPLY (
        SELECT TOP 1 CR.VALOR
        FROM PESQUISA_R PR
        INNER JOIN COMPOSICAO_R CR ON PR.oid = CR.RPESQUISA
        WHERE PR.CODIGOEXTERNO = a.codpro
          AND CR.RTIPOPESQUISA = '3035525'
          AND PR.numord = a.numord
        ORDER BY PR.criadoem DESC
    ) icms

    OUTER APPLY (
        SELECT TOP 1 CR.VALOR
        FROM PESQUISA_R PR
        INNER JOIN COMPOSICAO_R CR ON PR.oid = CR.RPESQUISA
        WHERE PR.CODIGOEXTERNO = a.codpro
          AND CR.RTIPOPESQUISA IN ('2796133', '2796136')
          AND PR.numord = a.numord
        ORDER BY PR.criadoem DESC
    ) frete
    {extra_apply}
""".replace("{lista_un}", _LISTA_UN.format(t="a")).replace("{custo_nota}", _CUSTO_NOTA.format(t="a"))

# Entrada anterior do mesmo produto (antes desta nota), ignorando devoluções
_APPLY_ENTRADA_ANTERIOR = """
    OUTER APPLY (
        SELECT TOP 1 {lista_un_ant} AS preco, {custo_ant} AS custo, CONVERT(varchar, nf2.dtcheg, 23) AS data
        FROM ITNFENTCAD a2
        INNER JOIN NFENTRACAD nf2 ON a2.numord = nf2.numord
        WHERE a2.codpro = a.codpro
          AND a2.numord <> a.numord
          AND nf2.dtcheg <= nf.dtcheg
          AND {nao_dev_ant}
        ORDER BY nf2.dtcheg DESC, a2.numord DESC
    ) ant
""".replace("{lista_un_ant}", _LISTA_UN.format(t="a2")).replace("{custo_ant}", _CUSTO_NOTA.format(t="a2")).replace(
    "{nao_dev_ant}", _NAO_DEVOLUCAO.format(t="a2"))

# Diferença entre markup real e cadastrado (mesma fórmula das colunas MKP_REAL - MKP)
_DIF_MKP = """
    ((CASE WHEN b.precocomp = 0 THEN 0 ELSE ((b.precoven-b.precocomp)/b.precocomp)*100 END) -
     (CASE WHEN b.margemluc = 0 THEN 0 ELSE (b.margemluc/(100-b.margemluc))*100 END))
"""

QUERIES = {
    # Busca por NÚMERO da nota — retorna 0, 1 ou N linhas
    "buscar_notas_por_numero": """
        SELECT
            nf.numord,
            nf.numnota,
            CONVERT(varchar, nf.dtcheg, 103) AS data,
            CAST(nf.valcontab AS DECIMAL(18,2)) AS valor_total,
            f.nome AS fornecedor
        FROM NFENTRACAD nf
        LEFT JOIN FORNECECAD f ON nf.codfor = f.oid
        WHERE nf.numnota = ?
          AND EXISTS (SELECT 1 FROM ITNFENTCAD x WHERE x.numord = nf.numord AND {nao_dev_x})
        ORDER BY nf.dtcheg DESC;
    """.replace("{nao_dev_x}", _NAO_DEVOLUCAO.format(t="x")),

    # Itens de UMA nota (por numord)
    "itens_nota": _SELECT_ITENS.format(
        top="",
        extra_colunas="""
        CAST(ant.preco AS DECIMAL(18,4)) AS RS_LISTA_ANT,
        CAST(ant.custo AS DECIMAL(18,4)) AS RS_CUSTO_NOTA_ANT,
        ant.data AS DATA_LISTA_ANT,""",
        extra_apply=_APPLY_ENTRADA_ANTERIOR,
    ) + """
        WHERE a.numord = ?
          AND {nao_dev}
        ORDER BY b.precocomp;
    """.replace("{nao_dev}", _NAO_DEVOLUCAO.format(t="a")),

    # Produtos por código exato ou descrição (adaptada de sql_repo 'pesquisar_produto')
    "buscar_produtos": """
        SELECT TOP 50
            p.codpro AS codpro,
            cp.descricaolonga AS descricao,
            f.nome AS fornecedor,
            i.nome AS disponibilidade
        FROM PRODUTOCAD p
        INNER JOIN complementoproduto cp ON p.codpro = cp.codpro
        LEFT JOIN FORNECECAD f ON p.codfor = f.oid
        LEFT JOIN item i ON p.Disponibilidade = i.OID
        WHERE p.codpro = ? OR cp.descricaolonga LIKE ?
        ORDER BY CASE WHEN p.codpro = ? THEN 0 ELSE 1 END, cp.descricaolonga;
    """,

    # Histórico de entradas de UM produto, mais recentes primeiro.
    # Ignora devoluções (série começando com DV).
    "entradas_produto": _SELECT_ITENS.format(top="TOP (?)", extra_colunas="", extra_apply="") + """
        WHERE a.codpro = ?
          AND {nao_dev}
        ORDER BY nf.dtcheg DESC, a.numord DESC;
    """.replace("{nao_dev}", _NAO_DEVOLUCAO.format(t="a")),

    # Compras do produto por fornecedor num período: preço de lista e quantidade por unidade de
    # estoque; custo como gravado na nota (ITNFENTCAD.custven); custo zerado não entra nas contas
    "fornecedores_produto": """
        WITH compras AS (
            SELECT
                ISNULL(f.nome, '(sem fornecedor)') AS fornecedor,
                {lista_un} AS preco,
                a.quant * ISNULL(NULLIF(a.faconv, 0), 1) AS quant,
                NULLIF(a.custven, 0) AS custo,
                nf.dtcheg,
                ROW_NUMBER() OVER (
                    PARTITION BY ISNULL(f.nome, '(sem fornecedor)')
                    ORDER BY nf.dtcheg DESC, a.numord DESC
                ) AS ordem
            FROM ITNFENTCAD a
            INNER JOIN NFENTRACAD nf ON a.numord = nf.numord
            LEFT  JOIN FORNECECAD f  ON nf.codfor = f.oid
            WHERE a.codpro = ?
              AND {nao_dev}
              AND nf.dtcheg >= DATEADD(MONTH, -?, CAST(GETDATE() AS date))
        )
        SELECT
            fornecedor,
            COUNT(*) AS compras,
            CAST(SUM(quant) AS DECIMAL(18,2)) AS quantidade,
            CAST(MIN(preco) AS DECIMAL(18,4)) AS menor_lista,
            CAST(AVG(preco) AS DECIMAL(18,4)) AS media_lista,
            CAST(MAX(CASE WHEN ordem = 1 THEN preco END) AS DECIMAL(18,4)) AS ultimo_lista,
            CAST(MIN(custo) AS DECIMAL(18,4)) AS menor_custo,
            CAST(AVG(custo) AS DECIMAL(18,4)) AS media_custo,
            CAST(MAX(CASE WHEN ordem = 1 THEN custo END) AS DECIMAL(18,4)) AS ultimo_custo,
            CONVERT(varchar, MAX(dtcheg), 23) AS ultima_compra
        FROM compras
        GROUP BY fornecedor
        ORDER BY ultimo_lista;
    """.replace("{lista_un}", _LISTA_UN.format(t="a")).replace("{nao_dev}", _NAO_DEVOLUCAO.format(t="a")),

    # Notas que chegaram nos últimos N dias, com contagem de itens fora do markup
    "notas_recentes": f"""
        SELECT TOP 300
            nf.numord,
            nf.numnota,
            CONVERT(varchar, nf.dtcheg, 23) AS data,
            f.nome AS fornecedor,
            CAST(nf.valcontab AS DECIMAL(18,2)) AS valor_total,
            COUNT(*) AS itens,
            SUM(CASE WHEN {_DIF_MKP} < -? THEN 1 ELSE 0 END) AS itens_abaixo_markup,
            SUM(CASE WHEN {_DIF_MKP} > ? THEN 1 ELSE 0 END) AS itens_acima_markup
        FROM NFENTRACAD nf
        INNER JOIN ITNFENTCAD a ON a.numord = nf.numord
        INNER JOIN produtocad b ON a.codpro = b.codpro
        LEFT  JOIN FORNECECAD f ON nf.codfor = f.oid
        WHERE nf.dtcheg >= DATEADD(DAY, -?, CAST(GETDATE() AS date))
          AND {_NAO_DEVOLUCAO.format(t="a")}
        GROUP BY nf.numord, nf.numnota, nf.dtcheg, f.nome, nf.valcontab
        ORDER BY nf.dtcheg DESC, nf.numord DESC;
    """,
}

# ---------- Tabelas do Sophon (banco da aplicação) ----------

QUERIES_APP = {
    "status_conferencias": """
        SELECT numord, usuario_nome, CONVERT(varchar, data_hora, 120) AS data_hora, observacao
        FROM dbo.conferencias_entradas
        WHERE base = ? AND numord IN ({placeholders});
    """,

    "inserir_conferencia": """
        INSERT INTO dbo.conferencias_entradas
            (base, numord, numnota, fornecedor, usuario_login, usuario_nome, data_hora,
             observacao, itens, itens_abaixo_markup, custo_total, venda_total)
        VALUES (?, ?, ?, ?, ?, ?, GETDATE(), ?, ?, ?, ?, ?);
    """,

    "remover_conferencia": """
        DELETE FROM dbo.conferencias_entradas WHERE base = ? AND numord = ?;
    """,

    # ---------- Conferência item a item ----------
    # Criada sozinha no primeiro uso (idempotente); a mesma DDL está na migration 2026_12_conferencia_itens.sql
    "criar_tabela_itens": """
        IF OBJECT_ID('dbo.conferencias_entradas_itens', 'U') IS NULL
        BEGIN
            CREATE TABLE dbo.conferencias_entradas_itens (
                id             INT IDENTITY(1,1) PRIMARY KEY,
                base           VARCHAR(10)  NOT NULL,
                numord         INT          NOT NULL,
                codpro         VARCHAR(30)  NOT NULL,
                usuario_login  VARCHAR(50)  NOT NULL,
                usuario_nome   VARCHAR(100) NULL,
                data_hora      DATETIME     NOT NULL CONSTRAINT DF_ConfEntradasItens_DataHora DEFAULT GETDATE(),
                CONSTRAINT UQ_ConfEntradasItens UNIQUE (base, numord, codpro),
                CONSTRAINT CK_ConfEntradasItens_Base CHECK (base IN ('real', 'fiscal'))
            );
        END
    """,

    "itens_conferidos": """
        SELECT codpro, usuario_nome, CONVERT(varchar, data_hora, 120) AS data_hora
        FROM dbo.conferencias_entradas_itens
        WHERE base = ? AND numord = ?;
    """,

    # {valores} = "(?),(?),..." com os códigos; só insere os que ainda não estão marcados
    "marcar_itens": """
        INSERT INTO dbo.conferencias_entradas_itens (base, numord, codpro, usuario_login, usuario_nome, data_hora)
        SELECT ?, ?, v.codpro, ?, ?, GETDATE()
        FROM (VALUES {valores}) AS v(codpro)
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.conferencias_entradas_itens t
            WHERE t.base = ? AND t.numord = ? AND t.codpro = v.codpro
        );
    """,

    "desmarcar_itens": """
        DELETE FROM dbo.conferencias_entradas_itens
        WHERE base = ? AND numord = ? AND codpro IN ({placeholders});
    """,

    "ler_preferencias": """
        SELECT preferencias_json FROM API_USUARIOS WHERE login = ?;
    """,

    "gravar_preferencias": """
        UPDATE API_USUARIOS SET preferencias_json = ? WHERE login = ?;
    """,
}
