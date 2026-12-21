import React, { useEffect, useMemo, useState } from 'react';
import { List, Table2, Trophy, X } from 'lucide-react';
import { corDoTipo, formatarMoeda, formatarPercentual, formatarValor } from '../utils/colunas';
import { AlcaLargura, BotaoPersonalizar, ConteudoLimitado } from './ui';
import { estiloCabecalho, estiloLarguras, useLarguras } from '../utils/larguras';

const MESES = [6, 12, 24];

// O melhor fornecedor é o de menor último valor no critério escolhido
const CRITERIOS = {
  custo: { rotulo: 'Custo na nota', ultimo: 'ultimo_custo', menor: 'menor_custo', medio: 'media_custo', nome: 'custo' },
  lista: { rotulo: 'Preço de lista', ultimo: 'ultimo_lista', menor: 'menor_lista', medio: 'media_lista', nome: 'preço de lista' },
};

const valido = (v) => v !== null && v !== undefined && Number(v) > 0;

function Segmentado({ opcoes, valor, onMudar, rotulo }) {
  return (
    <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          onClick={() => onMudar(o.id)}
          aria-pressed={valor === o.id}
          className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap border transition-colors ${
            valor === o.id ? 'bg-zinc-800 text-zinc-100 border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
          }`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/** Uma linha por fornecedor: quanto mais longa a barra, mais acima do melhor */
function Linha({ f, c, posicao, melhor, maiorDiferenca }) {
  const valor = valido(f[c.ultimo]) ? Number(f[c.ultimo]) : null;
  const eMelhor = valor !== null && valor === melhor;
  const acima = valor !== null && melhor ? (valor / melhor - 1) * 100 : null;
  const barra = acima > 0 && maiorDiferenca > 0 ? Math.max(4, (acima / maiorDiferenca) * 100) : 0;

  return (
    <li className={`grid grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(80px,140px)_auto] items-center gap-x-4 px-5 py-3 ${
      eMelhor ? 'bg-emerald-500/[0.05]' : ''
    }`}
    >
      <span className={`text-xs tabular-nums text-center ${eMelhor ? 'text-emerald-400' : 'text-zinc-600'}`}>
        {eMelhor ? <Trophy size={14} className="mx-auto" aria-label="Melhor" /> : valor !== null ? `${posicao}º` : '—'}
      </span>

      <div className="min-w-0">
        <p className={`text-sm truncate ${eMelhor ? 'text-zinc-50 font-medium' : 'text-zinc-200'}`} title={f.fornecedor}>
          {f.fornecedor}
        </p>
        <p className="text-xs text-zinc-500 truncate">
          {f.compras} {f.compras === 1 ? 'compra' : 'compras'}
          {f.ultima_compra && <> · última em {formatarValor(f.ultima_compra, 'data')}</>}
          {valido(f[c.menor]) && <> · menor {formatarMoeda(f[c.menor])}</>}
          {valido(f[c.medio]) && <> · médio {formatarMoeda(f[c.medio])}</>}
        </p>
      </div>

      <div className={`hidden sm:block h-1 rounded-full overflow-hidden ${valor !== null ? 'bg-zinc-800/80' : ''}`} aria-hidden="true">
        {barra > 0 && <div className="h-full rounded-full bg-rose-400/60" style={{ width: `${barra}%` }} />}
      </div>

      <div className="text-right min-w-[92px]">
        {valor !== null ? (
          <>
            <p className={`text-sm font-semibold tabular-nums ${eMelhor ? 'text-emerald-400' : 'text-zinc-100'}`}>
              {formatarMoeda(valor)}
            </p>
            <p className={`text-xs tabular-nums ${eMelhor ? 'text-emerald-500/80' : 'text-rose-300/80'}`}>
              {eMelhor ? 'melhor' : acima > 0.005 ? `+${formatarPercentual(acima)}` : 'empate'}
            </p>
          </>
        ) : (
          <p className="text-xs text-zinc-600">sem {c.nome}</p>
        )}
      </div>
    </li>
  );
}

/** Tabela completa, com as colunas do Personalizar */
function TabelaCompleta({ linhas, colunas, chave, melhor }) {
  const { larguras, definir } = useLarguras('fornecedores');
  return (
    <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%', ...estiloLarguras(larguras) }}>
      <thead className="sticky top-0 bg-zinc-900 z-10">
        <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          {colunas.map((col, i) => (
            <th
              key={col.chave}
              style={estiloCabecalho(col.chave, larguras[col.chave])}
              className={`relative ${i === 0 ? 'pl-5 pr-3' : 'px-3'} py-2.5 border-b border-zinc-800 whitespace-nowrap ${
                col.alinhamento === 'right' ? 'text-right' : 'text-left'
              } ${col.chave === chave ? 'text-zinc-200' : ''}`}
            >
              <ConteudoLimitado chave={col.chave} larguras={larguras}>{col.rotulo}</ConteudoLimitado>
              <AlcaLargura
                chave={col.chave}
                rotulo={col.rotulo}
                larguraSalva={larguras[col.chave]}
                onLargura={(px) => definir(col.chave, px)}
              />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((f) => {
          const eMelhor = valido(f[chave]) && Number(f[chave]) === melhor;
          return (
            <tr key={f.fornecedor} className="border-b border-zinc-800/60">
              {colunas.map((col, i) => (
                <td
                  key={col.chave}
                  className={`${i === 0 ? 'pl-5 pr-3' : 'px-3'} py-2 ${col.alinhamento === 'right' ? 'text-right tabular-nums' : ''} ${
                    'whitespace-nowrap'
                  } ${col.chave === chave && eMelhor ? 'text-emerald-400 font-medium' : corDoTipo[col.tipo] || ''}`}
                  title={col.chave === 'fornecedor' ? f.fornecedor : undefined}
                >
                  <ConteudoLimitado chave={col.chave} larguras={larguras}>
                    {formatarValor(f[col.chave], col.tipo)}
                  </ConteudoLimitado>
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function ModalFornecedores({
  produto, fornecedores, meses, colunas, onMudarMeses, onPersonalizar, ignorarEsc, onClose,
}) {
  const [criterio, setCriterio] = useState('custo');
  const [visao, setVisao] = useState('lista');
  const c = CRITERIOS[criterio];

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !ignorarEsc && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [ignorarEsc, onClose]);

  // Ordem pelo último valor do critério; quem não tem valor vai para o fim
  const { linhas, melhor, maiorDiferenca, segundo } = useMemo(() => {
    const v = (f) => (valido(f[c.ultimo]) ? Number(f[c.ultimo]) : Infinity);
    const ordenadas = [...fornecedores].sort((a, b) => v(a) - v(b));
    const valores = ordenadas.map(v).filter(Number.isFinite);
    const m = valores.length ? valores[0] : null;
    return {
      linhas: ordenadas,
      melhor: m,
      segundo: valores.find((x) => x > m) ?? null,
      maiorDiferenca: valores.length ? (valores[valores.length - 1] / m - 1) * 100 : 0,
    };
  }, [fornecedores, c]);

  const lider = linhas[0];
  const resumo =
    melhor === null
      ? `Nenhum fornecedor com ${c.nome} no período.`
      : linhas.length === 1 || segundo === null
        ? `${lider.fornecedor} é o único com ${c.nome} no período.`
        : `${lider.fornecedor} tem o menor ${c.nome}, ${formatarPercentual((1 - melhor / segundo) * 100)} abaixo do segundo.`;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Comparação de fornecedores"
        className={`bg-[#0c0c0e] border border-zinc-800 w-full ${visao === 'lista' ? 'max-w-3xl' : 'max-w-6xl'} rounded-xl shadow-2xl flex flex-col max-h-[calc(88vh/var(--escala,1))] transition-[max-width] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="px-5 pt-4 pb-3 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-medium text-zinc-100">Fornecedores</h2>
            <p className="text-xs text-zinc-500 truncate" title={produto.descricao}>
              <span className="font-mono text-zinc-400">{produto.codpro}</span>
              {produto.descricao && <> · {produto.descricao}</>}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-100 rounded-md p-1 -m-1"
            aria-label="Fechar"
            title="Fechar (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Controles */}
        <div className="px-5 pb-3 flex flex-wrap items-center gap-2">
          <Segmentado
            rotulo="Comparar por"
            valor={criterio}
            onMudar={setCriterio}
            opcoes={Object.entries(CRITERIOS).map(([id, x]) => ({ id, rotulo: x.rotulo }))}
          />
          <Segmentado
            rotulo="Período"
            valor={meses}
            onMudar={onMudarMeses}
            opcoes={MESES.map((m) => ({ id: m, rotulo: `${m} meses` }))}
          />
        </div>

        <p className="px-5 pb-3 text-xs text-zinc-400">{resumo}</p>

        {/* Conteúdo */}
        <div className="overflow-auto custom-scrollbar border-t border-zinc-800">
          {!linhas.length ? (
            <p className="text-sm text-zinc-500 px-5 py-10 text-center">Nenhuma compra nos últimos {meses} meses.</p>
          ) : visao === 'lista' ? (
            <ul className="divide-y divide-zinc-800/70">
              {linhas.map((f, i) => (
                <Linha key={f.fornecedor} f={f} c={c} posicao={i + 1} melhor={melhor} maiorDiferenca={maiorDiferenca} />
              ))}
            </ul>
          ) : (
            <TabelaCompleta linhas={linhas} colunas={colunas} chave={c.ultimo} melhor={melhor} />
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-2.5 border-t border-zinc-800 flex items-center gap-2 text-[11px] text-zinc-500">
          <span className="flex-1 min-w-0 truncate">Último valor de cada fornecedor · lista por unidade de estoque</span>
          {visao === 'tabela' && <BotaoPersonalizar onClick={onPersonalizar} />}
          <button
            onClick={() => setVisao(visao === 'lista' ? 'tabela' : 'lista')}
            className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs flex items-center gap-1.5 transition-colors"
          >
            {visao === 'lista' ? <><Table2 size={14} /> Tabela completa</> : <><List size={14} /> Resumo</>}
          </button>
        </div>
      </div>
    </div>
  );
}
