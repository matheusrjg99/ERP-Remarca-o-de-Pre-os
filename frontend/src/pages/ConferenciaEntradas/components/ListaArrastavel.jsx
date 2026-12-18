import React, { useState } from 'react';
import { GripVertical } from 'lucide-react';

/**
 * Lista que se reordena arrastando. A linha é pega pela alça (ou por qualquer parte que não seja
 * campo ou botão), e uma linha azul mostra onde ela vai cair. Pelo teclado: foco na alça e
 * setas para cima/baixo.
 * @param chaves ordem atual (strings)
 * @param onReordenar(novaOrdem)
 * @param renderItem(chave, indice) conteúdo da linha, à direita da alça
 * @param renderExtra(chave) conteúdo opcional abaixo da linha (ex.: painel de cores aberto)
 */
export default function ListaArrastavel({ chaves, onReordenar, renderItem, renderExtra, rotuloDe = (k) => k }) {
  const [pegando, setPegando] = useState(null); // linha que pode ser arrastada agora
  const [arrastando, setArrastando] = useState(null);
  const [alvo, setAlvo] = useState(null); // { indice, depois }

  const mover = (de, para) => {
    if (de === para || para < 0 || para > chaves.length) return;
    const nova = [...chaves];
    const [item] = nova.splice(de, 1);
    nova.splice(de < para ? para - 1 : para, 0, item);
    onReordenar(nova);
  };

  const terminar = () => {
    setPegando(null);
    setArrastando(null);
    setAlvo(null);
  };

  return (
    <ul className="space-y-1" onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setAlvo(null)}>
      {chaves.map((chave, indice) => {
        const linhaAntes = alvo && arrastando !== null && alvo.indice === indice && !alvo.depois;
        const linhaDepois = alvo && arrastando !== null && alvo.indice === indice && alvo.depois;
        return (
          <li
            key={chave}
            data-chave={chave}
            draggable={pegando === chave}
            onMouseDown={(e) => {
              if (!e.target.closest('input, button, select, textarea, label')) setPegando(chave);
            }}
            onMouseUp={() => !arrastando && setPegando(null)}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', chave);
              setArrastando(chave);
            }}
            onDragOver={(e) => {
              if (arrastando === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              const r = e.currentTarget.getBoundingClientRect();
              const depois = e.clientY > r.top + r.height / 2;
              if (!alvo || alvo.indice !== indice || alvo.depois !== depois) setAlvo({ indice, depois });
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (arrastando !== null && alvo) mover(chaves.indexOf(arrastando), alvo.indice + (alvo.depois ? 1 : 0));
              terminar();
            }}
            onDragEnd={terminar}
            className={`relative rounded border bg-zinc-900/50 transition-colors ${
              arrastando === chave ? 'opacity-40 border-blue-500/50' : 'border-zinc-800 hover:border-zinc-700'
            }`}
          >
            {linhaAntes && <span className="absolute -top-[3px] left-0 right-0 h-[2px] rounded bg-blue-500" />}
            {linhaDepois && <span className="absolute -bottom-[3px] left-0 right-0 h-[2px] rounded bg-blue-500" />}
            <div className="flex items-center gap-2 pl-1 pr-3 py-1.5">
              <button
                type="button"
                className="p-1 text-zinc-600 hover:text-zinc-300 cursor-grab active:cursor-grabbing focus:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500/50 rounded"
                onMouseDown={() => setPegando(chave)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && indice > 0) {
                    e.preventDefault();
                    mover(indice, indice - 1);
                  } else if (e.key === 'ArrowDown' && indice < chaves.length - 1) {
                    e.preventDefault();
                    mover(indice, indice + 2);
                  }
                }}
                aria-label={`Arrastar ${rotuloDe(chave)} (ou setas para cima e para baixo)`}
                title="Arraste para mudar de lugar"
              >
                <GripVertical size={15} />
              </button>
              {renderItem(chave, indice)}
            </div>
            {renderExtra?.(chave)}
          </li>
        );
      })}
    </ul>
  );
}
