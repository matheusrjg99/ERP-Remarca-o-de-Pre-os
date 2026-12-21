import React, {
  memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import { CheckCircle2, Circle, TrendingUp } from 'lucide-react';
import {
  formatarValor, ordenar, alinhar, proximaOrdem, custoSubiu, chaveItem, corDoTipo, dicaIcms,
  custoDaLista, DICA_CUSTO_DA_LISTA,
} from '../utils/colunas';
import { BadgeDisponibilidade, CabecalhoOrdenavel, ConteudoLimitado, EtiquetaDiferenca, Variacao } from './ui';
import { PROPS_ROLAGEM } from '../utils/recolher';
import { estiloLarguras, useLarguras } from '../utils/larguras';

const NUMERICOS = ['moeda', 'num', 'inteiro', 'pct', 'pct_diff', 'pct_custo', 'icms'];

// Acima deste número de linhas, só as visíveis são desenhadas (o resto é espaço reservado)
const LIMIAR_VIRTUAL = 150;
// Linhas desenhadas além das visíveis, acima e abaixo, para a rolagem não mostrar vazio
const SOBRA_VIRTUAL = 20;
const ALTURA_LINHA_PADRAO = 37;

// Fundo opaco das linhas: as colunas fixas cobrem o que passa por baixo ao rolar para o lado
const FUNDO = '#0c0c0e';

const rgb = (hex) => {
  const h = String(hex || '').replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(v)) return null;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
};

/** Cor `cor` com opacidade `alfa` sobre o fundo do painel, já como cor sólida */
function misturar(cor, alfa) {
  const a = rgb(cor);
  const b = rgb(FUNDO);
  if (!a) return FUNDO;
  return `rgb(${a.map((x, i) => Math.round(x * alfa + b[i] * (1 - alfa))).join(',')})`;
}

const formatarDataHora = (texto) => {
  if (!texto) return '';
  const [data, hora] = String(texto).split(' ');
  return `${formatarValor(data, 'data')}${hora ? ` às ${hora.slice(0, 5)}` : ''}`;
};


/** Até onde as colunas ficam fixas à esquerda: até Cód./Descrição, se estiverem entre as 3 primeiras */
function quantasFixas(colunas) {
  const ultima = Math.max(
    colunas.findIndex((c) => c.chave === 'COD'),
    colunas.findIndex((c) => c.chave === 'DESCRICAO'),
  );
  return ultima >= 0 && ultima <= 2 ? ultima + 1 : 0;
}

