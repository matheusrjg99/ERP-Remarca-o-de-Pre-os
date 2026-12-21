import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Inbox, RefreshCw, Settings2 } from 'lucide-react';
import { formatarValor, ordenar, alinhar, proximaOrdem, corDoTipo } from '../utils/colunas';
import { CabecalhoOrdenavel, ConteudoLimitado } from './ui';
import { estiloLarguras, useLarguras } from '../utils/larguras';
import { PROPS_ROLAGEM } from '../utils/recolher';

const PERIODOS = [3, 7, 15, 30];

const FILTROS = [
  { id: 'pendentes', rotulo: 'Pendentes', teste: (n) => !n.status_conferencia },
  { id: 'abaixo', rotulo: 'Pendentes com itens abaixo', teste: (n) => !n.status_conferencia && n.itens_abaixo_markup > 0 },
  { id: 'conferidas', rotulo: 'Conferidas', teste: (n) => !!n.status_conferencia },
  { id: 'todas', rotulo: 'Todas', teste: () => true },
];

function CelulaRecente({ nota, coluna, larguras }) {
  const td = conteudoRecente(nota, coluna);
  if (larguras[coluna.chave] == null) return td;
  return React.cloneElement(
    td,
    {},
    <ConteudoLimitado chave={coluna.chave} larguras={larguras}>{td.props.children}</ConteudoLimitado>,
  );
}

function conteudoRecente(n, coluna) {
  switch (coluna.chave) {
    case 'numnota':
      return <td className="px-3 py-2 font-mono text-blue-400/90">{n.numnota}</td>;
    case 'numord':
      // A chave da nota: separa notas diferentes com o mesmo número
      return <td className="px-3 py-2 font-mono text-zinc-500">{n.numord}</td>;
    case 'fornecedor':
      return <td className="px-3 py-2 whitespace-nowrap" title={n.fornecedor}>{n.fornecedor || '—'}</td>;
    case 'itens_abaixo_markup':
      return (
        <td className={`px-3 py-2 text-right tabular-nums ${n.itens_abaixo_markup ? 'text-rose-400 font-medium' : 'text-zinc-600'}`}>
          {n.itens_abaixo_markup}
        </td>
      );
    case 'itens_acima_markup':
      return (
        <td className={`px-3 py-2 text-right tabular-nums ${n.itens_acima_markup ? 'text-emerald-400' : 'text-zinc-600'}`}>
          {n.itens_acima_markup}
        </td>
      );
    case 'conferida':
      return (
        <td className="px-3 py-2 whitespace-nowrap">
          {n.status_conferencia ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 size={13} /> {n.status_conferencia.usuario_nome}
              <span className="text-zinc-500">{formatarValor(String(n.status_conferencia.data_hora).split(' ')[0], 'data')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
              <Circle size={13} /> Pendente
            </span>
          )}
        </td>
      );
    default:
      return (
        <td className={`px-3 py-2 whitespace-nowrap ${alinhar[coluna.alinhamento]} ${coluna.alinhamento === 'right' ? 'tabular-nums' : ''} ${corDoTipo[coluna.tipo] || ''}`}>
          {formatarValor(n[coluna.chave], coluna.tipo)}
        </td>
      );
  }
}

export default function PainelRecentes({ notas, colunas, dias, onMudarDias, onAtualizar, onAbrirNota, onPersonalizar, carregando }) {
  const [filtro, setFiltro] = useState('pendentes');
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const { larguras, definir } = useLarguras('recentes');

  const contagem = useMemo(
    () => Object.fromEntries(FILTROS.map((f) => [f.id, notas.filter(f.teste).length])),
    [notas],
  );
  const linhas = useMemo(() => {
    const teste = FILTROS.find((f) => f.id === filtro).teste;
    const filtradas = notas.filter(teste).map((n) => ({ ...n, conferida: n.status_conferencia?.data_hora || '' }));
    return ordenar(filtradas, ordem.chave, ordem.direcao);
  }, [notas, filtro, ordem]);

  return (
    <section className="flex-1 min-h-[180px] flex flex-col bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
        <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 border ${
                filtro === f.id ? 'bg-zinc-800 text-zinc-100 border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
              }`}
            >
              {f.rotulo}
              <span className="text-[10px] tabular-nums text-zinc-500">{contagem[f.id]}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs text-zinc-500">
          Últimos
          <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
            {PERIODOS.map((d) => (
              <button
                key={d}
                onClick={() => onMudarDias(d)}
                className={`px-2.5 py-1 rounded text-xs font-medium tabular-nums border ${
                  dias === d ? 'bg-zinc-800 text-zinc-100 border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          dias
          <button
            onClick={onAtualizar}
            disabled={carregando}
            className="ml-1 p-1.5 rounded-md border border-zinc-800 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
            title="Atualizar"
          >
            <RefreshCw size={13} className={carregando ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={onPersonalizar}
            className="ml-1 px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs flex items-center gap-1.5 transition-colors"
            title="Colunas e nomes desta tabela"
          >
            <Settings2 size={14} /> Personalizar
          </button>
        </div>
      </div>

      {linhas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Inbox size={28} className="text-zinc-700 mb-2" />
          <p className="text-sm text-zinc-500">
            {filtro === 'pendentes' || filtro === 'abaixo'
              ? `Nenhuma nota pendente nos últimos ${dias} dias.`
              : `Nenhuma nota neste filtro nos últimos ${dias} dias.`}
          </p>
        </div>
      ) : (
        <div {...PROPS_ROLAGEM} className="flex-1 min-h-0 overflow-auto custom-scrollbar">
          <table className="text-[13px] text-zinc-300 border-collapse" style={{ minWidth: '100%', ...estiloLarguras(larguras) }}>
            <thead className="sticky top-0 z-10 bg-zinc-900">
              <tr>
                {colunas.map((c) => (
                  <CabecalhoOrdenavel
                    key={c.chave}
                    coluna={c}
                    ordem={ordem}
                    onOrdenar={(k) => setOrdem((o) => proximaOrdem(o, k))}
                    larguraSalva={larguras[c.chave]}
                    onLargura={(px) => definir(c.chave, px)}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((n, idx) => (
                <tr
                  key={n.numord}
                  onClick={() => onAbrirNota(n.numord)}
                  className={`border-b border-zinc-800/60 hover:bg-blue-500/[0.07] cursor-pointer transition-colors ${
                    idx % 2 === 1 ? 'bg-zinc-900/30' : ''
                  }`}
                >
                  {colunas.map((c) => (
                    <CelulaRecente key={c.chave} nota={n} coluna={c} larguras={larguras} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
