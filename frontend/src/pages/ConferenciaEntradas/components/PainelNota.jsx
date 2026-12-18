import React, { useMemo, useState } from 'react';
import { Search, Settings2, FileText } from 'lucide-react';
import { formatarMoeda, formatarPercentual, formatarValor, LIMITE_DIF_MKP } from '../utils/colunas';
import { Kpi } from './ui';
import TabelaItens from './TabelaItens';

const FILTROS = [
  { id: 'todos', rotulo: 'Todos', teste: () => true },
  { id: 'acima', rotulo: 'Acima do markup', teste: (i) => Number(i.DIF_MKP) > LIMITE_DIF_MKP },
  { id: 'abaixo', rotulo: 'Abaixo do markup', teste: (i) => Number(i.DIF_MKP) < -LIMITE_DIF_MKP },
  { id: 'ok', rotulo: 'No markup', teste: (i) => Math.abs(Number(i.DIF_MKP) || 0) <= LIMITE_DIF_MKP },
];

export default function PainelNota({ conferencia, colunasVisiveis, cores, onPersonalizar, onAbrirProduto }) {
  const { resumo, itens, numord } = conferencia;
  const [filtro, setFiltro] = useState('todos');
  const [texto, setTexto] = useState('');

  const contagem = useMemo(
    () => Object.fromEntries(FILTROS.map((f) => [f.id, itens.filter(f.teste).length])),
    [itens],
  );

  const visiveis = useMemo(() => {
    const teste = FILTROS.find((f) => f.id === filtro).teste;
    const t = texto.trim().toLowerCase();
    return itens.filter(
      (i) =>
        teste(i) &&
        (!t || String(i.COD).toLowerCase().includes(t) || String(i.DESCRICAO || '').toLowerCase().includes(t)),
    );
  }, [itens, filtro, texto]);

  // Markup médio da nota: venda total sobre custo total
  const markupMedio = resumo.custo_total ? (resumo.venda_total / resumo.custo_total - 1) * 100 : null;
  const alternarFiltro = (id) => setFiltro((f) => (f === id ? 'todos' : id));

  return (
    <div className="space-y-4">
      {/* CABEÇALHO + INDICADORES */}
      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4">
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <FileText size={18} className="text-blue-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-zinc-100 leading-tight">Nota nº {resumo.nota || '—'}</h1>
            <p className="text-xs text-zinc-500 truncate">
              {resumo.fornecedor || 'Fornecedor não informado'}
              {resumo.data && <> · chegada {formatarValor(resumo.data, 'data')}</>} · ordem {numord}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi rotulo="Itens" valor={resumo.quantidade_itens} />
          <Kpi rotulo="Custo total" valor={formatarMoeda(resumo.custo_total)} />
          <Kpi rotulo="Venda total" valor={formatarMoeda(resumo.venda_total)} tom="azul" />
          <Kpi
            rotulo="Acima do markup"
            valor={resumo.itens_acima_markup}
            detalhe="venda acima do cadastrado"
            tom={resumo.itens_acima_markup ? 'verde' : 'neutro'}
            onClick={() => alternarFiltro('acima')}
            ativo={filtro === 'acima'}
          />
          <Kpi
            rotulo="Abaixo do markup"
            valor={resumo.itens_abaixo_markup}
            detalhe={markupMedio !== null ? `markup médio da nota ${formatarPercentual(markupMedio)}` : 'precisam de remarcação'}
            tom={resumo.itens_abaixo_markup ? 'vermelho' : 'neutro'}
            onClick={() => alternarFiltro('abaixo')}
            ativo={filtro === 'abaixo'}
          />
        </div>
      </section>

      {/* ITENS */}
      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltro(f.id)}
                className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
                  filtro === f.id ? 'bg-zinc-800 text-zinc-100 border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                }`}
              >
                {f.rotulo}
                <span className="text-[10px] tabular-nums text-zinc-500">{contagem[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Filtrar por código ou descrição"
              className="w-64 bg-zinc-900 border border-zinc-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-blue-500/60"
            />
          </div>
          <button
            onClick={onPersonalizar}
            className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs flex items-center gap-1.5 transition-colors"
          >
            <Settings2 size={14} /> Colunas e cores
          </button>
        </div>
        <TabelaItens itens={visiveis} colunasVisiveis={colunasVisiveis} cores={cores} onAbrirProduto={onAbrirProduto} />
      </section>
    </div>
  );
}
