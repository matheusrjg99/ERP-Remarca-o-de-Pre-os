import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';

/** Botão "Exportar" com opções CSV e PDF */
export default function MenuExportar({ onCsv, onPdf, desabilitado }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!aberto) return undefined;
    const fechar = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAberto(false);
    };
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); // o Esc fecha só o menu, sem voltar de tela
      setAberto(false);
    };
    document.addEventListener('mousedown', fechar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fechar);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const opcao = (Icone, rotulo, detalhe, acao) => (
    <button
      onClick={() => {
        setAberto(false);
        acao();
      }}
      className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-zinc-800/70 transition-colors"
    >
      <Icone size={15} className="text-zinc-400 mt-0.5" />
      <span>
        <span className="block text-xs text-zinc-200">{rotulo}</span>
        <span className="block text-[10px] text-zinc-500">{detalhe}</span>
      </span>
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setAberto((a) => !a)}
        disabled={desabilitado}
        aria-expanded={aberto}
        className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 disabled:opacity-40 text-xs flex items-center gap-1.5 transition-colors"
      >
        <Download size={14} /> Exportar
      </button>
      {aberto && (
        <div className="absolute right-0 mt-1 w-56 bg-[#18181b] border border-zinc-700 rounded-lg shadow-2xl py-1 z-30">
          {opcao(FileSpreadsheet, 'Planilha (CSV)', 'Abre no Excel, com o que está na tela', onCsv)}
          {opcao(Printer, 'PDF / Impressão', 'Relatório para imprimir ou salvar', onPdf)}
        </div>
      )}
    </div>
  );
}