function renderizar(item, col, { cores, limiteAumento, podeAbrir, aoAbrir }) {
  const valor = item[col.chave];
  if (col.tipo === 'pct_diff') return <EtiquetaDiferenca valor={valor} />;
  if (col.tipo === 'pct_custo') return <Variacao valor={valor} limite={limiteAumento} subirEhRuim />;
  if (col.tipo === 'status') return <BadgeDisponibilidade valor={valor} cores={cores} />;
  if (col.chave === 'COD' && podeAbrir)
    return (
      <button
        onClick={() => aoAbrir(item.COD)}
        className="font-mono text-blue-400/90 hover:text-blue-300 hover:underline underline-offset-2"
        title="Ver histórico de entradas deste produto (Enter)"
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
  if (col.chave === 'RS_CUSTO_NOTA' && custoDaLista(item))
    return <span className="text-amber-300/90" title={DICA_CUSTO_DA_LISTA}>{formatarValor(valor, col.tipo)}*</span>;
  return formatarValor(valor, col.tipo, item);
}

/** Classe e posição de uma célula fixa à esquerda (k = posição entre as fixas) */
const fixa = (k, ultima) => ({
  className: `sticky z-[1] bg-[var(--fundo)] group-hover/linha:bg-[#141924] ${
    ultima ? 'shadow-[6px_0_6px_-6px_rgba(0,0,0,0.8)] border-r border-zinc-800/70' : ''
  }`,
  style: { left: `var(--esq-${k}, 0px)` },
});

const LinhaItem = memo(function LinhaItem({
  item, idx, colunas, larguras, cores, limiteAumento, cor, marcado, comSelecao, podeAbrir,
  mostraConferido, conferido, podeConferir, ativo, fixas, medida,
  aoAlternar, aoAbrir, aoConferir, aoAtivar,
}) {
  const ctx = { cores, limiteAumento, podeAbrir, aoAbrir };
  const cod = chaveItem(item);
  const fundo = ativo
    ? misturar('#3b82f6', 0.16)
    : marcado
      ? misturar('#3b82f6', 0.1)
      : cor
        ? misturar(cor, 0.08)
        : idx % 2 === 1
          ? misturar('#18181b', 0.3)
          : FUNDO;
  // Colunas utilitárias (conferido, seleção) e as de dados até a descrição ficam fixas
  const nUtil = (mostraConferido ? 1 : 0) + (comSelecao ? 1 : 0);
  const fixaEm = (pos) => (pos < fixas ? fixa(pos, pos === fixas - 1) : { className: '', style: undefined });
  const faixaCor = cor ? { boxShadow: `inset 3px 0 0 ${cor}` } : undefined;
  // A faixa colorida da linha fica na primeira célula
  const comFaixa = (estilo, pos) => (pos === 0 && faixaCor ? { ...estilo, ...faixaCor } : estilo);
  const posSelecao = mostraConferido ? 1 : 0;

  return (
    <tr
      data-indice={medida ? undefined : idx}
      aria-hidden={medida || undefined}
      aria-selected={ativo || undefined}
      onClick={medida ? undefined : () => aoAtivar(idx)}
      onDoubleClick={podeAbrir && !medida ? (ev) => {
        // Duplo clique na linha abre o histórico do produto (exceto na caixa de seleção)
        if (ev.target.closest('input, button')) return;
        aoAbrir(item.COD);
      } : undefined}
      title={podeAbrir && !medida ? 'Duplo clique: ver entradas deste produto' : undefined}
      style={{ '--fundo': fundo, ...(medida ? { visibility: 'collapse' } : {}) }}
      className={`group/linha scroll-mt-10 border-b border-zinc-800/60 bg-[var(--fundo)] hover:bg-[#141924] transition-colors ${
        podeAbrir ? 'cursor-pointer select-none' : ''
      } ${ativo ? 'outline outline-1 -outline-offset-1 outline-blue-500/60' : ''}`}
    >
      {mostraConferido && (() => {
        const f = fixaEm(0);
        return (
          <td className={`pl-3 pr-1 py-1.5 w-8 ${f.className}`} style={comFaixa(f.style, 0)}>
            <button
              type="button"
              disabled={!podeConferir}
              onClick={() => aoConferir(cod)}
              aria-pressed={!!conferido}
              aria-label={conferido ? `Desmarcar ${cod} como conferido` : `Marcar ${cod} como conferido`}
              title={
                conferido
                  ? `Conferido por ${conferido.usuario_nome || '—'} em ${formatarDataHora(conferido.data_hora)}`
                  : podeConferir ? 'Marcar item como conferido (Espaço)' : 'Item ainda não conferido'
              }
              className={`flex items-center justify-center w-6 h-6 rounded-full transition-colors ${
                conferido ? 'text-emerald-400' : 'text-zinc-600'
              } ${podeConferir ? 'hover:bg-zinc-800 hover:text-emerald-300' : 'cursor-default'}`}
            >
              {conferido ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            </button>
          </td>
        );
      })()}
      {comSelecao && (() => {
        const f = fixaEm(posSelecao);
        return (
          <td className={`pl-3 pr-1 py-2 w-8 ${f.className}`} style={comFaixa(f.style, posSelecao)}>
            <input
              type="checkbox"
              checked={marcado}
              onChange={() => aoAlternar(item.COD)}
              className="accent-blue-600 w-3.5 h-3.5 cursor-pointer align-middle"
              aria-label={`Selecionar ${item.COD}`}
            />
          </td>
        );
      })()}
      {colunas.map((col, ci) => {
        const f = fixaEm(nUtil + ci);
        return (
          <td
            key={col.chave}
            style={comFaixa(f.style, nUtil + ci)}
            className={`px-3 py-2 whitespace-nowrap ${alinhar[col.alinhamento]} ${
              NUMERICOS.includes(col.tipo) ? 'tabular-nums' : ''
            } ${col.chave === 'DESCRICAO' ? 'text-zinc-200' : col.chave === 'COD' ? 'font-mono text-zinc-400' : corDoTipo[col.tipo] || ''} ${f.className}`}
            title={col.chave === 'DESCRICAO' ? item.DESCRICAO : col.tipo === 'icms' ? dicaIcms(item) : undefined}
          >
            <ConteudoLimitado chave={col.chave} larguras={larguras}>{renderizar(item, col, ctx)}</ConteudoLimitado>
          </td>
        );
      })}
    </tr>
  );
});

/** Item mais "largo" de cada coluna: desenhado invisível para a largura das colunas não pular ao rolar */
function itensDeMedida(linhas, colunas) {
  const escolhidos = new Set();
  colunas.forEach((col) => {
    let maior = -1;
    let escolhido = null;
    linhas.forEach((l) => {
      const tamanho = String(l[col.chave] ?? '').length;
      if (tamanho > maior) {
        maior = tamanho;
        escolhido = l;
      }
    });
    if (escolhido) escolhidos.add(escolhido);
  });
  return [...escolhidos];
}

const editavel = (el) =>
  el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export default function TabelaItens({
  itens, colunas, cores, limiteAumento, onAbrirProduto, selecionados, onAlternar, onAlternarTodos,
  conferidos, mostraConferido = false, onConferir, onConferirTodos, atalhos = false,
}) {
  const [ordem, setOrdem] = useState({ chave: null, direcao: 'asc' });
  const { larguras, definir } = useLarguras('nota');
  const linhas = useMemo(() => ordenar(itens, ordem.chave, ordem.direcao), [itens, ordem]);
  const comSelecao = !!onAlternar;
  const podeConferir = !!onConferir;
  const nFixas = quantasFixas(colunas);
  const nUtil = (mostraConferido ? 1 : 0) + (comSelecao ? 1 : 0);
  const totalFixas = nFixas > 0 ? nUtil + nFixas : 0;
  // Quantas ficam fixas de fato: as que couberem em até 45% da largura visível
  // (uma descrição enorme fixa cobriria o resto da tabela)
  const [fixasMedidas, setFixas] = useState(0);
  const fixas = Math.min(fixasMedidas, totalFixas);

  // As funções do painel mudam a cada desenho; as linhas recebem versões fixas
  // que chamam sempre a mais recente. Assim cada linha só redesenha se os dados dela mudarem.
  const ultimas = useRef({});
  useLayoutEffect(() => {
    ultimas.current = { onAlternar, onAbrirProduto, onConferir };
  });
  const aoAlternar = useCallback((cod) => ultimas.current.onAlternar?.(cod), []);
  const aoAbrir = useCallback((cod) => ultimas.current.onAbrirProduto?.(cod), []);
  const aoConferir = useCallback((cod) => ultimas.current.onConferir?.(cod), []);

  // ---------- Linha ativa (teclado) ----------
  const [ativo, setAtivo] = useState(-1);
  const aoAtivar = useCallback((i) => setAtivo(i), []);
  // Nova lista (filtro/ordem): a linha ativa continua na mesma posição, dentro do limite
  const [listaAnterior, setListaAnterior] = useState(linhas);
  if (listaAnterior !== linhas) {
    setListaAnterior(linhas);
    setAtivo((a) => (a >= linhas.length ? linhas.length - 1 : a));
  }

  // ---------- Desenho só das linhas visíveis ----------
  const rolagem = useRef(null);
  const tabela = useRef(null);
  const cabecalho = useRef(null);
  const altura = useRef(ALTURA_LINHA_PADRAO);
  const virtual = linhas.length > LIMIAR_VIRTUAL;
  const [faixa, setFaixa] = useState({ inicio: 0, fim: 60, h: ALTURA_LINHA_PADRAO });

  const recalcular = useCallback(() => {
    const el = rolagem.current;
    if (!el) return;
    // Altura real de uma linha (muda com o tamanho da letra)
    const linha = tabela.current?.querySelector('tbody tr[data-indice]');
    if (linha?.offsetHeight) altura.current = linha.offsetHeight;
    const h = altura.current || ALTURA_LINHA_PADRAO;
    const topoCorpo = cabecalho.current?.offsetHeight || 0;
    const n = ultimas.current.total || 0;
    const inicio = Math.max(0, Math.floor((el.scrollTop - topoCorpo) / h) - SOBRA_VIRTUAL);
    const fim = Math.min(n, Math.ceil((el.scrollTop + el.clientHeight) / h) + SOBRA_VIRTUAL);
    setFaixa((f) => (f.inicio === inicio && f.fim === fim && Math.abs(f.h - h) < 0.5 ? f : { inicio, fim, h }));
  }, []);
  useLayoutEffect(() => {
    ultimas.current.total = linhas.length;
  });

  useLayoutEffect(() => {
    if (virtual) recalcular();
  }, [virtual, linhas, recalcular]);

  const quadro = useRef(0);
  const aoRolar = () => {
    if (!virtual) return;
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(recalcular);
  };
  useEffect(() => {
    const el = rolagem.current;
    if (!el || !virtual) return undefined;
    const obs = new ResizeObserver(() => recalcular());
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(quadro.current);
    };
  }, [virtual, recalcular]);

  const medidas = useMemo(() => (virtual ? itensDeMedida(linhas, colunas) : []), [virtual, linhas, colunas]);

  // ---------- Colunas fixas: posição esquerda de cada uma ----------
  useLayoutEffect(() => {
    const t = tabela.current;
    const tr = cabecalho.current?.querySelector('tr');
    const el = rolagem.current;
    if (!t || !tr || !el || !totalFixas) return undefined;
    const ths = [...tr.children].slice(0, totalFixas);
    const posicionar = () => {
      let esquerda = 0;
      let cabem = 0;
      ths.forEach((th, k) => {
        t.style.setProperty(`--esq-${k}`, `${esquerda}px`);
        esquerda += th.offsetWidth;
        if (esquerda <= el.clientWidth * 0.45) cabem = k + 1;
      });
      setFixas(cabem);
    };
    posicionar();
    const obs = new ResizeObserver(posicionar);
    ths.forEach((th) => obs.observe(th));
    obs.observe(el);
    return () => obs.disconnect();
  }, [totalFixas, colunas, larguras]);

  // ---------- Teclado ----------
  const mostrarLinha = useCallback((i) => {
    const el = rolagem.current;
    if (!el) return;
    // Rola só a tabela (não a página), deixando a linha logo abaixo do cabeçalho fixo
    const h = altura.current || ALTURA_LINHA_PADRAO;
    const linha = el.querySelector(`tr[data-indice="${i}"]`);
    const cab = cabecalho.current?.offsetHeight || 0;
    const topo = linha ? linha.offsetTop : cab + i * h;
    const alt = linha ? linha.offsetHeight : h;
    if (topo - cab < el.scrollTop) el.scrollTop = topo - cab;
    else if (topo + alt > el.scrollTop + el.clientHeight) el.scrollTop = topo + alt - el.clientHeight;
  }, []);

  useEffect(() => {
    if (ativo >= 0) mostrarLinha(ativo);
  }, [ativo, mostrarLinha]);

  useEffect(() => {
    if (!atalhos) return undefined;
    const aoTeclar = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (editavel(e.target) || document.querySelector('[role="dialog"]')) return;
      const n = ultimas.current.total || 0;
      if (!n) return;
      const pagina = Math.max(1, Math.floor((rolagem.current?.clientHeight || 400) / (altura.current || ALTURA_LINHA_PADRAO)) - 1);
      const mover = (f) => {
        e.preventDefault();
        setAtivo((a) => Math.min(n - 1, Math.max(0, f(a < 0 ? -1 : a))));
      };
      const atual = ultimas.current.ativoItem;
      // Botão com foco (ex.: o círculo clicado antes): Enter/Espaço ficam com ele
      const emBotao = e.target.closest?.('button, a, [role="button"]');
      if ((e.key === 'Enter' || e.key === ' ') && emBotao) return;
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)
        && rolagem.current?.contains(document.activeElement)) document.activeElement.blur();
      switch (e.key) {
        case 'ArrowDown': return mover((a) => a + 1);
        case 'ArrowUp': return mover((a) => (a < 0 ? 0 : a - 1));
        case 'PageDown': return mover((a) => a + pagina);
        case 'PageUp': return mover((a) => a - pagina);
        case 'Home': return mover(() => 0);
        case 'End': return mover(() => n - 1);
        case 'Enter':
          if (atual) {
            e.preventDefault();
            ultimas.current.onAbrirProduto?.(atual.COD);
          }
          return undefined;
        case ' ':
          if (atual && ultimas.current.onConferir) {
            e.preventDefault();
            ultimas.current.onConferir(chaveItem(atual));
          }
          return undefined;
        case 'x':
        case 'X':
          if (atual && ultimas.current.onAlternar) {
            e.preventDefault();
            ultimas.current.onAlternar(atual.COD);
          }
          return undefined;
        default:
          return undefined;
      }
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [atalhos]);
  useLayoutEffect(() => {
    ultimas.current.ativoItem = ativo >= 0 ? linhas[ativo] : null;
  });

  const todosMarcados = comSelecao && itens.length > 0 && itens.every((i) => selecionados.has(i.COD));
  const algunsMarcados = comSelecao && !todosMarcados && itens.some((i) => selecionados.has(i.COD));

  if (!itens.length) {
    return <p className="text-center text-sm text-zinc-500 py-16">Nenhum item corresponde ao filtro.</p>;
  }

  const inicio = virtual ? Math.min(faixa.inicio, linhas.length) : 0;
  const fim = virtual ? Math.min(Math.max(faixa.fim, inicio), linhas.length) : linhas.length;
  const { h } = faixa;
  const colunasTotais = colunas.length + nUtil;

  const propsLinha = (item, idx, medida = false) => ({
    item,
    idx,
    colunas,
    larguras,
    cores,
    limiteAumento,
    // A cor da disponibilidade fica só na etiqueta da coluna, não na linha inteira
    cor: '',
    marcado: comSelecao && selecionados.has(item.COD),
    comSelecao,
    podeAbrir: !!onAbrirProduto,
    mostraConferido,
    conferido: mostraConferido ? conferidos?.[chaveItem(item)] : undefined,
    podeConferir,
    ativo: !medida && idx === ativo,
    fixas,
    medida,
    aoAlternar,
    aoAbrir,
    aoConferir,
    aoAtivar,
  });

  // Cabeçalho das colunas fixas
  const cabFixa = (pos) => {
    if (pos >= fixas) return { classe: 'relative', estilo: undefined };
    return {
      classe: `sticky z-[25] bg-zinc-900 ${pos === fixas - 1 ? 'shadow-[6px_0_6px_-6px_rgba(0,0,0,0.8)] border-r border-zinc-800/70' : ''}`,
      estilo: { left: `var(--esq-${pos}, 0px)` },
    };
  };

  return (
    <div
      {...PROPS_ROLAGEM}
      ref={rolagem}
      onScroll={aoRolar}
      className="flex-1 min-h-0 overflow-auto custom-scrollbar"
    >
      <table
        ref={tabela}
        className="text-[13px] text-zinc-300 border-collapse"
        style={{ minWidth: '100%', ...estiloLarguras(larguras) }}
      >
        <thead ref={cabecalho} className="sticky top-0 z-10 bg-zinc-900">
          <tr>
            {mostraConferido && (() => {
              const f = cabFixa(0);
              const total = itens.length;
              const feitos = itens.filter((i) => conferidos?.[chaveItem(i)]).length;
              return (
                <th
                  className={`pl-3 pr-1 py-2.5 border-b border-zinc-800 w-8 ${f.classe}`}
                  style={f.estilo}
                  title={`Conferido item a item: ${feitos} de ${total} exibidos`}
                >
                  {onConferirTodos ? (
                    <button
                      type="button"
                      onClick={() => onConferirTodos(feitos !== total)}
                      aria-label={feitos === total ? 'Desmarcar todos os itens exibidos' : 'Conferir todos os itens exibidos'}
                      title={feitos === total ? 'Desmarcar todos os exibidos' : `Conferir todos os exibidos (${total - feitos} faltam)`}
                      className="flex items-center justify-center w-6 h-6 rounded-full hover:bg-zinc-800 transition-colors"
                    >
                      <CheckCircle2 size={15} className={feitos === total ? 'text-emerald-400' : 'text-zinc-500 hover:text-emerald-300'} />
                    </button>
                  ) : (
                    <CheckCircle2 size={13} className={feitos === total ? 'text-emerald-400' : 'text-zinc-600'} />
                  )}
                </th>
              );
            })()}
            {comSelecao && (() => {
              const f = cabFixa(mostraConferido ? 1 : 0);
              return (
                <th className={`pl-3 pr-1 py-2.5 border-b border-zinc-800 w-8 ${f.classe}`} style={f.estilo}>
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    ref={(el) => el && (el.indeterminate = algunsMarcados)}
                    onChange={() => onAlternarTodos(itens.map((i) => i.COD), !todosMarcados)}
                    className="accent-blue-600 w-3.5 h-3.5 cursor-pointer align-middle"
                    title={todosMarcados ? 'Desmarcar itens exibidos' : 'Selecionar itens exibidos'}
                  />
                </th>
              );
            })()}
            {colunas.map((col, ci) => {
              const f = cabFixa(nUtil + ci);
              return (
                <CabecalhoOrdenavel
                  key={col.chave}
                  coluna={col}
                  largura={col.largura}
                  larguraSalva={larguras[col.chave]}
                  onLargura={(px) => definir(col.chave, px)}
                  ordem={ordem}
                  onOrdenar={(chave) => setOrdem((o) => proximaOrdem(o, chave))}
                  classeExtra={f.classe}
                  estiloExtra={f.estilo}
                />
              );
            })}
          </tr>
        </thead>
        <tbody>
          {virtual && inicio > 0 && (
            <tr aria-hidden style={{ height: inicio * h }}>
              <td colSpan={colunasTotais} className="p-0" />
            </tr>
          )}
          {linhas.slice(inicio, fim).map((item, i) => {
            const idx = inicio + i;
            return <LinhaItem key={`${item.COD}-${idx}`} {...propsLinha(item, idx)} />;
          })}
          {virtual && fim < linhas.length && (
            <tr aria-hidden style={{ height: (linhas.length - fim) * h }}>
              <td colSpan={colunasTotais} className="p-0" />
            </tr>
          )}
          {/* Invisíveis: mantêm a largura das colunas igual em qualquer ponto da rolagem */}
          {medidas.map((item, i) => (
            <LinhaItem key={`medida-${i}`} {...propsLinha(item, -1 - i, true)} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
