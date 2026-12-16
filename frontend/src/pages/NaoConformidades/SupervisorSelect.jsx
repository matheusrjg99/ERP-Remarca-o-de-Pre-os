import React from 'react';
import { UserCheck } from 'lucide-react';

/**
 * Seleção do supervisor responsável.
 * Só é exibido quando o colaborador tem MAIS DE UM supervisor vinculado.
 * Com 0 ou 1 supervisor o lançamento segue normal (o backend resolve sozinho).
 */
export default function SupervisorSelect({ supervisores, value, onChange, tratarNome = (n) => n }) {
  if (!supervisores || supervisores.length <= 1) return null;

  return (
    <div className="flex flex-col gap-2 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-[10px] text-amber-400 font-black uppercase tracking-widest">
          <UserCheck size={14} /> Supervisor Responsável
        </label>
        <span className="text-[9px] text-zinc-500 font-bold">
          Colaborador possui {supervisores.length} supervisores
        </span>
      </div>
      <div className="bg-[#161618] rounded-2xl border border-amber-500/30 focus-within:border-amber-500/60 transition-all p-1">
        <select
          className="w-full bg-transparent p-3 text-sm font-medium text-white outline-none cursor-pointer appearance-none"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" className="bg-[#0f0f11]">Selecione o supervisor responsável...</option>
          {supervisores.map((s) => (
            <option key={s.responsavel_id} value={s.responsavel_id} className="bg-[#0f0f11]">
              {tratarNome(s.nome_responsavel)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
