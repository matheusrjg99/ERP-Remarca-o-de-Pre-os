import React, { useEffect, useMemo, useState } from 'react';
import { Receipt, Tag, Trophy, Users, X } from 'lucide-react';
import { formatarMoeda, formatarPercentual, formatarValor } from '../utils/colunas';
import { BotaoPersonalizar } from './ui';

const MESES = [6, 12, 24];

// O melhor fornecedor é o de menor último valor no critério escolhido
const CRITERIOS = {
  custo: {
    rotulo: 'Custo na nota',
    chave: 'ultimo_custo',
    icone: Receipt,
    explicacao: 'último custo gravado na nota de cada fornecedor',
    grupo: ['ultimo_custo', 'menor_custo', 'media_custo'],
  },
  lista: {
    rotulo: 'Preço de lista',
    chave: 'ultimo_lista',
    icone: Tag,
    explicacao: 'último preço de lista de cada fornecedor, dividido pela conversão',
    grupo: ['ultimo_lista', 'menor_lista', 'media_lista'],
  },
};

const valido = (v) => v !== null && v !== undefined && Number(v) > 0;
const grupoDa = (chave) => Object.keys(CRITERIOS).find((c) => CRITERIOS[c].grupo.includes(chave)) || null;

/** Melhor fornecedor de um critério: { fornecedor, valor } */
function melhorDe(fornecedores, chave) {
  return fornecedores
    .filter((f) => valido(f[chave]))
    .reduce((m, f) => (!m || Number(f[chave]) < m.valor ? { fornecedor: f.fornecedor, valor: Number(f[chave]) } : m), null);
}

function CartaoCriterio({ id, ativo, melhor, onEscolher }) {
  const c = CRITERIOS[id];
  const Icone = c.icone;
  return (
    <button
      onClick={() => onEscolher(id)}
      aria-pressed={ativo}
      className={`flex-1 min-w-[220px] text-left rounded-lg border px-4 py-3 transition-colors ${
        ativo
          ? 'border-blue-500/60 bg-blue-500/10 ring-1 ring-blue-500/30'
          : 'border-zinc-700 bg-zinc-800/40 hover:bg-zinc-800 hover:border-zinc-600'
      }`}
    >
      <span className="flex items-center gap-2 text-xs font-medium text-zinc-400">
        <Icone size={14} className={ativo ? 'text-blue-400' : 'text-zinc-500'} />
        Melhor {c.rotulo.toLowerCase()}
        {ativo && <span className="ml-auto text-[11px] text-blue-300">comparando por este</span>}
      </span>
      {melhor ? (
        <>
          <span className="block mt-1 text-xl font-semibold text-zinc-50 tabular-nums">{formatarMoeda(melhor.valor)}</span>
          <span className="block text-sm text-zinc-300 truncate" title={melhor.fornecedor}>{melhor.fornecedor}</span>
        </>
      ) : (
        <span className="block mt-1 text-sm text-zinc-500">Sem valores no período</span>
      )}
    </button>
  );
}

