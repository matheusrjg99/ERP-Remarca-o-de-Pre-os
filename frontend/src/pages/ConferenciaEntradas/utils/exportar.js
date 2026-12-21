/**
 * Exportação da Conferência de Entradas (CSV e PDF via impressão do navegador)
 * Módulo puro - sem dependências de React ou serviços.
 */
import { formatarValor } from './colunas';

const escaparHtml = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Valor para planilha: números com vírgula decimal, sem símbolo de moeda */
function valorCsv(valor, tipo) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (['moeda', 'num', 'inteiro', 'pct', 'pct_diff', 'pct_custo', 'icms'].includes(tipo)) {
    const n = Number(valor);
    return Number.isFinite(n) ? n.toFixed(tipo === 'inteiro' ? 0 : 2).replace('.', ',') : '';
  }
  if (tipo === 'data') return formatarValor(valor, 'data');
  return String(valor);
}

const celulaCsv = (texto) => (/[;"\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto);

/**
 * Baixa um CSV separado por ';' (padrão do Excel em pt-BR), com BOM para acentos.
 * @param {string} nomeArquivo
 * @param {{chave:string, rotulo:string, tipo:string}[]} colunas
 * @param {object[]} linhas
 */
export function exportarCsv(nomeArquivo, colunas, linhas) {
  const cabecalho = colunas.map((c) => celulaCsv(c.rotulo)).join(';');
  const corpo = linhas.map((l) => colunas.map((c) => celulaCsv(valorCsv(l[c.chave], c.tipo))).join(';'));
  const blob = new Blob(['\uFEFF' + [cabecalho, ...corpo].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo.endsWith('.csv') ? nomeArquivo : `${nomeArquivo}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Abre uma página de impressão (salvar como PDF pelo navegador).
 * @param {object} opcoes
 * @param {string} opcoes.titulo
 * @param {string} [opcoes.subtitulo]
 * @param {{rotulo:string, valor:string}[]} [opcoes.resumo] - indicadores do topo
 * @param {{chave:string, rotulo:string, tipo:string, alinhamento?:string}[]} opcoes.colunas
 * @param {object[]} opcoes.linhas
 * @returns {boolean} false se o navegador bloqueou a janela
 */
export function exportarPdf({ titulo, subtitulo = '', resumo = [], colunas, linhas }) {
  const emissao = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const usuario = localStorage.getItem('nome_usuario') || localStorage.getItem('usuario') || '';
  const alinhar = (c) => (c.alinhamento === 'right' ? 'right' : c.alinhamento === 'center' ? 'center' : 'left');

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${escaparHtml(titulo)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #111; font-size: 10px; padding: 28px; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; }
  h1 { font-size: 17px; letter-spacing: -0.2px; }
  .sub { color: #555; margin-top: 3px; font-size: 11px; }
  .meta { text-align: right; color: #555; font-size: 9px; line-height: 1.5; }
  .marca { font-weight: 700; color: #111; letter-spacing: 1px; text-transform: uppercase; }
  .resumo { display: flex; gap: 22px; margin-bottom: 14px; flex-wrap: wrap; }
  .resumo div span { display: block; font-size: 8px; text-transform: uppercase; letter-spacing: 0.8px; color: #666; }
  .resumo div strong { font-size: 13px; }
  table { width: 100%; border-collapse: collapse; }
  th { font-size: 8px; text-transform: uppercase; letter-spacing: 0.6px; color: #444; border-bottom: 1px solid #111; padding: 5px 6px; white-space: nowrap; }
  td { padding: 4px 6px; border-bottom: 1px solid #ddd; white-space: nowrap; }
  tr:nth-child(even) td { background: #f6f6f6; }
  td.num { font-variant-numeric: tabular-nums; }
  footer { margin-top: 12px; color: #777; font-size: 8px; }
  .acoes { position: fixed; top: 14px; right: 14px; }
  .acoes button { background: #111; color: #fff; border: 0; padding: 8px 14px; border-radius: 4px; cursor: pointer; font-size: 11px; }
  @page { size: A4 landscape; margin: 10mm; }
  @media print { body { padding: 0; } .acoes { display: none; } tr { page-break-inside: avoid; }
    td, tr:nth-child(even) td { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>
<div class="acoes"><button onclick="window.print()">Imprimir / Salvar PDF</button></div>
<header>
  <div><h1>${escaparHtml(titulo)}</h1>${subtitulo ? `<p class="sub">${escaparHtml(subtitulo)}</p>` : ''}</div>
  <div class="meta"><div class="marca">Sophon · Conferência de Entradas</div>Emitido em ${escaparHtml(emissao)}${usuario ? `<br>por ${escaparHtml(usuario)}` : ''}</div>
</header>
${resumo.length ? `<section class="resumo">${resumo.map((r) => `<div><span>${escaparHtml(r.rotulo)}</span><strong>${escaparHtml(r.valor)}</strong></div>`).join('')}</section>` : ''}
<table>
  <thead><tr>${colunas.map((c) => `<th style="text-align:${alinhar(c)}">${escaparHtml(c.rotulo)}</th>`).join('')}</tr></thead>
  <tbody>${linhas
    .map(
      (l) =>
        `<tr>${colunas
          .map((c) => {
            const num = ['moeda', 'num', 'inteiro', 'pct', 'pct_diff', 'pct_custo', 'icms'].includes(c.tipo);
            return `<td class="${num ? 'num' : ''}" style="text-align:${alinhar(c)}">${escaparHtml(formatarValor(l[c.chave], c.tipo === 'status' ? 'texto' : c.tipo, l))}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('')}</tbody>
</table>
<footer>${linhas.length} ${linhas.length === 1 ? 'linha' : 'linhas'}</footer>
</body></html>`;

  const janela = window.open('', '_blank');
  if (!janela) return false;
  janela.document.write(html);
  janela.document.close();
  return true;
}
