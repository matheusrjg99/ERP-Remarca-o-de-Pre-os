import React, { useState } from 'react';
import { X, ChevronUp, ChevronDown, Columns3, Palette, RotateCcw, BellRing } from 'lucide-react';
import {
  CORES_PADRAO, DISPONIBILIDADES, LIMITE_AUMENTO_LISTA_PADRAO, TABELAS, TAMANHO_MAXIMO_ROTULO,
} from '../utils/colunas';
import { normalizarRotulos } from '../utils/preferencias';

const SUGESTOES = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#71717a'];
const IDS_TABELAS = Object.keys(TABELAS);

/** Estado editável de uma tabela: ordem completa (visíveis primeiro), visíveis e nomes */
function estadoInicial(config, tabela) {
  const todas = TABELAS[tabela].colunas.map((c) => c.chave);
  return {
    ordem: [...config.visiveis, ...todas.filter((c) => !config.visiveis.includes(c))],
    visiveis: new Set(config.visiveis),
    rotulos: { ...(config.rotulos || {}) },
  };
}

/**
 * @param configAtual { nota|produto|fornecedores|recentes: { visiveis, rotulos } }
 * @param tabelaInicial tabela aberta ao entrar na aba Colunas
 * onSalvar(config, cores, limite) — config no mesmo formato de configAtual
 */
