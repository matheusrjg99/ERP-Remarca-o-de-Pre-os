import React, { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Search, Settings2, FileText, Tags, CheckCircle2, ListChecks } from 'lucide-react';
import { entryCheckService } from '@/services/entryCheckService';
import {
  formatarValor, LIMITE_DIF_MKP, custoSubiu, chaveItem,
} from '../utils/colunas';
import { exportarCsv, exportarPdf } from '../utils/exportar';
import { BotaoIndicadores } from './ui';
import PainelIndicadores from './PainelIndicadores';
import { MAPA_INDICADORES } from '../utils/indicadores';
import TabelaItens from './TabelaItens';
import Recolhivel from './Recolhivel';
import MenuExportar from './MenuExportar';
import BarraConferencia from './BarraConferencia';

const filtros = (limiteAumento) => [
  { id: 'todos', rotulo: 'Todos', teste: () => true },
  { id: 'acima', rotulo: 'Acima do markup', teste: (i) => Number(i.DIF_MKP) > LIMITE_DIF_MKP },
  { id: 'abaixo', rotulo: 'Abaixo do markup', teste: (i) => Number(i.DIF_MKP) < -LIMITE_DIF_MKP },
  { id: 'ok', rotulo: 'No markup', teste: (i) => Math.abs(Number(i.DIF_MKP) || 0) <= LIMITE_DIF_MKP },
  { id: 'custo', rotulo: 'Custo subiu', teste: (i) => custoSubiu(i, limiteAumento) },
];

