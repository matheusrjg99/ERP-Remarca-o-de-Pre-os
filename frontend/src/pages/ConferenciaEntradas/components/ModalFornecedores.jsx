import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { formatarMoeda, formatarPercentual, formatarValor } from '../utils/colunas';
import { BotaoPersonalizar, Seletor } from './ui';

const MESES = [6, 12, 24];

// O melhor fornecedor é o de menor último valor no critério escolhido
const CRITERIOS = {
  custo: { rotulo: 'Custo', chave: 'ultimo_custo', descricao: 'último custo na nota' },
  lista: { rotulo: 'Lista', chave: 'ultimo_lista', descricao: 'último preço de lista ÷ conversão' },
};

const valido = (v) => v !== null && v !== undefined && Number(v) > 0;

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

  // Ordena pelo critério (quem não tem valor vai para o fim) e acha o melhor
  const { linhas, melhor } = useMemo(() => {
    const ordenadas = [...fornecedores].sort((a, b) => {
      const va = valido(a[chave]) ? Number(a[chave]) : Infinity;
      const vb = valido(b[chave]) ? Number(b[chave]) : Infinity;
      return va - vb;
    });
    const valores = fornecedores.map((f) => f[chave]).filter(valido).map(Number);
    return { linhas: ordenadas, melhor: valores.length ? Math.min(...valores) : null };
  }, [fornecedores, chave]);

  const celula = (f, col, eMelhor) => {
    if (col.chave === 'fornecedor')
      return (
        <span className="inline-flex items-center gap-1.5">
          {eMelhor && <Trophy size={13} className="text-emerald-400 flex-shrink-0" aria-label="Melhor fornecedor" />}
          <span className={eMelhor ? 'text-zinc-100' : ''}>{f.fornecedor}</span>
        </span>
      );
    if (col.chave === chave && valido(f[chave])) {
      const acima = melhor && valido(f[chave]) ? (Number(f[chave]) / melhor - 1) * 100 : null;
      return (
        <>
          <span className={eMelhor ? 'text-emerald-400 font-medium' : 'text-zinc-200'}>{formatarMoeda(f[chave])}</span>
          {!eMelhor && acima > 0.005 && (
            <span className="block text-[10px] text-rose-400/80">+{formatarPercentual(acima)} vs. melhor</span>
          )}
        </>
      );
    }
    return formatarValor(f[col.chave], col.tipo);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Comparação de fornecedores"
        className="bg-[#18181b] border border-zinc-700 w-full max-w-5xl rounded-xl shadow-2xl flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-zinc-800 flex items-start gap-3 bg-[#09090b] rounded-t-xl">
          <div className="min-w-0 flex-1">
            <h2 className="text-zinc-200 text-sm font-medium">Comparação de fornecedores</h2>
            <p className="text-xs text-zinc-500 truncate" title={produto.descricao}>
              <span className="font-mono text-zinc-400">{produto.codpro}</span>
              {produto.descricao && <> · {produto.descricao}</>}
            </p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200 p-1 -m-1" aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-zinc-800 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Seletor
            rotulo="Comparar por"
            opcoes={Object.keys(CRITERIOS)}
            valor={criterio}
            onMudar={setCriterio}
            formatar={(o) => CRITERIOS[o].rotulo}
          />
          <Seletor rotulo="Últimos" opcoes={MESES} valor={meses} onMudar={onMudarMeses} sufixo="meses" />
          <div className="ml-auto">
            <BotaoPersonalizar onClick={onPersonalizar} />
          </div>
          <p className="basis-full text-[11px] text-zinc-500">
            Melhor fornecedor pelo {CRITERIOS[criterio].descricao}. Preços de lista e quantidades por unidade de estoque;
            custo como gravado na nota.
          </p>
        </div>

        <div className="overflow-auto">
          {!linhas.length ? (
            <p className="text-sm text-zinc-500 px-4 py-8 text-center">Nenhuma compra nos últimos {meses} meses.</p>
          ) : (
            <table className="w-full text-[13px] text-zinc-300 border-collapse">
              <thead className="bg-zinc-900 sticky top-0">
                <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {colunas.map((col, i) => (
                    <th
                      key={col.chave}
                      className={`${i === 0 ? 'px-4' : 'px-3'} py-2.5 border-b border-zinc-800 ${
                        col.alinhamento === 'right' ? 'text-right' : 'text-left'
                      } ${col.chave === chave ? 'text-zinc-300' : ''}`}
                    >
                      {col.rotulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map((f, idx) => {
                  const eMelhor = linhas.length > 1 && melhor !== null && valido(f[chave]) && Number(f[chave]) === melhor;
                  return (
                    <tr key={f.fornecedor} className={`border-b border-zinc-800/60 ${idx % 2 === 1 ? 'bg-zinc-900/30' : ''}`}>
                      {colunas.map((col, i) => (
                        <td
                          key={col.chave}
                          className={`${i === 0 ? 'px-4' : 'px-3'} py-2 ${col.alinhamento === 'right' ? 'text-right tabular-nums' : ''} ${
                            col.chave === 'fornecedor' ? 'max-w-[300px] truncate' : ''
                          }`}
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
      </div>
    </div>
  );
}
