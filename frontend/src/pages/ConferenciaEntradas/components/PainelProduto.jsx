import React from 'react';
import { Package } from 'lucide-react';
import { formatarMoeda, formatarPercentual, formatarValor, comVariacaoLista } from '../utils/colunas';
import { BadgeDisponibilidade, Kpi } from './ui';
import TabelaEntradas from './TabelaEntradas';

const LIMITES = [10, 30, 100];

export default function PainelProduto({ historico, cores, limite, onMudarLimite, onAbrirNota }) {
  const { resumo } = historico;
  const entradas = comVariacaoLista(historico.entradas);
  const dif = Number(resumo.dif_mkp) || 0;

  return (
    <div className="space-y-4">
      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4">
          <div className="w-9 h-9 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
            <Package size={18} className="text-violet-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold text-zinc-100 leading-tight truncate" title={resumo.descricao}>
              {resumo.descricao || '—'}
            </h1>
            <p className="text-xs text-zinc-500">
              Cód. <span className="font-mono text-zinc-400">{resumo.codpro}</span>
              {resumo.ultima_remarcacao && <> · última remarcação {formatarValor(resumo.ultima_remarcacao, 'data')}</>}
            </p>
          </div>
          <BadgeDisponibilidade valor={resumo.disponibilidade} cores={cores} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi rotulo="Custo atual" valor={formatarMoeda(resumo.custo_atual)} />
          <Kpi rotulo="Venda atual" valor={formatarMoeda(resumo.venda_atual)} tom="azul" />
          <Kpi rotulo="Venda sugerida" valor={formatarMoeda(resumo.venda_sugerida)} detalhe="custo × markup cadastrado" />
          <Kpi
            rotulo="Markup real × cadastro"
            valor={`${formatarPercentual(resumo.mkp_real)}`}
            detalhe={`cadastro ${formatarPercentual(resumo.mkp)} · dif. ${formatarPercentual(dif)}`}
            tom={dif > 1 ? 'verde' : dif < -1 ? 'vermelho' : 'neutro'}
          />
          <Kpi
            rotulo="Último preço de lista"
            valor={formatarMoeda(resumo.ultimo_preco_lista)}
            detalhe={
              resumo.variacao_lista_pct === null || resumo.variacao_lista_pct === undefined
                ? 'sem entrada anterior'
                : `${resumo.variacao_lista_pct > 0 ? '+' : ''}${formatarPercentual(resumo.variacao_lista_pct)} vs. entrada anterior`
            }
            tom={resumo.variacao_lista_pct > 0 ? 'vermelho' : resumo.variacao_lista_pct < 0 ? 'verde' : 'neutro'}
          />
        </div>
      </section>

      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-200">Histórico de entradas</h2>
          <span className="text-xs text-zinc-500">
            {resumo.quantidade_entradas} {resumo.quantidade_entradas === 1 ? 'entrada' : 'entradas'}, da mais recente para a mais antiga
          </span>
          <div className="ml-auto flex items-center gap-2 text-xs text-zinc-500">
            Mostrar
            <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
              {LIMITES.map((l) => (
                <button
                  key={l}
                  onClick={() => onMudarLimite(l)}
                  className={`px-2.5 py-1 rounded text-xs font-medium tabular-nums ${
                    limite === l ? 'bg-zinc-800 text-zinc-100 border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        <TabelaEntradas entradas={entradas} onAbrirNota={onAbrirNota} />
      </section>
    </div>
  );
}
