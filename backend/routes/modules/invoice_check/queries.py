"""
Queries SQL do módulo Conferência de NF.
Portadas do Confere_NFE (app/queries/nota_fiscal.py) sem alteração de regra.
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
        ORDER BY nf.dtcheg DESC;
    """,

    # Itens detalhados de UMA nota (por numord)
    "itens_nota": """
        SELECT
            nf.numnota AS nota,
            CONVERT(varchar, b.Dtultrea, 23) AS REM,
            CONVERT(varchar, b.DtUltComp, 23) AS ENT,
            a.codpro AS COD,
            c.descricaolonga AS DESCRICAO,
            f.nome AS Fornecedor,
            i.nome AS disponibilidade,
            CAST(a.quant AS DECIMAL(18,2)) AS QUAN,
            a.unidade AS UND,
            CAST(a.preco AS DECIMAL(18,2)) AS RS_LISTA,

            CAST(
                ISNULL(icms.VALOR, a.valsubstri / NULLIF(a.quant, 0))
                AS DECIMAL(18,2)
            ) AS ICMS,

            CAST(ISNULL(frete.VALOR, 0) AS DECIMAL(18,2)) AS FRETE,

            a.valoripi AS valoripi,

            CAST(b.precocomp AS DECIMAL(18,4)) AS RS_CUSTO,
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

        WHERE a.numord = ?
        ORDER BY b.precocomp;
    """,
}
