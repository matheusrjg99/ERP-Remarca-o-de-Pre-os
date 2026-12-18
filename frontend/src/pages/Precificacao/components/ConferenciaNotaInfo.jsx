import React, { useEffect, useState } from 'react';
import { CircleCheck, CircleDashed, X, ClipboardCheck, ArrowUpRight } from 'lucide-react';

const formatarDataHora = (valor) => {
  const [data, hora = ''] = String(valor || '').split(' ');
  const [a, m, d] = data.split('-');
  return d ? `${d}/${m}/${a}${hora ? ` às ${hora.slice(0, 5)}` : ''}` : String(valor || '');
};

/**
 * Status de conferência da nota carregada na Remarcação (módulo Conferência de Entradas).
 * Fica um selo pequeno acima da tabela; o clique abre o detalhamento.
 */
export default function ConferenciaNotaInfo({ dados, onAbrirNaConferencia }) {
  const [aberto, setAberto] = useState(false);
  const c = dados.conferencia;
  const nota = dados.numnota ? `NF ${dados.numnota}` : 'Nota';

  useEffect(() => {
    if (!aberto) return undefined;
    const fechar = (e) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [aberto]);

  return (
    <>
      <div className="-mt-4 mb-2 flex justify-end">
        <button
          onClick={() => setAberto(true)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            c
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
          }`}
          title="Ver detalhes da conferência"
        >
          {c ? <CircleCheck size={12} /> : <CircleDashed size={12} />}
          {nota} · {c ? 'Conferida' : 'Não conferida'}
        </button>
      </div>

      {aberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={() => setAberto(false)}>
          <div
            className="bg-[#18181b] border border-zinc-700 w-full max-w-md rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Conferência da nota"
          >
            <div className="px-5 py-3 border-b border-zinc-800 flex justify-between items-center bg-[#09090b] rounded-t-xl">
              <h2 className="text-zinc-200 text-sm font-medium flex items-center gap-2">
                <ClipboardCheck size={16} className="text-violet-400" /> Conferência da {nota.toLowerCase() === 'nota' ? 'nota' : nota}
              </h2>
              <button onClick={() => setAberto(false)} className="text-zinc-500 hover:text-rose-500 transition-colors" title="Fechar">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              {c ? (
                <>
                  <p className="flex items-center gap-2 text-emerald-300">
                    <CircleCheck size={16} /> Nota conferida
                  </p>
                  <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[13px]">
                    <dt className="text-zinc-500">Conferida por</dt>
                    <dd className="text-zinc-100">{c.usuario_nome || '—'}</dd>
                    <dt className="text-zinc-500">Data e hora</dt>
                    <dd className="text-zinc-100">{formatarDataHora(c.data_hora)}</dd>
                    <dt className="text-zinc-500">Observação</dt>
                    {/* min-w-0 + quebra em qualquer ponto: texto sem espaços não estoura o pop-up */}
                    <dd
                      className={`min-w-0 ${c.observacao
                        ? 'text-zinc-100 whitespace-pre-wrap [overflow-wrap:anywhere] max-h-48 overflow-y-auto custom-scrollbar pr-1'
                        : 'text-zinc-500'}`}
                    >
                      {c.observacao || 'Sem observação'}
                    </dd>
                  </dl>
                </>
              ) : (
                <p className="flex items-center gap-2 text-amber-300">
                  <CircleDashed size={16} /> Esta nota ainda não foi conferida.
                </p>
              )}
            </div>

            <div className="px-5 py-3 border-t border-zinc-800 flex justify-end gap-2">
              <button
                onClick={() => setAberto(false)}
                className="px-4 py-2 rounded text-xs font-medium text-zinc-400 border border-zinc-700 hover:bg-zinc-800 transition-colors"
              >
                Fechar
              </button>
              {onAbrirNaConferencia && (
                <button
                  onClick={() => onAbrirNaConferencia(dados.numord)}
                  className="px-4 py-2 rounded text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors inline-flex items-center gap-1.5"
                >
                  Abrir na Conferência de Entradas <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
