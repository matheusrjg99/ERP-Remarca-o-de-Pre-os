import React, { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  formatarValor, corDaLinha, ordenar, alinhar, proximaOrdem, custoSubiu,
} from '../utils/colunas';
import { BadgeDisponibilidade, CabecalhoOrdenavel, ConteudoLimitado, Variacao } from './ui';
import { estiloLarguras, useLarguras } from '../utils/larguras';
import { PROPS_ROLAGEM } from '../utils/recolher';

const NUMERICOS = ['moeda', 'num', 'inteiro', 'pct', 'pct_diff', 'pct_custo'];

function renderizar(item, col, { cores, limiteAumento, podeAbrir, aoAbrir }) {
  const valor = item[col.chave];
  if (col.tipo === 'pct_diff') return <Variacao valor={valor} />;
  if (col.tipo === 'pct_custo') return <Variacao valor={valor} limite={limiteAumento} subirEhRuim />;
  if (col.tipo === 'status') return <BadgeDisponibilidade valor={valor} cores={cores} />;
  if (col.chave === 'COD' && podeAbrir)
    return (
      <button
        onClick={() => aoAbrir(item.COD)}
        className="font-mono text-blue-400/90 hover:text-blue-300 hover:underline underline-offset-2"
        title="Ver histórico de entradas deste produto"
      >
        {valor}
      </button>
    );
  if (col.chave === 'DESCRICAO' && custoSubiu(item, limiteAumento))
    return (
      <span className="flex items-center gap-1.5 min-w-0">
        <TrendingUp
          size={13}
          className="text-rose-400 flex-shrink-0"
          aria-label="Preço de lista subiu"
        />
        <span className="truncate">{formatarValor(valor, col.tipo)}</span>
      </span>
    );
  return formatarValor(valor, col.tipo);
}

const LinhaItem = memo(function LinhaItem({
  item, idx, colunas, larguras, cores, limiteAumento, cor, marcado, comSelecao, podeAbrir, aoAlternar, aoAbrir,
}) {
  const ctx = { cores, limiteAumento, podeAbrir, aoAbrir };
  return (
    <tr
      onDoubleClick={podeAbrir ? (ev) => {
        // Duplo clique na linha abre o histórico do produto (exceto na caixa de seleção)
        if (ev.target.closest('input, button')) return;
        aoAbrir(item.COD);
      } : undefined}
      title={podeAbrir ? 'Duplo clique: ver entradas deste produto' : undefined}
      style={cor ? { backgroundColor: `${cor}14`, boxShadow: `inset 3px 0 0 ${cor}` } : undefined}
      className={`border-b border-zinc-800/60 hover:bg-blue-500/[0.07] transition-colors ${podeAbrir ? 'cursor-pointer select-none' : ''} ${
        marcado ? '!bg-blue-500/10' : !cor && idx % 2 === 1 ? 'bg-zinc-900/30' : ''
      }`}
    >
      {comSelecao && (
        <td className="pl-4 pr-1 py-2">
          <input
            type="checkbox"
            checked={marcado}
            onChange={() => aoAlternar(item.COD)}
            className="accent-blue-600 w-3.5 h-3.5 cursor-pointer align-middle"
            aria-label={`Selecionar ${item.COD}`}
          />
        </td>
      )}
      {colunas.map((col) => (
        <td
          key={col.chave}
          className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
            NUMERICOS.includes(col.tipo) ? 'tabular-nums' : ''
          } ${col.chave === 'DESCRICAO' ? 'text-zinc-100' : ''}`}
          title={col.chave === 'DESCRICAO' ? item.DESCRICAO : undefined}
        >
          <ConteudoLimitado chave={col.chave} larguras={larguras}>{renderizar(item, col, ctx)}</ConteudoLimitado>
        </td>
      ))}
    </tr>
  );
});

export default function TabelaItens({
  itens, colunas, cores, limiteAumento, onAbrirProduto, selecionados, onAlternar, onAlternarTodos,
}) {
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const { larguras, definir } = useLarguras('nota');
  const linhas = useMemo(() => ordenar(itens, ordem.chave, ordem.direcao), [itens, ordem]);
  const comSelecao = !!onAlternar;
  // As funções do painel mudam a cada desenho; as linhas recebem versões fixas
  // que chamam sempre a mais recente. Assim cada linha só redesenha se os dados dela mudarem.
  const ultimas = useRef({});
  useLayoutEffect(() => {
    ultimas.current = { onAlternar, onAbrirProduto };
  });
  const aoAlternar = useCallback((cod) => ultimas.current.onAlternar?.(cod), []);
  const aoAbrir = useCallback((cod) => ultimas.current.onAbrirProduto?.(cod), []);
  const todosMarcados = comSelecao && itens.length > 0 && itens.every((i) => selecionados.has(i.COD));
  const algunsMarcados = comSelecao && !todosMarcados && itens.some((i) => selecionados.has(i.COD));

  if (!itens.length) {
    return <p className="text-center text-sm text-zinc-500 py-16">Nenhum item corresponde ao filtro.</p>;
  }

  return (
    <div {...PROPS_ROLAGEM} className="flex-1 min-h-0 overflow-auto custom-scrollbar">
      <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%', ...estiloLarguras(larguras) }}>
        <thead className="sticky top-0 z-10 bg-zinc-900">
          <tr>
            {comSelecao && (
              <th className="pl-4 pr-1 py-2.5 border-b border-zinc-800 w-8">
                <input
                  type="checkbox"
                  checked={todosMarcados}
                  ref={(el) => el && (el.indeterminate = algunsMarcados)}
                  onChange={() => onAlternarTodos(itens.map((i) => i.COD), !todosMarcados)}
                  className="accent-blue-600 w-3.5 h-3.5 cursor-pointer align-middle"
                  title={todosMarcados ? 'Desmarcar itens exibidos' : 'Selecionar itens exibidos'}
                />
              </th>
            )}
            {colunas.map((col) => (
              <CabecalhoOrdenavel
                key={col.chave}
                coluna={col}
                largura={col.largura}
                larguraSalva={larguras[col.chave]}
                onLargura={(px) => definir(col.chave, px)}
                ordem={ordem}
                onOrdenar={(chave) => setOrdem((o) => proximaOrdem(o, chave))}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((item, idx) => (
            <LinhaItem
              key={`${item.COD}-${idx}`}
              item={item}
              idx={idx}
              colunas={colunas}
              larguras={larguras}
              cores={cores}
              limiteAumento={limiteAumento}
              cor={corDaLinha(item, cores)}
              marcado={comSelecao && selecionados.has(item.COD)}
              comSelecao={comSelecao}
              podeAbrir={!!onAbrirProduto}
              aoAlternar={aoAlternar}
              aoAbrir={aoAbrir}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
