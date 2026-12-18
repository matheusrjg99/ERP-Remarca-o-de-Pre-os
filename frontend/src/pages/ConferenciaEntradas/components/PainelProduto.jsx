import React, { useMemo } from 'react';
import { Package, Settings2, Tags, Trophy } from 'lucide-react';
import {
  formatarMoeda, formatarPercentual, formatarValor, comVariacaoLista, faixaVariacao,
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

function TabelaFornecedores({ fornecedores, meses, colunas }) {
  // Melhor preço = menor último preço de lista entre os fornecedores do período
  const melhor = useMemo(() => {
    const precos = fornecedores.map((f) => f.ultimo_lista).filter((p) => p !== null && p !== undefined);
    return precos.length ? Math.min(...precos) : null;
  }, [fornecedores]);

  if (!fornecedores.length) {
    return <p className="text-sm text-zinc-500 px-4 py-8 text-center">Nenhuma compra nos últimos {meses} meses.</p>;
  }

  const celula = (f, col, eMelhor, acimaDoMelhor) => {
    if (col.chave === 'fornecedor')
      return (
        <span className="inline-flex items-center gap-1.5">
          {eMelhor && <Trophy size={13} className="text-emerald-400 flex-shrink-0" aria-label="Melhor último preço" />}
          <span className={eMelhor ? 'text-zinc-100' : ''}>{f.fornecedor}</span>
        </span>
      );
    if (col.chave === 'ultimo_lista')
      return (
        <>
          <span className={eMelhor ? 'text-emerald-400 font-medium' : 'text-zinc-200'}>{formatarMoeda(f.ultimo_lista)}</span>
          {!eMelhor && acimaDoMelhor > 0 && (
            <span className="block text-[10px] text-rose-400/80">+{formatarPercentual(acimaDoMelhor)} vs. melhor</span>
          )}
        </>
      );
    return formatarValor(f[col.chave], col.tipo);
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] text-zinc-300 border-collapse">
        <thead className="bg-zinc-900">
          <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            {colunas.map((col, i) => (
              <th
                key={col.chave}
                className={`${i === 0 ? 'px-4' : 'px-3'} py-2.5 border-b border-zinc-800 ${col.alinhamento === 'right' ? 'text-right' : 'text-left'}`}
              >
                {col.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fornecedores.map((f, idx) => {
            const eMelhor = fornecedores.length > 1 && melhor !== null && f.ultimo_lista === melhor;
            const acimaDoMelhor = melhor && f.ultimo_lista ? (f.ultimo_lista / melhor - 1) * 100 : null;
            return (
              <tr key={f.fornecedor} className={`border-b border-zinc-800/60 ${idx % 2 === 1 ? 'bg-zinc-900/30' : ''}`}>
                {colunas.map((col, i) => (
                  <td
                    key={col.chave}
                    className={`${i === 0 ? 'px-4' : 'px-3'} py-2 ${col.alinhamento === 'right' ? 'text-right tabular-nums' : ''} ${
                      col.chave === 'fornecedor' ? 'max-w-[340px] truncate' : ''
                    }`}
                    title={col.chave === 'fornecedor' ? f.fornecedor : undefined}
                  >
                    {celula(f, col, eMelhor, acimaDoMelhor)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BotaoPersonalizar({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs flex items-center gap-1.5 transition-colors"
      title="Colunas e nomes desta tabela"
    >
      <Settings2 size={14} /> Personalizar
    </button>
  );
}

export default function PainelProduto({
  historico, cores, limite, limiteAumento, podeRemarcar, colunasEntradas, colunasFornecedores, onPersonalizar,
  onMudarLimite, onMudarMeses, onAbrirNota, onEnviarRemarcacao, onAviso,
}) {
  const { resumo, fornecedores = [], meses_fornecedores: meses } = historico;
  const entradas = useMemo(() => comVariacaoLista(historico.entradas), [historico.entradas]);
  const dif = Number(resumo.dif_mkp) || 0;
  const nomeArquivo = `historico_produto_${resumo.codpro}`;
  // Quantas entradas tiveram variação de preço além do limite do alerta
  const faixas = useMemo(() => {
    const contagem = { subiu: 0, caiu: 0 };
    entradas.forEach((e) => {
      const f = faixaVariacao(e.VAR_LISTA, limiteAumento);
      if (f) contagem[f] += 1;
    });
    return contagem;
  }, [entradas, limiteAumento]);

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
          <div className="ml-auto flex items-center gap-3">
            <Seletor rotulo="Últimos" opcoes={MESES} valor={meses} onMudar={onMudarMeses} sufixo="meses" />
            <BotaoPersonalizar onClick={() => onPersonalizar('fornecedores')} />
          </div>
        </div>
        <TabelaFornecedores fornecedores={fornecedores} meses={meses} colunas={colunasFornecedores} />
      </section>

      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-200">Histórico de entradas</h2>
          <span className="text-xs text-zinc-500">
            {resumo.quantidade_entradas} {resumo.quantidade_entradas === 1 ? 'entrada' : 'entradas'}, da mais recente para a mais antiga
          </span>
          {(faixas.subiu > 0 || faixas.caiu > 0) && (
            <span className="flex items-center gap-3 text-[11px] text-zinc-500" title="Variação do preço de lista sobre a entrada anterior">
              {faixas.subiu > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/70" />
                  {faixas.subiu} com alta acima de {formatarPercentual(limiteAumento)}
                </span>
              )}
              {faixas.caiu > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/70" />
                  {faixas.caiu} com queda acima de {formatarPercentual(limiteAumento)}
                </span>
              )}
            </span>
          )}
          <div className="ml-auto flex items-center gap-3">
            <Seletor rotulo="Mostrar" opcoes={LIMITES} valor={limite} onMudar={onMudarLimite} />
            <MenuExportar onCsv={() => exportarCsv(nomeArquivo, colunasEntradas, entradas)} onPdf={pdf} />
            <BotaoPersonalizar onClick={() => onPersonalizar('produto')} />
          </div>
        </div>
        <TabelaEntradas entradas={entradas} colunas={colunasEntradas} onAbrirNota={onAbrirNota} limiteAumento={limiteAumento} />
      </section>
    </div>
  );
}
