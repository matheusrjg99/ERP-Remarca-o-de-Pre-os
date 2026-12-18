import React, { useMemo } from 'react';
import { Package, Tags, Trophy } from 'lucide-react';
import {
  formatarMoeda, formatarPercentual, formatarValor, comVariacaoLista, COLUNAS_ENTRADAS, comRotulos,
} from '../utils/colunas';
import { exportarCsv, exportarPdf } from '../utils/exportar';
import { BadgeDisponibilidade, Kpi } from './ui';
import TabelaEntradas from './TabelaEntradas';
import MenuExportar from './MenuExportar';

const LIMITES = [10, 30, 100];
const MESES = [6, 12, 24];

function Seletor({ rotulo, opcoes, valor, onMudar, sufixo }) {
  return (
    <div className="flex items-center gap-2 text-xs text-zinc-500">
      {rotulo}
      <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
        {opcoes.map((o) => (
          <button
            key={o}
            onClick={() => onMudar(o)}
            className={`px-2.5 py-1 rounded text-xs font-medium tabular-nums border ${
              valor === o ? 'bg-zinc-800 text-zinc-100 border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
      {sufixo}
    </div>
  );
}

function TabelaFornecedores({ fornecedores, meses }) {
  // Melhor preço = menor último preço de lista entre os fornecedores do período
  const melhor = useMemo(() => {
    const precos = fornecedores.map((f) => f.ultimo_lista).filter((p) => p !== null && p !== undefined);
    return precos.length ? Math.min(...precos) : null;
  }, [fornecedores]);

  if (!fornecedores.length) {
    return <p className="text-sm text-zinc-500 px-4 py-8 text-center">Nenhuma compra nos últimos {meses} meses.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] text-zinc-300 border-collapse">
        <thead className="bg-zinc-900">
          <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <th className="px-4 py-2.5 text-left border-b border-zinc-800">Fornecedor</th>
            <th className="px-3 py-2.5 text-right border-b border-zinc-800">Compras</th>
            <th className="px-3 py-2.5 text-right border-b border-zinc-800">Qtd comprada (estoque)</th>
            <th className="px-3 py-2.5 text-right border-b border-zinc-800">Último preço</th>
            <th className="px-3 py-2.5 text-right border-b border-zinc-800">Menor</th>
            <th className="px-3 py-2.5 text-right border-b border-zinc-800">Médio</th>
            <th className="px-3 py-2.5 text-left border-b border-zinc-800">Última compra</th>
          </tr>
        </thead>
        <tbody>
          {fornecedores.map((f, idx) => {
            const eMelhor = fornecedores.length > 1 && melhor !== null && f.ultimo_lista === melhor;
            const acimaDoMelhor = melhor && f.ultimo_lista ? (f.ultimo_lista / melhor - 1) * 100 : null;
            return (
              <tr key={f.fornecedor} className={`border-b border-zinc-800/60 ${idx % 2 === 1 ? 'bg-zinc-900/30' : ''}`}>
                <td className="px-4 py-2 max-w-[340px] truncate" title={f.fornecedor}>
                  <span className="inline-flex items-center gap-1.5">
                    {eMelhor && <Trophy size={13} className="text-emerald-400 flex-shrink-0" aria-label="Melhor último preço" />}
                    <span className={eMelhor ? 'text-zinc-100' : ''}>{f.fornecedor}</span>
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{f.compras}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatarValor(f.quantidade, 'num')}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <span className={eMelhor ? 'text-emerald-400 font-medium' : 'text-zinc-200'}>{formatarMoeda(f.ultimo_lista)}</span>
                  {!eMelhor && acimaDoMelhor > 0 && (
                    <span className="block text-[10px] text-rose-400/80">+{formatarPercentual(acimaDoMelhor)} vs. melhor</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatarMoeda(f.menor_lista)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatarMoeda(f.media_lista)}</td>
                <td className="px-3 py-2">{formatarValor(f.ultima_compra, 'data')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function PainelProduto({
  historico, cores, limite, limiteAumento, podeRemarcar, rotulos,
  onMudarLimite, onMudarMeses, onAbrirNota, onEnviarRemarcacao, onAviso,
}) {
  const { resumo, fornecedores = [], meses_fornecedores: meses } = historico;
  const entradas = useMemo(() => comVariacaoLista(historico.entradas), [historico.entradas]);
  const dif = Number(resumo.dif_mkp) || 0;
  const nomeArquivo = `historico_produto_${resumo.codpro}`;
  const colunasEntradas = useMemo(() => comRotulos(COLUNAS_ENTRADAS, rotulos), [rotulos]);

  const pdf = () => {
    const ok = exportarPdf({
      titulo: `Histórico de entradas · ${resumo.descricao || resumo.codpro}`,
      subtitulo: `Cód. ${resumo.codpro}${resumo.disponibilidade ? ` · ${resumo.disponibilidade}` : ''}`,
      resumo: [
        { rotulo: 'Custo atual', valor: formatarMoeda(resumo.custo_atual) },
        { rotulo: 'Venda atual', valor: formatarMoeda(resumo.venda_atual) },
        { rotulo: 'Venda sugerida', valor: formatarMoeda(resumo.venda_sugerida) },
        { rotulo: 'Markup real / cadastro', valor: `${formatarPercentual(resumo.mkp_real)} / ${formatarPercentual(resumo.mkp)}` },
        { rotulo: 'Último preço de lista', valor: formatarMoeda(resumo.ultimo_preco_lista) },
      ],
      colunas: colunasEntradas,
      linhas: entradas,
    });
    if (!ok) onAviso('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.');
  };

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
          {podeRemarcar && (
            <button
              onClick={() => onEnviarRemarcacao([String(resumo.codpro).trim()])}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5"
            >
              <Tags size={13} /> Remarcar
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi rotulo="Custo atual" valor={formatarMoeda(resumo.custo_atual)} />
          <Kpi rotulo="Venda atual" valor={formatarMoeda(resumo.venda_atual)} tom="azul" />
          <Kpi rotulo="Venda sugerida" valor={formatarMoeda(resumo.venda_sugerida)} detalhe="custo × markup cadastrado" />
          <Kpi
            rotulo="Markup real × cadastro"
            valor={formatarPercentual(resumo.mkp_real)}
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
            tom={resumo.variacao_lista_pct > limiteAumento ? 'vermelho' : resumo.variacao_lista_pct < 0 ? 'verde' : 'neutro'}
          />
        </div>
      </section>

      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-200">Comparação de fornecedores</h2>
          <span className="text-xs text-zinc-500">preços e quantidades por unidade de estoque (lista ÷ conversão)</span>
          <div className="ml-auto">
            <Seletor rotulo="Últimos" opcoes={MESES} valor={meses} onMudar={onMudarMeses} sufixo="meses" />
          </div>
        </div>
        <TabelaFornecedores fornecedores={fornecedores} meses={meses} />
      </section>

      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-200">Histórico de entradas</h2>
          <span className="text-xs text-zinc-500">
            {resumo.quantidade_entradas} {resumo.quantidade_entradas === 1 ? 'entrada' : 'entradas'}, da mais recente para a mais antiga
          </span>
          <div className="ml-auto flex items-center gap-3">
            <Seletor rotulo="Mostrar" opcoes={LIMITES} valor={limite} onMudar={onMudarLimite} />
            <MenuExportar onCsv={() => exportarCsv(nomeArquivo, colunasEntradas, entradas)} onPdf={pdf} />
          </div>
        </div>
        <TabelaEntradas entradas={entradas} onAbrirNota={onAbrirNota} limiteAumento={limiteAumento} rotulos={rotulos} />
      </section>
    </div>
  );
}
