import React, { useMemo, useState } from 'react';
import { MAPA_COLUNAS, formatarValor, corDaLinha, ordenar, alinhar, proximaOrdem } from '../utils/colunas';
import { BadgeDisponibilidade, CabecalhoOrdenavel, Variacao } from './ui';

export default function TabelaItens({ itens, colunasVisiveis, cores, onAbrirProduto }) {
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const colunas = colunasVisiveis.map((c) => MAPA_COLUNAS[c]).filter(Boolean);
  const linhas = useMemo(() => ordenar(itens, ordem.chave, ordem.direcao), [itens, ordem]);

  if (!itens.length) {
    return <p className="text-center text-sm text-zinc-500 py-16">Nenhum item corresponde ao filtro.</p>;
  }

  return (
    <div className="overflow-auto max-h-[calc(100vh-420px)] min-h-[240px] custom-scrollbar">
      <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%' }}>
        <thead className="sticky top-0 z-10 bg-zinc-900">
          <tr>
            {colunas.map((col) => (
              <CabecalhoOrdenavel
                key={col.chave}
                coluna={col}
                largura={col.largura}
                ordem={ordem}
                onOrdenar={(chave) => setOrdem((o) => proximaOrdem(o, chave))}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((item, idx) => {
            const cor = corDaLinha(item, cores);
            return (
              <tr
                key={`${item.COD}-${idx}`}
                style={cor ? { backgroundColor: `${cor}14`, boxShadow: `inset 3px 0 0 ${cor}` } : undefined}
                className={`border-b border-zinc-800/60 hover:bg-blue-500/[0.07] transition-colors ${
                  !cor && idx % 2 === 1 ? 'bg-zinc-900/30' : ''
                }`}
              >
                {colunas.map((col) => {
                  const valor = item[col.chave];
                  let conteudo;
                  if (col.tipo === 'pct_diff') conteudo = <Variacao valor={valor} />;
                  else if (col.tipo === 'status') conteudo = <BadgeDisponibilidade valor={valor} cores={cores} />;
                  else if (col.chave === 'COD' && onAbrirProduto)
                    conteudo = (
                      <button
                        onClick={() => onAbrirProduto(item.COD)}
                        className="font-mono text-blue-400/90 hover:text-blue-300 hover:underline underline-offset-2"
                        title="Ver histórico de entradas deste produto"
                      >
                        {valor}
                      </button>
                    );
                  else conteudo = formatarValor(valor, col.tipo);
                  return (
                    <td
                      key={col.chave}
                      className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
                        ['moeda', 'num', 'pct', 'pct_diff'].includes(col.tipo) ? 'tabular-nums' : ''
                      } ${col.chave === 'DESCRICAO' ? 'max-w-[420px] truncate text-zinc-100' : ''}`}
                      title={col.chave === 'DESCRICAO' ? item.DESCRICAO : undefined}
                    >
                      {conteudo}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
