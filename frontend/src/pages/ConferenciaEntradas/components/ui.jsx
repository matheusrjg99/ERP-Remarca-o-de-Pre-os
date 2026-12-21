import React from 'react';
import { ArrowUp, ArrowDown, ChevronsUpDown, Settings2, SlidersHorizontal } from 'lucide-react';
import { LIMITE_DIF_MKP, formatarValor, formatarDiferenca, corDaLinha, alinhar } from '../utils/colunas';
import { escalaDe } from '@/hooks/useTamanhoFonte';
import { LARGURA_MAXIMA, LARGURA_MINIMA, estiloCabecalho, estiloConteudo, variavelLargura } from '../utils/larguras';

/** Bloco de indicador: rótulo pequeno, valor grande, detalhe opcional */
export function Kpi({ rotulo, valor, detalhe, tom = 'neutro', cor, onClick, ativo, title }) {
  const cores = {
    neutro: 'text-zinc-100',
    azul: 'text-blue-400',
    verde: 'text-emerald-400',
    vermelho: 'text-rose-400',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      title={title}
      className={`min-w-0 text-left rounded-lg border px-4 py-3 transition-colors ${
        ativo ? 'border-blue-500/50 bg-blue-500/5' : 'border-zinc-800 bg-zinc-900/40'
      } ${onClick ? 'hover:border-zinc-700 cursor-pointer' : ''}`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{rotulo}</p>
      <p className={`text-lg font-semibold mt-1 tabular-nums truncate ${cor ? '' : cores[tom]}`} style={cor ? { color: cor } : undefined}>
        {valor}
      </p>
      {detalhe && <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{detalhe}</p>}
    </Tag>
  );
}

/** Disponibilidade em formato de etiqueta, com a cor configurada pelo usuário */
export function BadgeDisponibilidade({ valor, cores }) {
  if (!valor) return <span className="text-zinc-600">—</span>;
  const cor = corDaLinha({ disponibilidade: valor }, cores);
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border"
      style={
        cor
          ? { color: cor, borderColor: `${cor}55`, backgroundColor: `${cor}1a` }
          : { color: '#a1a1aa', borderColor: '#3f3f46', backgroundColor: 'rgba(39,39,42,0.5)' }
      }
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cor || '#71717a' }} />
      {valor}
    </span>
  );
}

/**
 * Diferença de markup / variação: ▲ acima do limite, ▼ abaixo.
 * Padrão: subir é bom (verde). Com `subirEhRuim` (ex.: preço de compra), subir é vermelho.
 */
export function Variacao({ valor, limite = LIMITE_DIF_MKP, subirEhRuim = false }) {
  if (valor === null || valor === undefined || valor === '') return <span className="text-zinc-600">—</span>;
  const texto = formatarValor(valor, 'pct');
  const v = Number(valor) || 0;
  const bom = 'text-emerald-400 font-medium';
  const ruim = 'text-rose-400 font-medium';
  if (v > limite) return <span className={subirEhRuim ? ruim : bom}>▲ {texto}</span>;
  if (v < -limite) return <span className={subirEhRuim ? bom : ruim}>▼ {texto}</span>;
  return <span className="text-zinc-400">{texto}</span>;
}

