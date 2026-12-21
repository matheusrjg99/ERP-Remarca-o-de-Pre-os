import React from 'react';
import { X, Package } from 'lucide-react';
import { BadgeDisponibilidade } from './ui';

export default function ModalSelecaoProduto({ produtos, cores, onSelect, onClose }) {
  if (!produtos?.length) return null;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#18181b] border border-zinc-700 w-full max-w-4xl rounded-xl shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-zinc-800 flex justify-between items-center bg-[#09090b] rounded-t-xl">
          <h2 className="text-zinc-200 text-sm font-medium flex items-center gap-2">
            <Package size={16} className="text-violet-400" />
            {produtos.length >= 50 ? 'Mais de 50 produtos encontrados (mostrando os 50 primeiros)' : `${produtos.length} produtos encontrados`}
          </h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-rose-500 transition-colors" title="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="p-2 overflow-y-auto max-h-[calc(65vh/var(--escala,1))] custom-scrollbar">
          <table className="w-full text-sm text-left text-zinc-300">
            <thead className="text-[10px] text-zinc-500 uppercase tracking-wider sticky top-0 bg-[#18181b]">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Descrição</th>
                <th className="p-3">Fornecedor</th>
                <th className="p-3">Disponibilidade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {produtos.map((p) => (
                <tr
                  key={p.codpro}
                  onClick={() => onSelect(String(p.codpro).trim())}
                  className="hover:bg-zinc-800/60 transition-colors cursor-pointer"
                >
                  <td className="p-3 font-mono text-blue-400/90">{p.codpro}</td>
                  <td className="p-3 text-zinc-100">{p.descricao}</td>
                  <td className="p-3 truncate max-w-[220px]" title={p.fornecedor}>{p.fornecedor || '—'}</td>
                  <td className="p-3"><BadgeDisponibilidade valor={p.disponibilidade} cores={cores} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
