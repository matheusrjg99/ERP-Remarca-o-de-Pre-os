import React from 'react';
import { useRecolhido } from '../utils/recolher';

/** Conteúdo que some (com animação de altura) enquanto a tabela está em foco */
export default function Recolhivel({ children, className = '' }) {
  const recolhido = useRecolhido();
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        recolhido ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
      } ${className}`}
      aria-hidden={recolhido}
      inert={recolhido}
    >
      {/* Aberto, não corta menus que saem do bloco (ex.: menu do usuário na barra) */}
      <div className={`min-h-0 ${recolhido ? 'overflow-hidden' : 'overflow-visible'}`}>{children}</div>
    </div>
  );
}
