import React, { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  formatarValor, ordenar, alinhar, proximaOrdem, corDoTipo, dicaIcms, custoDaLista, DICA_CUSTO_DA_LISTA,
} from '../utils/colunas';
import { BadgeDisponibilidade, CabecalhoOrdenavel, ConteudoLimitado, EtiquetaDiferenca, Variacao } from './ui';
import { estiloLarguras, useLarguras } from '../utils/larguras';
import { PROPS_ROLAGEM } from '../utils/recolher';

const NUMERICOS = ['moeda', 'num', 'inteiro', 'pct_diff', 'pct_custo', 'icms'];

export default function TabelaEntradas({ entradas, colunas, onAbrirNota, limiteAumento = 0, cores = {} }) {
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const { larguras, definir } = useLarguras('produto');
  const linhas = useMemo(() => ordenar(entradas, ordem.chave, ordem.direcao), [entradas, ordem]);

  return (
    <div {...PROPS_ROLAGEM} className="flex-1 min-h-0 overflow-auto custom-scrollbar">
      <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%', ...estiloLarguras(larguras) }}>
        <thead className="sticky top-0 z-10 bg-zinc-900">
          <tr>
            {colunas.map((col) => (
              <CabecalhoOrdenavel
                key={col.chave}
                coluna={col}
                ordem={ordem}
                onOrdenar={(chave) => setOrdem((o) => proximaOrdem(o, chave))}
                larguraSalva={larguras[col.chave]}
                onLargura={(px) => definir(col.chave, px)}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((e, idx) => {
            return (
              <tr
                key={`${e.numord}-${idx}`}
                onDoubleClick={() => onAbrirNota(e.numord)}
                title="Duplo clique: conferir esta nota"
                className={`cursor-pointer select-none border-b border-zinc-800/60 hover:bg-blue-500/[0.07] transition-colors ${
                  idx % 2 === 1 ? 'bg-zinc-900/30' : ''
                }`}
              >
                {colunas.map((col) => {
                  let conteudo;
                  if (col.tipo === 'pct_custo') conteudo = <Variacao valor={e[col.chave]} limite={limiteAumento} subirEhRuim />;
                  else if (col.tipo === 'status') conteudo = <BadgeDisponibilidade valor={e[col.chave]} cores={cores} />;
                  else if (col.tipo === 'pct_diff') conteudo = <EtiquetaDiferenca valor={e[col.chave]} />;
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
                  else if (col.chave === 'RS_CUSTO_NOTA' && custoDaLista(e))
                    conteudo = <span className="text-amber-300/90" title={DICA_CUSTO_DA_LISTA}>{formatarValor(e[col.chave], col.tipo)}*</span>;
                  else conteudo = formatarValor(e[col.chave], col.tipo, e);
                  return (
                    <td
                      key={col.chave}
                      className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
                        NUMERICOS.includes(col.tipo) ? 'tabular-nums' : ''
                      } ${corDoTipo[col.tipo] || ''}`}
                      title={col.chave === 'Fornecedor' ? e.Fornecedor : col.tipo === 'icms' ? dicaIcms(e) : undefined}
                    >
                      <ConteudoLimitado chave={col.chave} larguras={larguras}>{conteudo}</ConteudoLimitado>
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
