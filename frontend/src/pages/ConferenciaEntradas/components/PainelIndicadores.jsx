import React from 'react';
import { formatarValor } from '../utils/colunas';
import { MAPA_INDICADORES, corDoIndicador } from '../utils/indicadores';
import { Kpi } from './ui';

/**
 * Cartões do painel de detalhamento, na ordem e com os nomes e cores do usuário.
 * @param painel 'nota' | 'produto'
 * @param config [{ chave, rotulo?, cor?, alto?, baixo? }]
 * @param ctx dados para calcular cada indicador
 * @param filtro / onFiltro só no painel da nota: clicar liga o filtro da tabela
 */
export default function PainelIndicadores({ painel, config, ctx, filtro, onFiltro }) {
  const mapa = MAPA_INDICADORES[painel];
  return (
    <div>
      <div data-indicadores={painel} className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        {config.map((cfg) => {
          const def = mapa[cfg.chave];
          if (!def) return null;
          const filtravel = onFiltro && def.filtro;
          return (
            <Kpi
              key={cfg.chave}
              rotulo={cfg.rotulo || def.rotulo}
              valor={formatarValor(def.valor(ctx), def.tipo)}
              detalhe={def.detalhe?.(ctx) || undefined}
              cor={corDoIndicador(def, cfg, ctx)}
              onClick={filtravel ? () => onFiltro(def.filtro) : undefined}
              ativo={filtravel && filtro === def.filtro}
              title={filtravel ? 'Clique para filtrar a tabela' : undefined}
            />
          );
        })}
      </div>
    </div>
  );
}