/** Diferença de markup em etiqueta, como na Remarcação: verde se ≥ 0, vermelha se negativa */
export function EtiquetaDiferenca({ valor }) {
  if (valor === null || valor === undefined || valor === '') return <span className="text-zinc-600">—</span>;
  const negativo = Number(valor) < 0;
  return (
    <span
      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide tabular-nums ${
        negativo ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'
      }`}
    >
      {formatarDiferenca(valor)}
    </span>
  );
}

/** Cabeçalho de coluna clicável para ordenar */
/**
 * Borda arrastável do cabeçalho: muda a largura da coluna.
 * Duplo clique volta a mostrar o conteúdo inteiro.
 * Durante o arraste só a variável CSS da tabela muda (sem redesenhar as linhas);
 * ao soltar, a largura é gravada nas preferências.
 */
export function AlcaLargura({ chave, rotulo, larguraSalva, onLargura }) {
  const iniciar = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const th = e.currentTarget.parentElement;
    const tabela = th.closest('table');
    // Com a letra ampliada (zoom), o mouse anda em px da tela e a largura é em px do CSS
    const escala = escalaDe(th);
    const inicioX = e.clientX;
    const inicio = larguraSalva ?? th.offsetWidth;
    const variavel = variavelLargura(chave);
    let atual = inicio;
    let gravouInicio = larguraSalva != null;
    const mover = (ev) => {
      atual = Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, Math.round(inicio + (ev.clientX - inicioX) / escala)));
      if (!gravouInicio) {
        // Primeira vez: a coluna passa a ter largura própria e as células a respeitá-la
        gravouInicio = true;
        onLargura(atual);
      }
      tabela.style.setProperty(variavel, `${atual}px`);
    };
    const soltar = () => {
      document.removeEventListener('mousemove', mover);
      document.removeEventListener('mouseup', soltar);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (atual !== inicio) onLargura(atual);
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', mover);
    document.addEventListener('mouseup', soltar);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Largura da coluna ${rotulo}`}
      title="Arraste para mudar a largura · duplo clique mostra o conteúdo inteiro"
      onMouseDown={iniciar}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (larguraSalva != null) onLargura(null);
      }}
      className="group/alca absolute top-0 bottom-0 -right-1 w-2.5 cursor-col-resize z-20"
    >
      <span className="absolute right-1 top-1/4 bottom-1/4 w-px bg-zinc-700/70 group-hover/alca:bg-blue-500 group-hover/alca:top-0 group-hover/alca:bottom-0 transition-all" />
    </div>
  );
}

/** Conteúdo da célula: inteiro, ou cortado com reticências se o usuário estreitou a coluna */
export function ConteudoLimitado({ chave, larguras, children }) {
  if (larguras[chave] == null) return children;
  return (
    <span className="block truncate" style={estiloConteudo(chave)}>
      {children}
    </span>
  );
}

export function CabecalhoOrdenavel({
  coluna, ordem, onOrdenar, largura, larguraSalva, onLargura, classeExtra = 'relative', estiloExtra,
}) {
  const ativa = ordem.chave === coluna.chave;
  const Icone = !ativa ? ChevronsUpDown : ordem.direcao === 'asc' ? ArrowUp : ArrowDown;
  const limitada = larguraSalva != null;
  return (
    <th
      style={{ ...estiloCabecalho(coluna.chave, larguraSalva, largura), ...estiloExtra }}
      className={`${classeExtra} px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider border-b border-zinc-800 whitespace-nowrap select-none ${alinhar[coluna.alinhamento]}`}
    >
      <button
        onClick={() => onOrdenar(coluna.chave)}
        style={limitada ? estiloConteudo(coluna.chave) : undefined}
        title={limitada ? coluna.rotulo : undefined}
        className={`inline-flex items-center gap-1 hover:text-zinc-200 transition-colors ${limitada ? 'overflow-hidden' : ''} ${
          ativa ? 'text-zinc-200' : 'text-zinc-500'
        } ${coluna.alinhamento === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span className={limitada ? 'truncate' : undefined}>{coluna.rotulo}</span>
        <Icone size={11} className={`flex-shrink-0 ${ativa ? 'text-blue-400' : 'opacity-40'}`} />
      </button>
      {onLargura && (
        <AlcaLargura chave={coluna.chave} rotulo={coluna.rotulo} larguraSalva={larguraSalva} onLargura={onLargura} />
      )}
    </th>
  );
}

export function Seletor({ rotulo, opcoes, valor, onMudar, sufixo, formatar = (o) => o }) {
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
            {formatar(o)}
          </button>
        ))}
      </div>
      {sufixo}
    </div>
  );
}

export function BotaoPersonalizar({ onClick }) {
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

/** Botão discreto do cabeçalho dos painéis: abre o Personalizar na aba Indicadores */
export function BotaoIndicadores({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs inline-flex items-center gap-1.5 transition-colors"
      title="Escolher os indicadores deste painel, a ordem, os nomes e as cores"
    >
      <SlidersHorizontal size={13} /> Indicadores
    </button>
  );
}