export default function PainelNota({
  conferencia, base = 'real', colunas, cores, limiteAumento, podeConferir, podeRemarcar, indicadores,
  onPersonalizar, onPersonalizarIndicadores, onAbrirProduto, onEnviarRemarcacao, onAbrirNaRemarcacao, onMarcar, onDesmarcar, onAviso,
}) {
  const { resumo, itens, numord, status_conferencia: status } = conferencia;
  const [filtro, setFiltro] = useState('todos');
  const [texto, setTexto] = useState('');
  // A digitação responde na hora; a tabela (que pode ter milhares de linhas) acompanha logo depois
  const textoAdiado = useDeferredValue(texto);
  const [selecionados, setSelecionados] = useState(() => new Set());

  // ---------- Conferência item a item ----------
  const disponivel = conferencia.conferencia_itens_disponivel !== false && conferencia.itens_conferidos !== undefined;
  const [conferidos, setConferidos] = useState(() => conferencia.itens_conferidos || {});
  const [origemConferidos, setOrigemConferidos] = useState(conferencia.itens_conferidos);
  if (origemConferidos !== conferencia.itens_conferidos) {
    setOrigemConferidos(conferencia.itens_conferidos);
    setConferidos(conferencia.itens_conferidos || {});
  }
  const [soPendentes, setSoPendentes] = useState(false);
  const conferidosRef = useRef(conferidos);
  useLayoutEffect(() => {
    conferidosRef.current = conferidos;
  }, [conferidos]);

  /** Marca/desmarca na hora; se o servidor recusar, volta como estava */
  const conferirItens = async (codigos, valor) => {
    const cods = [...new Set(codigos.map((c) => String(c).trim()).filter(Boolean))];
    if (!cods.length) return true;
    const antes = Object.fromEntries(cods.map((c) => [c, conferidosRef.current[c]]));
    const aplicar = (fonte) =>
      setConferidos((atual) => {
        const novo = { ...atual };
        cods.forEach((c) => {
          if (fonte[c]) novo[c] = fonte[c];
          else delete novo[c];
        });
        return novo;
      });
    const agora = new Date();
    const provisorio = { usuario_nome: 'você', data_hora: agora.toISOString().slice(0, 19).replace('T', ' ') };
    aplicar(valor ? Object.fromEntries(cods.map((c) => [c, antes[c] || provisorio])) : {});
    try {
      const resp = await entryCheckService.conferirItens(numord, base, cods, valor);
      aplicar(resp.itens_conferidos || {});
      return true;
    } catch (err) {
      aplicar(antes);
      onAviso(err?.response?.data?.detail && typeof err.response.data.detail === 'string'
        ? err.response.data.detail
        : 'Não foi possível gravar a conferência do item. Tente de novo.');
      return false;
    }
  };

  /** Marca a nota como conferida; com `comItens`, antes marca todos os itens que faltam */
  const marcarNota = async (obs, comItens) => {
    if (comItens && disponivel) {
      const faltam = itens.map(chaveItem).filter((c) => c && !conferidosRef.current[c]);
      if (faltam.length && !(await conferirItens(faltam, true))) return;
    }
    await onMarcar(numord, obs);
  };
  const alternarConferido = (cod) => conferirItens([cod], !conferidosRef.current[String(cod).trim()]);

  const FILTROS = useMemo(() => filtros(limiteAumento), [limiteAumento]);
  const contagem = useMemo(
    () => Object.fromEntries(FILTROS.map((f) => [f.id, itens.filter(f.teste).length])),
    [itens, FILTROS],
  );

  const visiveis = useMemo(() => {
    const teste = FILTROS.find((f) => f.id === filtro).teste;
    const t = textoAdiado.trim().toLowerCase();
    return itens.filter(
      (i) =>
        teste(i) &&
        (!soPendentes || !conferidos[chaveItem(i)]) &&
        (!t || String(i.COD).toLowerCase().includes(t) || String(i.DESCRICAO || '').toLowerCase().includes(t)),
    );
  }, [itens, filtro, textoAdiado, FILTROS, soPendentes, conferidos]);

  /** Cabeçalho da coluna: confere todos os exibidos, ou desfaz se já estão todos conferidos */
  const conferirExibidos = (marcar) =>
    conferirItens((marcar ? visiveis.filter((i) => !conferidosRef.current[chaveItem(i)]) : visiveis).map(chaveItem), marcar);

  // Markup médio da nota: venda total sobre custo total
  const markupMedio = resumo.custo_total ? (resumo.venda_total / resumo.custo_total - 1) * 100 : null;
  const alternarFiltro = (id) => setFiltro((f) => (f === id ? 'todos' : id));
  const ctxIndicadores = { resumo, itens, contagem, limiteAumento, markupMedio };

  const alternar = (cod) =>
    setSelecionados((s) => {
      const novo = new Set(s);
      if (novo.has(cod)) novo.delete(cod);
      else novo.add(cod);
      return novo;
    });
  const alternarTodos = (cods, marcar) =>
    setSelecionados((s) => {
      const novo = new Set(s);
      cods.forEach((c) => (marcar ? novo.add(c) : novo.delete(c)));
      return novo;
    });

  const colunasExport = colunas;
  const nomeArquivo = `conferencia_nota_${resumo.nota || numord}`;
  const pdf = () => {
    const ok = exportarPdf({
      titulo: `Conferência da nota nº ${resumo.nota || '—'}`,
      subtitulo: [
        resumo.fornecedor,
        resumo.data && `chegada ${formatarValor(resumo.data, 'data')}`,
        `ordem ${numord}`,
        filtro !== 'todos' && `filtro: ${FILTROS.find((f) => f.id === filtro).rotulo}`,
      ].filter(Boolean).join(' · '),
      // Os mesmos indicadores do painel, na ordem e com os nomes do usuário
      resumo: [
        ...indicadores.map((cfg) => {
          const def = MAPA_INDICADORES.nota[cfg.chave];
          return { rotulo: cfg.rotulo || def.rotulo, valor: formatarValor(def.valor(ctxIndicadores), def.tipo) };
        }),
        ...(status ? [{ rotulo: 'Conferida por', valor: status.usuario_nome || '—' }] : []),
      ],
      colunas: colunasExport,
      linhas: visiveis,
    });
    if (!ok) onAviso('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.');
  };

  const totalItens = new Set(itens.map(chaveItem)).size;
  const feitos = useMemo(() => new Set(itens.map(chaveItem).filter((c) => conferidos[c])).size, [itens, conferidos]);
  const visiveisPendentes = visiveis.filter((i) => !conferidos[chaveItem(i)]);
  const pct = totalItens ? Math.round((feitos / totalItens) * 100) : 0;
  const tudoConferido = totalItens > 0 && feitos === totalItens;

  const codigosSelecionados = itens.filter((i) => selecionados.has(i.COD)).map((i) => String(i.COD).trim());

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* CABEÇALHO + INDICADORES (some ao rolar a tabela) */}
      <Recolhivel>
      <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl p-5 space-y-4 mb-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
          <div className="ml-auto flex items-center gap-2">
          <BotaoIndicadores onClick={onPersonalizarIndicadores} />
          {onAbrirNaRemarcacao && (
            <button
              onClick={() => onAbrirNaRemarcacao(numord, resumo.nota)}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 transition-colors"
              title="Abrir todos os itens desta nota na Remarcação"
            >
              <Tags size={13} /> Abrir na Remarcação
            </button>
          )}
          </div>
        </div>
        <PainelIndicadores
          painel="nota"
          config={indicadores}
          ctx={ctxIndicadores}
          filtro={filtro}
          onFiltro={alternarFiltro}
        />
        <BarraConferencia
          status={status}
          podeConferir={podeConferir}
          onMarcar={marcarNota}
          itensFaltando={disponivel ? totalItens - feitos : 0}
          onDesmarcar={() => onDesmarcar(numord)}
        />
      </section>
      </Recolhivel>

      {/* ITENS */}
      <section className="flex-1 min-h-[180px] flex flex-col bg-[#0c0c0e] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <div className="flex flex-wrap bg-zinc-900 border border-zinc-800 p-0.5 rounded-md">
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
          <div className="relative ml-auto">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Filtrar por código ou descrição"
              className="w-60 bg-zinc-900 border border-zinc-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-blue-500/60"
            />
          </div>
          <MenuExportar
            desabilitado={!visiveis.length}
            onCsv={() => exportarCsv(nomeArquivo, colunasExport, visiveis)}
            onPdf={pdf}
          />
          <button
            onClick={onPersonalizar}
            className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs flex items-center gap-1.5 transition-colors"
          >
            <Settings2 size={14} /> Personalizar
          </button>
        </div>

        {podeRemarcar && selecionados.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b border-blue-500/20 bg-blue-500/[0.06]">
            <span className="text-xs text-zinc-300">
              <span className="font-semibold text-zinc-100 tabular-nums">{selecionados.size}</span>{' '}
              {selecionados.size === 1 ? 'item selecionado' : 'itens selecionados'}
            </span>
            <button onClick={() => setSelecionados(new Set())} className="text-[11px] text-zinc-500 hover:text-zinc-200">
              Limpar seleção
            </button>
            <button
              onClick={() => onEnviarRemarcacao(codigosSelecionados)}
              className="ml-auto px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5"
            >
              <Tags size={13} /> Enviar para Remarcação
            </button>
          </div>
        )}

        {disponivel && totalItens > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 border-b border-zinc-800 text-xs">
            <span className="inline-flex items-center gap-1.5 text-zinc-400">
              <ListChecks size={14} className={tudoConferido ? 'text-emerald-400' : 'text-zinc-500'} />
              <span data-progresso-itens>
                <span className="font-semibold text-zinc-100 tabular-nums">{feitos}</span> de{' '}
                <span className="tabular-nums">{totalItens}</span> {totalItens === 1 ? 'item conferido' : 'itens conferidos'}
              </span>
            </span>
            <div
              className="w-40 h-1.5 rounded-full bg-zinc-800 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={totalItens}
              aria-valuenow={feitos}
              aria-label="Itens conferidos"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${tudoConferido ? 'bg-emerald-500' : 'bg-blue-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <button
              onClick={() => setSoPendentes((v) => !v)}
              aria-pressed={soPendentes}
              className={`px-2.5 py-0.5 rounded-full border transition-colors ${
                soPendentes
                  ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                  : 'border-zinc-800 text-zinc-500 hover:text-zinc-200 hover:border-zinc-700'
              }`}
              title="Mostrar só os itens que ainda não foram conferidos"
            >
              Só não conferidos <span className="tabular-nums text-zinc-500">{totalItens - feitos}</span>
            </button>
            {podeConferir && (
              <div className="ml-auto flex items-center gap-3">
                {visiveisPendentes.length > 0 ? (
                  <button
                    onClick={() => conferirItens(visiveisPendentes.map(chaveItem), true)}
                    className="px-3 py-1 rounded-md border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1.5 transition-colors"
                    title="Marca como conferidos, de uma vez, os itens que estão aparecendo na tabela"
                  >
                    <ListChecks size={13} />
                    {visiveis.length === itens.length
                      ? `Conferir todos (${visiveisPendentes.length})`
                      : `Conferir os ${visiveisPendentes.length} exibidos`}
                  </button>
                ) : visiveis.length > 0 && (
                  <button
                    onClick={() => conferirItens(visiveis.map(chaveItem), false)}
                    className="text-zinc-500 hover:text-rose-300 transition-colors"
                    title="Desfaz a conferência dos itens que estão aparecendo na tabela"
                  >
                    Desmarcar exibidos
                  </button>
                )}
                {!tudoConferido && !status && (
                  <button
                    onClick={() => marcarNota('', true)}
                    className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1.5 transition-colors"
                    title="Marca todos os itens que faltam e a nota como conferida, num clique só"
                  >
                    <CheckCircle2 size={13} /> Conferir tudo e marcar a nota
                  </button>
                )}
                {tudoConferido && !status && (
                  <button
                    onClick={() => onMarcar(numord, '')}
                    className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 size={13} /> Todos conferidos: marcar a nota
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <TabelaItens
          itens={visiveis}
          conferidos={conferidos}
          mostraConferido={disponivel}
          onConferir={disponivel && podeConferir ? alternarConferido : undefined}
          onConferirTodos={disponivel && podeConferir ? conferirExibidos : undefined}
          atalhos
          colunas={colunas}
          cores={cores}
          limiteAumento={limiteAumento}
          onAbrirProduto={onAbrirProduto}
          selecionados={selecionados}
          onAlternar={podeRemarcar ? alternar : undefined}
          onAlternarTodos={alternarTodos}
        />
      </section>
    </div>
  );
}