export default function ModalFornecedores({
  produto, fornecedores, meses, colunas, onMudarMeses, onPersonalizar, ignorarEsc, onClose,
}) {
  const [criterio, setCriterio] = useState('custo');
  const { chave } = CRITERIOS[criterio];

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !ignorarEsc && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [ignorarEsc, onClose]);

  const melhores = useMemo(
    () => Object.fromEntries(Object.keys(CRITERIOS).map((c) => [c, melhorDe(fornecedores, CRITERIOS[c].chave)])),
    [fornecedores],
  );
  const melhor = melhores[criterio]?.valor ?? null;

  // Ordena pelo critério; quem não tem valor vai para o fim
  const linhas = useMemo(
    () =>
      [...fornecedores].sort((a, b) => {
        const va = valido(a[chave]) ? Number(a[chave]) : Infinity;
        const vb = valido(b[chave]) ? Number(b[chave]) : Infinity;
        return va - vb;
      }),
    [fornecedores, chave],
  );

  // Faixa acima do cabeçalho agrupando as colunas vizinhas de custo e de lista
  const grupos = useMemo(() => {
    const faixas = [];
    colunas.forEach((col) => {
      const g = grupoDa(col.chave);
      const ultima = faixas[faixas.length - 1];
      if (ultima && ultima.grupo === g) ultima.tamanho += 1;
      else faixas.push({ grupo: g, tamanho: 1 });
    });
    return faixas;
  }, [colunas]);

  const celula = (f, col, eMelhor) => {
    if (col.chave === 'fornecedor')
      return (
        <span className="inline-flex items-center gap-2 min-w-0 max-w-full">
          {eMelhor ? (
            <Trophy size={15} className="text-emerald-400 flex-shrink-0" aria-label="Melhor fornecedor" />
          ) : (
            <span className="w-[15px] flex-shrink-0" />
          )}
          <span className={`truncate ${eMelhor ? 'text-zinc-50 font-medium' : ''}`}>{f.fornecedor}</span>
        </span>
      );
    if (col.chave === chave && valido(f[chave])) {
      const acima = melhor ? (Number(f[chave]) / melhor - 1) * 100 : null;
      return (
        <span className="inline-flex items-center justify-end gap-2">
          {!eMelhor && acima > 0.005 && (
            <span className="rounded px-1.5 py-0.5 text-[11px] font-medium bg-rose-500/10 text-rose-300" title="Acima do melhor">
              +{formatarPercentual(acima)}
            </span>
          )}
          <span className={eMelhor ? 'text-emerald-300 font-semibold' : 'text-zinc-50 font-medium'}>{formatarMoeda(f[chave])}</span>
        </span>
      );
    }
    return formatarValor(f[col.chave], col.tipo);
  };

  const pad = (i) => (i === 0 ? 'pl-5 pr-3' : 'px-3');

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Comparação de fornecedores"
        className="bg-[#1c1c20] border border-zinc-700 w-full max-w-5xl rounded-2xl shadow-2xl shadow-black/50 flex flex-col max-h-[calc(90vh/var(--escala,1))]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="px-5 pt-4 pb-3 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
            <Users size={18} className="text-blue-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-zinc-50 text-base font-semibold leading-tight">Comparação de fornecedores</h2>
            <p className="text-sm text-zinc-400 truncate" title={produto.descricao}>
              <span className="font-mono text-zinc-300">{produto.codpro}</span>
              {produto.descricao && <> · {produto.descricao}</>}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-md p-1.5"
            aria-label="Fechar"
            title="Fechar (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Escolha do critério: os dois cartões já mostram o melhor de cada um */}
        <div className="px-5 pb-4 flex flex-wrap gap-3">
          {Object.keys(CRITERIOS).map((id) => (
            <CartaoCriterio key={id} id={id} ativo={criterio === id} melhor={melhores[id]} onEscolher={setCriterio} />
          ))}
        </div>

        <div className="px-5 py-2.5 border-y border-zinc-700/70 bg-zinc-800/30 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-zinc-400 flex-1 min-w-[260px]">
            Ordenado pelo <span className="text-zinc-200">{CRITERIOS[criterio].explicacao}</span>, do menor para o maior.
          </p>
          <div className="flex items-center gap-1" role="group" aria-label="Período">
            {MESES.map((m) => (
              <button
                key={m}
                onClick={() => onMudarMeses(m)}
                aria-pressed={meses === m}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  meses === m ? 'bg-zinc-100 text-zinc-900 border-zinc-100' : 'text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                }`}
              >
                {m} meses
              </button>
            ))}
          </div>
          <BotaoPersonalizar onClick={onPersonalizar} />
        </div>

        {/* Tabela */}
        <div className="overflow-auto custom-scrollbar">
          {!linhas.length ? (
            <p className="text-sm text-zinc-400 px-5 py-10 text-center">Nenhuma compra nos últimos {meses} meses.</p>
          ) : (
            <table className="w-full text-sm text-zinc-200 border-collapse">
              <thead className="sticky top-0 bg-[#1c1c20] z-10">
                {grupos.some((g) => g.grupo) && (
                  <tr className="text-[11px] text-zinc-400">
                    {grupos.map((g, i) => (
                      <th key={i} colSpan={g.tamanho} className="px-3 pt-3 pb-1 text-center font-medium">
                        {g.grupo && (
                          <span
                            className={`block border-b pb-1 ${
                              g.grupo === criterio ? 'border-blue-500/60 text-blue-300' : 'border-zinc-700'
                            }`}
                          >
                            {CRITERIOS[g.grupo].rotulo}
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                )}
                <tr className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                  {colunas.map((col, i) => (
                    <th
                      key={col.chave}
                      className={`${pad(i)} py-2.5 border-b border-zinc-700 ${col.alinhamento === 'right' ? 'text-right' : 'text-left'} ${
                        col.chave === chave ? 'text-zinc-100' : ''
                      }`}
                    >
                      {col.rotulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map((f) => {
                  const eMelhor = linhas.length > 1 && melhor !== null && valido(f[chave]) && Number(f[chave]) === melhor;
                  return (
                    <tr
                      key={f.fornecedor}
                      className={`border-b border-zinc-800 ${eMelhor ? 'bg-emerald-500/[0.07]' : 'hover:bg-zinc-800/40'}`}
                    >
                      {colunas.map((col, i) => (
                        <td
                          key={col.chave}
                          className={`${pad(i)} py-3 ${col.alinhamento === 'right' ? 'text-right tabular-nums' : ''} ${
                            col.chave === 'fornecedor' ? 'max-w-[320px]' : ''
                          } ${grupoDa(col.chave) && grupoDa(col.chave) !== criterio ? 'text-zinc-400' : ''}`}
                          title={col.chave === 'fornecedor' ? f.fornecedor : undefined}
                        >
                          {celula(f, col, eMelhor)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-3 border-t border-zinc-700/70 flex items-center gap-3 text-xs text-zinc-500">
          <span className="flex-1">Preços de lista e quantidades por unidade de estoque. Custo como gravado na nota.</span>
          <button onClick={onClose} className="px-4 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-900 text-sm font-medium">
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
