import React from 'react';
import { MAPA_COLUNAS, LIMITE_DIF_MKP, formatarValor, corDaLinha } from '../utils/colunas';

const alinhar = { left: 'text-left', center: 'text-center', right: 'text-right' };

function CelulaDifMkp({ valor }) {
  const texto = formatarValor(valor, 'pct');
  const v = Number(valor) || 0;
  if (v > LIMITE_DIF_MKP) return <span className="text-emerald-400 font-medium">▲ {texto}</span>;
  if (v < -LIMITE_DIF_MKP) return <span className="text-rose-400 font-medium">▼ {texto}</span>;
  return <span className="text-zinc-400">{texto}</span>;
}

export default function TabelaItens({ itens, colunasVisiveis, cores }) {
  const colunas = colunasVisiveis.map((c) => MAPA_COLUNAS[c]).filter(Boolean);

  return (
    <div className="bg-[#0c0c0e] border border-zinc-800 rounded-lg overflow-hidden shadow-sm">
      <div className="overflow-auto max-h-[calc(100vh-330px)] custom-scrollbar">
        <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%' }}>
          <thead className="sticky top-0 z-10">
            <tr className="bg-zinc-900">
              {colunas.map((col) => (
                <th
                  key={col.chave}
                  style={{ minWidth: col.largura }}
                  className={`px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 border-b border-zinc-800 whitespace-nowrap ${alinhar[col.alinhamento]}`}
                >
                  {col.rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {itens.map((item, idx) => {
              const cor = corDaLinha(item, cores);
              const estilo = cor
                ? { backgroundColor: `${cor}26`, boxShadow: `inset 3px 0 0 ${cor}` }
                : undefined;
              return (
                <tr
                  key={`${item.COD}-${idx}`}
                  style={estilo}
                  className={`border-b border-zinc-800/60 hover:bg-blue-500/10 transition-colors ${
                    cor ? '' : idx % 2 === 0 ? 'bg-transparent' : 'bg-zinc-900/40'
                  }`}
                >
                  {colunas.map((col) => (
                    <td
                      key={col.chave}
                      className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
                        col.tipo === 'moeda' || col.tipo === 'num' || col.tipo.startsWith('pct') ? 'tabular-nums' : ''
                      } ${col.chave === 'COD' ? 'font-mono text-zinc-400' : ''} ${
                        col.chave === 'DESCRICAO' ? 'max-w-[420px] truncate text-zinc-200' : ''
                      }`}
                      title={col.chave === 'DESCRICAO' ? item.DESCRICAO : undefined}
                    >
                      {col.tipo === 'pct_diff' ? (
                        <CelulaDifMkp valor={item[col.chave]} />
                      ) : (
                        formatarValor(item[col.chave], col.tipo)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
