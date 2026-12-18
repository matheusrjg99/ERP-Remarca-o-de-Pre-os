import React, { useState } from 'react';
import { CheckCircle2, Circle, Loader2, Undo2 } from 'lucide-react';
import { formatarValor } from '../utils/colunas';

// Mesmo limite do servidor
const LIMITE_OBSERVACAO = 200;

const formatarDataHora = (texto) => {
  if (!texto) return '';
  const [data, hora] = String(texto).split(' ');
  return `${formatarValor(data, 'data')}${hora ? ` às ${hora.slice(0, 5)}` : ''}`;
};

/** Status de conferência da nota, com marcar e desfazer */
export default function BarraConferencia({ status, podeConferir, onMarcar, onDesmarcar }) {
  const [abrindo, setAbrindo] = useState(false);
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);

  const executar = async (acao) => {
    setSalvando(true);
    try {
      await acao();
      setAbrindo(false);
      setObservacao('');
    } finally {
      setSalvando(false);
    }
  };

  if (status) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-2.5">
        <CheckCircle2 size={16} className="text-emerald-400" />
        <p className="text-xs text-zinc-300 min-w-0 flex-1 [overflow-wrap:anywhere] line-clamp-2" title={status.observacao || undefined}>
          Conferida por <span className="text-zinc-100 font-medium">{status.usuario_nome || '—'}</span> em{' '}
          {formatarDataHora(status.data_hora)}
          {status.observacao && <span className="text-zinc-500"> · “{status.observacao}”</span>}
        </p>
        {podeConferir && (
          <button
            onClick={() => executar(onDesmarcar)}
            disabled={salvando}
            className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            {salvando ? <Loader2 size={13} className="animate-spin" /> : <Undo2 size={13} />} Desfazer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
      <Circle size={16} className="text-zinc-600" />
      <p className="text-xs text-zinc-400">Nota ainda não conferida.</p>
      {podeConferir &&
        (abrindo ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executar(() => onMarcar(observacao));
            }}
            className="ml-auto flex items-center gap-2 flex-1 min-w-[320px] justify-end"
          >
            <div className="relative flex-1 max-w-sm">
              <input
                autoFocus
                value={observacao}
                onChange={(e) => setObservacao(e.target.value.slice(0, LIMITE_OBSERVACAO))}
                maxLength={LIMITE_OBSERVACAO}
                placeholder="Observação (opcional)"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-md pl-3 pr-14 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
              />
              <span
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] tabular-nums ${
                  observacao.length >= LIMITE_OBSERVACAO ? 'text-amber-400' : 'text-zinc-600'
                }`}
              >
                {observacao.length}/{LIMITE_OBSERVACAO}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAbrindo(false)}
              className="px-3 py-1.5 rounded-md text-xs text-zinc-400 border border-zinc-800 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Confirmar
            </button>
          </form>
        ) : (
          <button
            onClick={() => setAbrindo(true)}
            className="ml-auto px-3 py-1.5 rounded-md text-xs font-medium border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 size={13} /> Marcar como conferida
          </button>
        ))}
    </div>
  );
}
