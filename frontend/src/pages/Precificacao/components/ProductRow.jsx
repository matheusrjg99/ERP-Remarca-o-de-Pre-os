import React, { memo } from 'react';
import EditableCell from './EditableCell';
import { formatNum, formatData } from '../utils/calculations';
import { usePermissions } from '../../../hooks/usePermissions'; // Usando o hook genérico

const ProductRow = memo(function ProductRow({ produto, colunas, isSelected, onToggleCheck, onCellEdit, index, preferencias, podeEditarCelulas = true, onAbrirConferencia }) {
  const inputEstilo = "bg-transparent w-full outline-none hover:bg-zinc-800/50 focus:bg-zinc-700 focus:ring-1 focus:ring-blue-500 rounded px-1 transition-colors tabular-nums cursor-text border border-transparent hover:border-zinc-500 overflow-hidden text-ellipsis";
  
  // Usando o hook genérico de permissões
  const { can } = usePermissions();
  
  // Verifica se tem permissão de edição
  const temPermissaoEdicao = can('precificacao:editar');
  
  // Regra de Negócio:
  // - Visualização: Liberada para todos com acesso à tela (precificacao:consultar)
  // - Edição: Apenas para quem tem precificacao:editar
  const podeEditar = podeEditarCelulas && temPermissaoEdicao;

  return (
    <tr className={`group transition-colors ${isSelected ? 'bg-blue-900/10' : 'hover:bg-[#202024]'}`}>
      {colunas.map((col) => {
        const alignClass = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
        const baseCellClass = `py-2 px-2 overflow-hidden text-ellipsis ${alignClass}`;
        const val = produto[col.key];

        const pref = preferencias[col.key] || {};
        let activeBg = pref.bg;
        let activeText = pref.text;
        let activeSize = pref.size;

        if (pref.regras && pref.regras.length > 0) {
          for (let regra of pref.regras) {
            const targetKey = regra.colunaAlvo || col.key;
            const rawValue = produto[targetKey];
            
            const targetValue = (rawValue !== null && rawValue !== "" && !isNaN(rawValue)) ? Number(rawValue) : rawValue;
            const ruleValue = (regra.valor !== "" && !isNaN(regra.valor)) ? Number(regra.valor) : regra.valor;
            
            let match = false;

            if (typeof targetValue === 'number' && typeof ruleValue === 'number') {
                if (regra.operador === '>') match = targetValue > ruleValue;
                else if (regra.operador === '<') match = targetValue < ruleValue;
                else if (regra.operador === '>=') match = targetValue >= ruleValue;
                else if (regra.operador === '<=') match = targetValue <= ruleValue;
            }

            if (regra.operador === '=') {
                if (typeof targetValue === 'string' && typeof ruleValue === 'string') {
                    match = targetValue.toLowerCase() === ruleValue.toLowerCase();
                } else {
                    // eslint-disable-next-line eqeqeq
                    match = targetValue == ruleValue;
                }
            }

            if (match) {
              if (regra.bg) activeBg = regra.bg;
              if (regra.text) activeText = regra.text;
              if (regra.size) activeSize = regra.size;
              break; 
            }
          }
        }

        const customStyle = {
          backgroundColor: activeBg || undefined,
          color: activeText || undefined,
          fontSize: activeSize ? `${activeSize}px` : undefined,
          textAlign: col.key === 'descricao' ? 'left' : undefined,
        };

        switch (col.type) {
          case 'checkbox': 
            return <td key={col.key} style={customStyle} className={baseCellClass}>
              <input type="checkbox" checked={isSelected} onChange={() => onToggleCheck(produto.id)} className="w-3.5 h-3.5 rounded-sm border-zinc-700 bg-zinc-900 accent-blue-600 cursor-pointer" />
            </td>;
          
          case 'date': 
            return <td key={col.key} style={customStyle} className={`${baseCellClass} ${!activeText && 'text-zinc-500'}`}>
              {formatData(val)}
            </td>;
          
          case 'text': 
          {
            // Duplo clique no código ou na descrição abre o produto na Conferência de Entradas
            const abreConferencia = onAbrirConferencia && (col.key === 'id' || col.key === 'descricao');
            const dica = abreConferencia ? 'Duplo clique: ver entradas na Conferência de Entradas' : '';
            return <td
              key={col.key}
              style={customStyle}
              className={`${baseCellClass} ${!activeText && (col.key === 'id' ? 'font-mono text-zinc-400' : 'text-zinc-200 truncate')} ${abreConferencia ? 'cursor-pointer select-none hover:text-blue-300' : ''}`}
              title={col.key === 'descricao' ? (dica ? `${val}\n${dica}` : val) : dica}
              onDoubleClick={abreConferencia ? () => onAbrirConferencia(produto.id) : undefined}
            >
              {val}
            </td>;
          }
          
          case 'number':
          case 'currency': 
            return <td key={col.key} style={customStyle} className={`${baseCellClass} tabular-nums ${!activeText && 'text-zinc-400'}`}>
              {formatNum(val)}
            </td>;
          
          case 'percent':
          case 'percent-1': 
            // ICMS: alíquota (%) ou, sem pesquisa, ICMS-ST da nota em R$ por unidade
            if (col.key === 'icms' && produto.icmsTipo !== 'pct') {
              return <td
                key={col.key}
                style={customStyle}
                className={`${baseCellClass} tabular-nums ${!activeText && 'text-zinc-400'}`}
                title={produto.icmsTipo === 'valor' ? 'ICMS-ST da nota, em reais por unidade (sem alíquota na pesquisa)' : 'Sem ICMS'}
              >
                {produto.icmsTipo === 'valor' ? formatNum(val) : '-'}
              </td>;
            }
            return <td key={col.key} style={customStyle} className={`${baseCellClass} tabular-nums ${!activeText && 'text-zinc-400'}`}>
              {formatNum(val, 1)}%
            </td>;
          
          case 'editable-currency': 
            return <td key={col.key} style={customStyle} className={`py-1 px-1 text-center ${!activeText && 'text-zinc-300'}`}>
              {podeEditar ? (
                <EditableCell 
                  className={`${inputEstilo} text-center`} 
                  value={val} 
                  colunaKey={col.key} 
                  onChange={(newVal) => onCellEdit(index, col.key, newVal)} 
                />
              ) : (
                <span className="cursor-default">{formatNum(val)}</span>
              )}
            </td>;
          
          case 'editable-currency-highlight': 
            return <td key={col.key} style={customStyle} className={`py-1 px-1 text-center font-medium ${!activeText && 'text-blue-400'}`}>
              {podeEditar ? (
                <EditableCell 
                  className={`${inputEstilo} text-center text-blue-400`} 
                  value={val} 
                  colunaKey={col.key} 
                  onChange={(newVal) => onCellEdit(index, col.key, newVal)} 
                />
              ) : (
                <span className="cursor-default text-blue-400">{formatNum(val)}</span>
              )}
            </td>;
          
          case 'editable-percent-1': 
            return <td key={col.key} style={customStyle} className={`py-1 px-1 text-center ${!activeText && 'text-zinc-400'}`}>
              {podeEditar ? (
                <EditableCell 
                  className={`${inputEstilo} text-center`} 
                  value={val} 
                  colunaKey={col.key} 
                  isPercentage={true} 
                  decimals={1} 
                  onChange={(newVal) => onCellEdit(index, col.key, newVal)} 
                />
              ) : (
                <span className="cursor-default">{`${formatNum(val, 1)}%`}</span>
              )}
            </td>;
          
          case 'tag': 
            return <td key={col.key} style={customStyle} className={`${baseCellClass} tabular-nums`}>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide ${val < 0 ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                {val > 0 ? '+' : ''}{formatNum(val, 1)}%
              </span>
            </td>;
          
          default: 
            return <td key={col.key} style={customStyle} className={baseCellClass}>{val}</td>;
        }
      })}
    </tr>
  );
});

export default ProductRow;