export default function ModalPersonalizar({ configAtual, tabelaInicial = 'nota', coresAtuais, limiteAtual, onSalvar, onClose }) {
  const [aba, setAba] = useState('colunas');
  const [tabela, setTabela] = useState(tabelaInicial);
  const [config, setConfig] = useState(() =>
    Object.fromEntries(IDS_TABELAS.map((t) => [t, estadoInicial(configAtual[t], t)])),
  );
  const atual = config[tabela];
  const definicao = Object.fromEntries(TABELAS[tabela].colunas.map((c) => [c.chave, c]));
  const mudarAtual = (fn) => setConfig((c) => ({ ...c, [tabela]: fn(c[tabela]) }));

  const renomear = (chave, nome) =>
    mudarAtual((t) => ({ ...t, rotulos: { ...t.rotulos, [chave]: nome.slice(0, TAMANHO_MAXIMO_ROTULO) } }));
  const [cores, setCores] = useState(() => ({ ...CORES_PADRAO, ...coresAtuais }));
  const [limite, setLimite] = useState(String(limiteAtual ?? LIMITE_AUMENTO_LISTA_PADRAO).replace('.', ','));
  const limiteNumero = Number(String(limite).replace(',', '.'));
  const limiteValido = limite !== '' && Number.isFinite(limiteNumero) && limiteNumero >= 0 && limiteNumero <= 1000;

  const alternar = (chave) =>
    mudarAtual((t) => {
      const visiveis = new Set(t.visiveis);
      if (visiveis.has(chave)) visiveis.delete(chave);
      else visiveis.add(chave);
      return { ...t, visiveis };
    });

  const mover = (idx, delta) =>
    mudarAtual((t) => {
      const destino = idx + delta;
      if (destino < 0 || destino >= t.ordem.length) return t;
      const ordem = [...t.ordem];
      [ordem[idx], ordem[destino]] = [ordem[destino], ordem[idx]];
      return { ...t, ordem };
    });

  const restaurar = () => {
    if (aba === 'colunas') {
      // Só a tabela que está aberta
      const todas = TABELAS[tabela].colunas.map((c) => c.chave);
      mudarAtual(() => ({ ordem: [...todas], visiveis: new Set(todas), rotulos: {} }));
    } else if (aba === 'cores') {
      setCores({ ...CORES_PADRAO });
    } else {
      setLimite(String(LIMITE_AUMENTO_LISTA_PADRAO));
    }
  };

  const salvar = () => {
    if (!limiteValido) {
      setAba('alertas');
      return;
    }
    const resultado = Object.fromEntries(
      IDS_TABELAS.map((t) => {
        const { ordem, visiveis, rotulos } = config[t];
        const lista = ordem.filter((c) => visiveis.has(c));
        return [t, { visiveis: lista.length ? lista : [...ordem], rotulos: normalizarRotulos(rotulos, t) }];
      }),
    );
    onSalvar(resultado, cores, limiteNumero);
  };

  const abaBtn = (id, Icone, rotulo) => (
    <button
      onClick={() => setAba(id)}
      className={`px-4 py-1.5 flex items-center gap-2 rounded text-xs font-medium transition-all ${
        aba === id ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      <Icone size={14} /> {rotulo}
    </button>
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#18181b] border border-zinc-700 w-full max-w-lg rounded-xl shadow-2xl flex flex-col max-h-[calc(85vh/var(--escala,1))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-zinc-800 flex justify-between items-center bg-[#09090b] rounded-t-xl">
          <h2 className="text-zinc-200 text-sm font-medium">Personalizar</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-rose-500 transition-colors" title="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="inline-flex bg-zinc-900 border border-zinc-800 p-1 rounded-md">
            {abaBtn('colunas', Columns3, 'Colunas')}
            {abaBtn('cores', Palette, 'Cores')}
            {abaBtn('alertas', BellRing, 'Alertas')}
          </div>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
          {aba === 'colunas' ? (
            <>
              <div className="flex flex-wrap gap-1 mb-3">
                {IDS_TABELAS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTabela(t)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      tabela === t
                        ? 'bg-blue-500/15 border-blue-500/40 text-blue-200'
                        : 'border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {TABELAS[t].titulo}
                  </button>
                ))}
              </div>
              <p className="text-xs text-zinc-500 mb-3">
                Marque as colunas que quer ver, mude a ordem com as setas e, se quiser, dê outro nome a cada uma.
                Em branco, fica o nome padrão.
              </p>
              <ul className="space-y-1">
                {atual.ordem.map((chave, idx) => {
                  const padrao = definicao[chave].rotulo;
                  const visivel = atual.visiveis.has(chave);
                  return (
                    <li
                      key={chave}
                      className="flex items-center gap-3 px-3 py-2 rounded border border-zinc-800 bg-zinc-900/50 hover:border-zinc-700"
                    >
                      <input
                        type="checkbox"
                        checked={visivel}
                        onChange={() => alternar(chave)}
                        className="accent-blue-600 w-4 h-4 cursor-pointer"
                        aria-label={`Mostrar a coluna ${padrao}`}
                      />
                      <input
                        value={atual.rotulos[chave] ?? ''}
                        onChange={(e) => renomear(chave, e.target.value)}
                        placeholder={padrao}
                        aria-label={`Nome da coluna ${padrao}`}
                        title={`Nome padrão: ${padrao}`}
                        className={`flex-1 min-w-0 bg-transparent border border-transparent hover:border-zinc-700 focus:border-blue-500/60 focus:bg-zinc-900 rounded px-2 py-0.5 text-sm outline-none placeholder:text-inherit ${
                          visivel ? 'text-zinc-200' : 'text-zinc-500'
                        }`}
                      />
                      <button
                        onClick={() => mover(idx, -1)}
                        disabled={idx === 0}
                        className="text-zinc-500 hover:text-zinc-200 disabled:opacity-20"
                        title="Mover para cima"
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        onClick={() => mover(idx, 1)}
                        disabled={idx === atual.ordem.length - 1}
                        className="text-zinc-500 hover:text-zinc-200 disabled:opacity-20"
                        title="Mover para baixo"
                      >
                        <ChevronDown size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : aba === 'alertas' ? (
            <div className="space-y-3">
              <label htmlFor="limite-aumento" className="block text-sm text-zinc-200">Alerta de aumento de custo</label>
              <p className="text-xs text-zinc-500 leading-relaxed">
                O item é sinalizado quando o preço de lista desta nota passa do preço da compra anterior
                do mesmo produto em mais que este percentual.
              </p>
              <div className="flex items-center gap-2">
                <input
                  id="limite-aumento"
                  inputMode="decimal"
                  value={limite}
                  onChange={(e) => setLimite(e.target.value)}
                  className={`w-24 bg-zinc-900 border rounded-md px-3 py-2 text-sm text-zinc-100 text-right tabular-nums focus:outline-none ${
                    limiteValido ? 'border-zinc-800 focus:border-blue-500/60' : 'border-rose-500/60'
                  }`}
                />
                <span className="text-sm text-zinc-400">%</span>
              </div>
              {!limiteValido && <p className="text-xs text-rose-400">Informe um número entre 0 e 1000.</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-zinc-500">
                A linha do item recebe a cor da sua disponibilidade. Sem cor, a tabela usa a zebra padrão.
              </p>
              {DISPONIBILIDADES.map(({ chave, rotulo }) => (
                <div key={chave} className="flex items-center gap-3 px-3 py-2 rounded border border-zinc-800 bg-zinc-900/50">
                  <span
                    className="w-4 h-4 rounded-sm border border-zinc-700 flex-shrink-0"
                    style={{ backgroundColor: cores[chave] || 'transparent' }}
                  />
                  <span className="flex-1 text-sm text-zinc-200">{rotulo}</span>
                  <div className="flex items-center gap-1">
                    {SUGESTOES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setCores((c) => ({ ...c, [chave]: s }))}
                        className={`w-4 h-4 rounded-sm transition-transform hover:scale-125 ${
                          cores[chave] === s ? 'ring-2 ring-white/70' : ''
                        }`}
                        style={{ backgroundColor: s }}
                        title={s}
                      />
                    ))}
                    <input
                      type="color"
                      value={cores[chave] || '#3b82f6'}
                      onChange={(e) => setCores((c) => ({ ...c, [chave]: e.target.value }))}
                      className="w-6 h-6 ml-1 bg-transparent border-0 cursor-pointer"
                      title="Outra cor"
                    />
                    <button
                      onClick={() => setCores((c) => ({ ...c, [chave]: '' }))}
                      className="ml-1 text-[10px] uppercase tracking-wider text-zinc-500 hover:text-zinc-200"
                      title="Sem cor"
                    >
                      Limpar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-zinc-800 flex items-center justify-between">
          <button
            onClick={restaurar}
            className="flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            <RotateCcw size={14} /> {aba === 'colunas' ? 'Restaurar esta tabela' : 'Restaurar padrão'}
          </button>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded text-xs font-medium text-zinc-400 border border-zinc-700 hover:bg-zinc-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={salvar}
              className="px-4 py-2 rounded text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
