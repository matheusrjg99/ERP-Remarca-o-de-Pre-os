import React, { useMemo, useState } from 'react';
import { Package, Tags, Users } from 'lucide-react';
import {
  formatarValor, comVariacoes,
} from '../utils/colunas';
import { exportarCsv, exportarPdf } from '../utils/exportar';
import { BadgeDisponibilidade, BotaoIndicadores, BotaoPersonalizar, Seletor } from './ui';
import PainelIndicadores from './PainelIndicadores';
import { MAPA_INDICADORES } from '../utils/indicadores';
import TabelaEntradas from './TabelaEntradas';
import Recolhivel from './Recolhivel';
import MenuExportar from './MenuExportar';
import ModalFornecedores from './ModalFornecedores';

const LIMITES = [10, 30, 100];
export default function PainelProduto({
  historico, cores, limite, limiteAumento, podeRemarcar, colunasEntradas, colunasFornecedores, onPersonalizar,
  onMudarLimite, onMudarMeses, onAbrirNota, onEnviarRemarcacao, onAviso, personalizando,
  indicadores, onPersonalizarIndicadores,
}) {
  const [verFornecedores, setVerFornecedores] = useState(false);
  const { resumo, fornecedores = [], meses_fornecedores: meses } = historico;
  const entradas = useMemo(() => comVariacoes(historico.entradas), [historico.entradas]);
  const ctxIndicadores = { resumo, entradas, cores };
  const nomeArquivo = `historico_produto_${resumo.codpro}`;

  const pdf = () => {
    const ok = exportarPdf({
      titulo: `Histórico de entradas · ${resumo.descricao || resumo.codpro}`,
      subtitulo: `Cód. ${resumo.codpro}${resumo.disponibilidade ? ` · ${resumo.disponibilidade}` : ''}`,
      // Os mesmos indicadores do painel, na ordem e com os nomes do usuário
      resumo: indicadores.map((cfg) => {
        const def = MAPA_INDICADORES.produto[cfg.chave];
        return { rotulo: cfg.rotulo || def.rotulo, valor: formatarValor(def.valor(ctxIndicadores), def.tipo) };
      }),
      colunas: colunasEntradas,
      linhas: entradas,
    });
    if (!ok) onAviso('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <Recolhivel>
      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl p-5 mb-4">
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
          <BotaoIndicadores onClick={onPersonalizarIndicadores} />
          <button
            onClick={() => setVerFornecedores(true)}
            className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs inline-flex items-center gap-1.5 transition-colors"
            title={`Comparar custo e preço de lista entre os fornecedores dos últimos ${meses} meses`}
          >
            <Users size={13} /> Fornecedores
            <span className="tabular-nums text-zinc-500">({fornecedores.length})</span>
          </button>
          {podeRemarcar && (
            <button
              onClick={() => onEnviarRemarcacao([String(resumo.codpro).trim()])}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5"
            >
              <Tags size={13} /> Remarcar
            </button>
          )}
        </div>
        <PainelIndicadores painel="produto" config={indicadores} ctx={ctxIndicadores} />
      </section>
      </Recolhivel>

      <section className="flex-1 min-h-[180px] flex flex-col bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-200">Histórico de entradas</h2>
          <span className="text-xs text-zinc-500">
            {resumo.quantidade_entradas} {resumo.quantidade_entradas === 1 ? 'entrada' : 'entradas'}, da mais recente para a mais antiga
          </span>
          <div className="ml-auto flex items-center gap-3">
            <Seletor rotulo="Mostrar" opcoes={LIMITES} valor={limite} onMudar={onMudarLimite} />
            <MenuExportar onCsv={() => exportarCsv(nomeArquivo, colunasEntradas, entradas)} onPdf={pdf} />
            <BotaoPersonalizar onClick={() => onPersonalizar('produto')} />
          </div>
        </div>
        <TabelaEntradas entradas={entradas} colunas={colunasEntradas} onAbrirNota={onAbrirNota} limiteAumento={limiteAumento} cores={cores} />
      </section>

      {verFornecedores && (
        <ModalFornecedores
          produto={resumo}
          fornecedores={fornecedores}
          meses={meses}
          colunas={colunasFornecedores}
          onMudarMeses={onMudarMeses}
          onPersonalizar={() => onPersonalizar('fornecedores')}
          ignorarEsc={personalizando}
          onClose={() => setVerFornecedores(false)}
        />
      )}
    </div>
  );
}
