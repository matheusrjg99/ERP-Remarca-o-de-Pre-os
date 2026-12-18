import React, { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { faixaVariacao, formatarValor, ordenar, alinhar, proximaOrdem } from '../utils/colunas';
import { CabecalhoOrdenavel, Variacao } from './ui';

const NUMERICOS = ['moeda', 'num', 'inteiro', 'pct_diff', 'pct_custo'];

const ESTILO_FAIXA = {
  subiu: { backgroundColor: 'rgba(244, 63, 94, 0.07)', boxShadow: 'inset 3px 0 0 rgb(244, 63, 94)' },
  caiu: { backgroundColor: 'rgba(16, 185, 129, 0.06)', boxShadow: 'inset 3px 0 0 rgb(16, 185, 129)' },
};

export default function TabelaEntradas({ entradas, colunas, onAbrirNota, limiteAumento = 0 }) {
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const linhas = useMemo(() => ordenar(entradas, ordem.chave, ordem.direcao), [entradas, ordem]);

  return (
    <div className="overflow-auto max-h-[calc(100vh-460px)] min-h-[240px] custom-scrollbar">
      <table className="w-full text-[13px] text-zinc-300 border-collapse">
        <thead className="sticky top-0 z-10 bg-zinc-900">
          <tr>
            {colunas.map((col) => (
              <CabecalhoOrdenavel
                key={col.chave}
                coluna={col}
                ordem={ordem}
                onOrdenar={(chave) => setOrdem((o) => proximaOrdem(o, chave))}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((e, idx) => {
            const faixa = faixaVariacao(e.VAR_LISTA, limiteAumento);
            return (
              <tr
                key={`${e.numord}-${idx}`}
                onDoubleClick={() => onAbrirNota(e.numord)}
                title={
                  faixa === 'subiu'
                    ? 'Preço subiu além do limite do alerta · duplo clique: conferir esta nota'
                    : faixa === 'caiu'
                      ? 'Preço caiu além do limite do alerta · duplo clique: conferir esta nota'
                      : 'Duplo clique: conferir esta nota'
                }
                style={faixa ? ESTILO_FAIXA[faixa] : undefined}
                className={`cursor-pointer select-none border-b border-zinc-800/60 hover:bg-blue-500/[0.07] transition-colors ${
                  !faixa && idx % 2 === 1 ? 'bg-zinc-900/30' : ''
                }`}
              >
                {colunas.map((col) => {
                  let conteudo;
                  if (col.tipo === 'pct_custo') conteudo = <Variacao valor={e.VAR_LISTA} limite={limiteAumento} subirEhRuim />;
                  else if (col.chave === 'nota')
                    conteudo = (
                      <button
                        onClick={() => onAbrirNota(e.numord)}
                        className="inline-flex items-center gap-1 font-mono text-blue-400/90 hover:text-blue-300 hover:underline underline-offset-2"
                        title="Conferir esta nota"
                      >
                        {e.nota} <ExternalLink size={11} className="opacity-60" />
                      </button>
                    );
                  else conteudo = formatarValor(e[col.chave], col.tipo);
                  return (
                    <td
                      key={col.chave}
                      className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
                        NUMERICOS.includes(col.tipo) ? 'tabular-nums' : ''
                      } ${col.chave === 'Fornecedor' ? 'max-w-[280px] truncate' : ''}`}
                      title={col.chave === 'Fornecedor' ? e.Fornecedor : undefined}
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
