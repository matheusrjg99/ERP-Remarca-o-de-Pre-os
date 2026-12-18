import React from 'react';
import { TAMANHOS_FONTE } from '@/hooks/useTamanhoFonte';

/** A− / % / A+ da barra dos módulos */
export default function ControleFonte({ tamanho, onMudar }) {
  return (
    <div className="flex items-center bg-zinc-900 border border-zinc-800 p-1 rounded-md shadow-sm" role="group" aria-label="Tamanho da letra">
      <button
        onClick={() => onMudar(-1)}
        disabled={tamanho === TAMANHOS_FONTE[0]}
        className="w-8 py-1 rounded text-xs font-semibold text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent"
        aria-label="Diminuir a letra"
        title="Diminuir a letra"
      >
        A−
      </button>
      <button
        onClick={() => onMudar(0)}
        className="px-1.5 py-1 rounded text-[11px] tabular-nums text-zinc-500 hover:text-zinc-200 min-w-[44px]"
        title="Tamanho da letra (clique para voltar ao normal)"
      >
        {tamanho}%
      </button>
      <button
        onClick={() => onMudar(1)}
        disabled={tamanho === TAMANHOS_FONTE[TAMANHOS_FONTE.length - 1]}
        className="w-8 py-1 rounded text-base font-semibold leading-none text-zinc-300 hover:text-zinc-50 hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent"
        aria-label="Aumentar a letra"
        title="Aumentar a letra"
      >
        A+
      </button>
    </div>
  );
}
