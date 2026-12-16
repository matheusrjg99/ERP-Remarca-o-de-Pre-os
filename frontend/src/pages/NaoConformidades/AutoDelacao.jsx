import React, { useEffect, useState } from 'react';
import { Save, User, FileText, Calendar, ShieldCheck } from 'lucide-react';
import Can from '../../components/Can';
import SupervisorSelect from './SupervisorSelect';
import { nonConformitiesService } from '@/services';
import { error as logError } from '@/utils/logger';

/**
 * Auto-delação: o próprio colaborador declara o erro.
 * O desconto usa o "% Auto-delação" configurado (menor que o normal).
 */
export default function AutoDelacao({ aoSalvar }) {
  const [contexto, setContexto] = useState(null);
  const [erroContexto, setErroContexto] = useState('');
  const [descricao, setDescricao] = useState('');
  const [dataOcorrencia, setDataOcorrencia] = useState('');
  const [responsavelId, setResponsavelId] = useState('');
  const [loading, setLoading] = useState(false);

  const tratarNome = (n) => {
    if (!n) return '';
    return n.toLowerCase().split(' ').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  };

  useEffect(() => {
    nonConformitiesService.getAutoDelacaoContexto()
      .then(setContexto)
      .catch((err) => {
        logError("Erro ao carregar auto-delação:", err);
        setErroContexto(err?.response?.data?.detail || 'Não foi possível carregar seus dados.');
      });
  }, []);

  const supervisores = contexto?.supervisores || [];
  const precisaSupervisor = supervisores.length > 1;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!descricao.trim()) return alert("A descrição é obrigatória.");
    if (precisaSupervisor && !responsavelId) return alert("Selecione o supervisor responsável.");

    setLoading(true);
    try {
      await nonConformitiesService.createAutoDelacao({
        descricao,
        data_ocorrencia: dataOcorrencia ? new Date(dataOcorrencia).toISOString() : new Date().toISOString(),
        responsavel_id: precisaSupervisor ? parseInt(responsavelId) : null
      });
      setDescricao('');
      setDataOcorrencia('');
      setResponsavelId('');
      alert("Auto-delação registrada. Obrigado por declarar o erro!");
      if (aoSalvar) aoSalvar();
    } catch (err) {
      logError("Erro ao registrar auto-delação:", err);
      alert(err?.response?.data?.detail || "Falha ao registrar auto-delação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Can permission="nc:autodelatar" fallback={null}>
      <div className="max-w-2xl mx-auto pt-6 animate-in fade-in duration-300">
        <div className="bg-[#0f0f11] border border-white/10 w-full rounded-[32px] overflow-hidden shadow-2xl flex flex-col">

          {/* CABEÇALHO */}
          <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-400" />
                <h3 className="text-lg font-black text-white tracking-tighter uppercase italic">Auto-delação</h3>
              </div>
              <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">
                Declare seu erro e tenha desconto reduzido
              </span>
            </div>
          </div>

          {erroContexto ? (
            <div className="p-10 text-center text-sm text-zinc-400">{erroContexto}</div>
          ) : !contexto ? (
            <div className="p-10 text-center text-zinc-500 text-xs font-black uppercase tracking-widest animate-pulse">Carregando...</div>
          ) : (
            <>
              <div className="p-8 flex flex-col gap-6 bg-black/20">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Colaborador (fixo: usuário logado) */}
                  <div className="flex flex-col gap-2">
                    <label className="flex items-center gap-2 text-[10px] text-emerald-400 font-black uppercase tracking-widest">
                      <User size={14} /> Colaborador
                    </label>
                    <div className="bg-[#161618] rounded-2xl border border-white/10 p-4">
                      <span className="text-sm font-medium text-zinc-300">{tratarNome(contexto.nome_colaborador)}</span>
                    </div>
                  </div>

                  {/* Data */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-[10px] text-emerald-400 font-black uppercase tracking-widest">
                        <Calendar size={14} /> Data da Ocorrência
                      </label>
                      <span className="text-[9px] text-zinc-500 font-bold">Opcional</span>
                    </div>
                    <div className="bg-[#161618] rounded-2xl border border-white/10 focus-within:border-emerald-500/40 transition-all p-1">
                      <input
                        type="date"
                        className="w-full bg-transparent p-3 text-sm font-medium text-white outline-none css-invert-calendar opacity-90 focus:opacity-100 transition-opacity"
                        value={dataOcorrencia}
                        onChange={e => setDataOcorrencia(e.target.value)}
                        max={new Date().toISOString().split('T')[0]}
                      />
                    </div>
                  </div>
                </div>

                <SupervisorSelect
                  supervisores={supervisores}
                  value={responsavelId}
                  onChange={setResponsavelId}
                  tratarNome={tratarNome}
                />

                {/* Descrição */}
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 text-[10px] text-emerald-400 font-black uppercase tracking-widest">
                    <FileText size={14} /> O que aconteceu?
                  </label>
                  <div className="bg-[#161618] rounded-2xl border border-white/10 focus-within:border-emerald-500/40 transition-all p-1">
                    <textarea
                      className="w-full bg-transparent p-3 text-sm text-white outline-none resize-none min-h-[140px] custom-scrollbar placeholder:text-zinc-500"
                      placeholder="Descreva o erro que você cometeu..."
                      value={descricao}
                      onChange={e => setDescricao(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-white/5 bg-[#0a0a0c] flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={loading || !descricao.trim() || (precisaSupervisor && !responsavelId)}
                  className="bg-emerald-600 text-white px-8 py-3.5 rounded-xl hover:bg-emerald-700 active:scale-95 transition-all flex items-center justify-center gap-2 font-black text-[11px] uppercase tracking-widest disabled:opacity-20 shadow-lg shadow-emerald-600/20"
                >
                  {loading ? "Processando..." : <><Save size={16} /> Declarar Erro</>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Can>
  );
}
