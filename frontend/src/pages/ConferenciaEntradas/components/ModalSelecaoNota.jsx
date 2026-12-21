import React from 'react';
import { X, FileText } from 'lucide-react';
import { formatarValor } from '../utils/colunas';

export default function ModalSelecaoNota({ notas, onSelect, onClose }) {
  if (!notas?.length) return null;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#18181b] border border-zinc-700 w-full max-w-3xl rounded-xl shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-zinc-800 flex justify-between items-center bg-[#09090b] rounded-t-xl">
          <h2 className="text-zinc-200 text-sm font-medium flex items-center gap-2">
            <FileText size={16} className="text-blue-500" />
            Foram encontradas {notas.length} notas com esse número. Qual você deseja?
          </h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-rose-500 transition-colors" title="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto max-h-[calc(60vh/var(--escala,1))] custom-scrollbar">
          <table className="w-full text-sm text-left text-zinc-300">
            <thead className="text-[10px] text-zinc-500 uppercase tracking-wider bg-zinc-900/50">
              <tr>
                <th className="p-3">Ordem</th>
                <th className="p-3">Nota</th>
                <th className="p-3">Chegada</th>
                <th className="p-3">Fornecedor</th>
                <th className="p-3 text-right">Valor</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {notas.map((n) => (
                <tr
                  key={n.numord}
                  className="hover:bg-zinc-800/50 transition-colors cursor-pointer"
                  onDoubleClick={() => onSelect(n.numord)}
                >
                  <td className="p-3 font-mono text-zinc-400">{n.numord}</td>
                  <td className="p-3 font-mono">{n.numnota}</td>
                  <td className="p-3 text-zinc-500">{String(n.data || '—').replace(/^(\d{2}\/\d{2}\/)\d{2}(\d{2})$/, '$1$2')}</td>
                  <td className="p-3 truncate max-w-[240px]" title={n.fornecedor}>{n.fornecedor || '—'}</td>
                  <td className="p-3 text-right tabular-nums">{formatarValor(n.valor_total, 'moeda')}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => onSelect(n.numord)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-xs font-medium transition-colors"
                    >
                      Selecionar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
