import React, { useState } from 'react';
import { X, Columns3, Palette, RotateCcw, BellRing, LayoutGrid, ChevronDown } from 'lucide-react';
import {
  CORES_PADRAO, DISPONIBILIDADES, LIMITE_AUMENTO_LISTA_PADRAO, TABELAS, TAMANHO_MAXIMO_ROTULO,
} from '../utils/colunas';
import { normalizarRotulos } from '../utils/preferencias';
import {
  CATALOGO, COR, CORES_SUGERIDAS, INDICADORES_PADRAO, MAPA_INDICADORES, PAINEIS, temRegraDeCor,
} from '../utils/indicadores';
import ListaArrastavel from './ListaArrastavel';

const SUGESTOES = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#71717a'];
const IDS_TABELAS = Object.keys(TABELAS);
const IDS_PAINEIS = Object.keys(PAINEIS);

/** Estado editável de uma tabela: ordem completa (visíveis primeiro), visíveis e nomes */
function estadoTabela(config, tabela) {
  const todas = TABELAS[tabela].colunas.map((c) => c.chave);
  return {
    ordem: [...config.visiveis, ...todas.filter((c) => !config.visiveis.includes(c))],
    visiveis: new Set(config.visiveis),
    rotulos: { ...(config.rotulos || {}) },
  };
}

const regraEditavel = (r, corPadrao) =>
  r ? { ativo: true, limite: String(r.limite).replace('.', ','), cor: r.cor } : { ativo: false, limite: '', cor: corPadrao };

/** Estado editável de um painel: ordem completa (visíveis primeiro), visíveis e a configuração de cada indicador */
function estadoPainel(lista, painel) {
  const todas = CATALOGO[painel].map((i) => i.chave);
  const visiveis = lista.map((i) => i.chave);
  const porChave = Object.fromEntries(lista.map((i) => [i.chave, i]));
  return {
    ordem: [...visiveis, ...todas.filter((c) => !visiveis.includes(c))],
    visiveis: new Set(visiveis),
    cfg: Object.fromEntries(
      todas.map((k) => {
        const i = porChave[k] || {};
        return [k, {
          rotulo: i.rotulo || '',
          cor: i.cor || '',
          alto: regraEditavel(i.alto, COR.verde),
          baixo: regraEditavel(i.baixo, COR.vermelho),
        }];
      }),
    ),
  };
}

const numeroDe = (texto) => Number(String(texto).trim().replace(',', '.'));
const limiteInvalido = (r) => r.ativo && (String(r.limite).trim() === '' || !Number.isFinite(numeroDe(r.limite)));

function SeletorCor({ valor, onMudar, permitirPadrao, rotulo }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={rotulo}>
      {CORES_SUGERIDAS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onMudar(s)}
          className={`w-4 h-4 rounded-sm transition-transform hover:scale-125 ${valor === s ? 'ring-2 ring-white/70' : ''}`}
          style={{ backgroundColor: s }}
          title={s}
          aria-label={`${rotulo}: ${s}`}
        />
      ))}
      <input
        type="color"
        value={valor || COR.neutro}
        onChange={(e) => onMudar(e.target.value)}
        className="w-6 h-6 ml-1 bg-transparent border-0 cursor-pointer"
        title="Outra cor"
        aria-label={`${rotulo}: outra cor`}
      />
      {permitirPadrao && (
        <button
          type="button"
          onClick={() => onMudar('')}
          className={`ml-1 text-[10px] uppercase tracking-wider ${valor ? 'text-zinc-500 hover:text-zinc-200' : 'text-zinc-200'}`}
          title="Cor padrão (branco)"
        >
          Padrão
        </button>
      )}
    </div>
  );
}

function LinhaRegra({ titulo, regra, unidade, onMudar }) {
  const invalido = limiteInvalido(regra);
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={regra.ativo}
          onChange={(e) => onMudar({ ...regra, ativo: e.target.checked })}
          className="accent-blue-600 w-3.5 h-3.5"
        />
        {titulo}
      </label>
      <span className="inline-flex items-center gap-1">
        {unidade === 'R$' && <span className="text-zinc-500">R$</span>}
        <input
          inputMode="decimal"
          value={regra.limite}
          onChange={(e) => onMudar({ ...regra, limite: e.target.value, ativo: true })}
          placeholder="0"
          aria-label={`${titulo}: limite`}
          className={`w-20 bg-zinc-900 border rounded px-2 py-1 text-right tabular-nums text-zinc-100 focus:outline-none ${
            invalido ? 'border-rose-500/60' : 'border-zinc-800 focus:border-blue-500/60'
          }`}
        />
        {unidade === '%' && <span className="text-zinc-500">%</span>}
      </span>
      <span className="text-zinc-600">→</span>
      <SeletorCor valor={regra.cor} onMudar={(cor) => onMudar({ ...regra, cor, ativo: true })} rotulo={`${titulo}: cor`} />
    </div>
  );
}

/**
 * @param configAtual { nota|produto|fornecedores|recentes: { visiveis, rotulos } }
 * @param indicadoresAtuais { nota|produto: [{ chave, rotulo?, cor?, alto?, baixo? }] }
 * @param inicial 'nota' | 'produto' | ... (tabela na aba Colunas) ou 'indicadores:nota' | 'indicadores:produto'
 * onSalvar(config, cores, limite, indicadores)
 */
export default function ModalPersonalizar({
  configAtual, indicadoresAtuais, inicial = 'nota', coresAtuais, limiteAtual, onSalvar, onClose,
}) {
  const [inicialAba, inicialAlvo] = String(inicial).startsWith('indicadores:') ? ['indicadores', inicial.split(':')[1]] : ['colunas', inicial];
  const [aba, setAba] = useState(inicialAba);
  const [tabela, setTabela] = useState(inicialAba === 'colunas' && TABELAS[inicialAlvo] ? inicialAlvo : 'nota');
  const [painel, setPainel] = useState(inicialAba === 'indicadores' && PAINEIS[inicialAlvo] ? inicialAlvo : 'nota');
  const [aberto, setAberto] = useState(null); // indicador com as cores abertas

  const [config, setConfig] = useState(() =>
    Object.fromEntries(IDS_TABELAS.map((t) => [t, estadoTabela(configAtual[t], t)])),
  );
  const [paineis, setPaineis] = useState(() =>
    Object.fromEntries(IDS_PAINEIS.map((p) => [p, estadoPainel(indicadoresAtuais[p], p)])),
  );
  const [cores, setCores] = useState(() => ({ ...CORES_PADRAO, ...coresAtuais }));
  const [limite, setLimite] = useState(String(limiteAtual ?? LIMITE_AUMENTO_LISTA_PADRAO).replace('.', ','));
  const limiteNumero = numeroDe(limite);
  const limiteValido = limite !== '' && Number.isFinite(limiteNumero) && limiteNumero >= 0 && limiteNumero <= 1000;

  // ---------- Colunas ----------
  const atual = config[tabela];
  const definicao = Object.fromEntries(TABELAS[tabela].colunas.map((c) => [c.chave, c]));
  const mudarAtual = (fn) => setConfig((c) => ({ ...c, [tabela]: fn(c[tabela]) }));
  const renomear = (chave, nome) =>
    mudarAtual((t) => ({ ...t, rotulos: { ...t.rotulos, [chave]: nome.slice(0, TAMANHO_MAXIMO_ROTULO) } }));
  const alternar = (chave) =>
    mudarAtual((t) => {
      const visiveis = new Set(t.visiveis);
      if (visiveis.has(chave)) visiveis.delete(chave);
      else visiveis.add(chave);
      return { ...t, visiveis };
    });

  // ---------- Indicadores ----------
  const pAtual = paineis[painel];
  const mudarPainel = (fn) => setPaineis((p) => ({ ...p, [painel]: fn(p[painel]) }));
  const mudarIndicador = (chave, mudanca) =>
    mudarPainel((p) => ({ ...p, cfg: { ...p.cfg, [chave]: { ...p.cfg[chave], ...mudanca } } }));
  const alternarIndicador = (chave) =>
    mudarPainel((p) => {
      const visiveis = new Set(p.visiveis);
      if (visiveis.has(chave)) visiveis.delete(chave);
      else visiveis.add(chave);
      return { ...p, visiveis };
    });
  const indicadoresInvalidos = (p) =>
    paineis[p].ordem.some((k) => paineis[p].visiveis.has(k) && (limiteInvalido(paineis[p].cfg[k].alto) || limiteInvalido(paineis[p].cfg[k].baixo)));

  const restaurar = () => {
    if (aba === 'colunas') {
      const todas = TABELAS[tabela].colunas.map((c) => c.chave);
      mudarAtual(() => ({ ordem: [...todas], visiveis: new Set(todas), rotulos: {} }));
    } else if (aba === 'indicadores') {
      mudarPainel(() => estadoPainel(INDICADORES_PADRAO[painel], painel));
      setAberto(null);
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
    const comErro = IDS_PAINEIS.find(indicadoresInvalidos);
    if (comErro) {
      setAba('indicadores');
      setPainel(comErro);
      return;
    }
    const resultado = Object.fromEntries(
      IDS_TABELAS.map((t) => {
        const { ordem, visiveis, rotulos } = config[t];
        const lista = ordem.filter((c) => visiveis.has(c));
        return [t, { visiveis: lista.length ? lista : [...ordem], rotulos: normalizarRotulos(rotulos, t) }];
      }),
    );
    const indicadores = Object.fromEntries(
      IDS_PAINEIS.map((p) => {
        const { ordem, visiveis, cfg } = paineis[p];
        return [p, ordem.filter((k) => visiveis.has(k)).map((k) => {
          const c = cfg[k];
          const item = { chave: k };
          if (c.rotulo.trim()) item.rotulo = c.rotulo.trim().slice(0, TAMANHO_MAXIMO_ROTULO);
          if (c.cor) item.cor = c.cor;
          if (temRegraDeCor(MAPA_INDICADORES[p][k])) {
            if (c.alto.ativo) item.alto = { limite: numeroDe(c.alto.limite), cor: c.alto.cor };
            if (c.baixo.ativo) item.baixo = { limite: numeroDe(c.baixo.limite), cor: c.baixo.cor };
          }
          return item;
        })];
      }),
    );
    onSalvar(resultado, cores, limiteNumero, indicadores);
  };

  const abaBtn = (id, Icone, rotulo) => (
    <button
      onClick={() => setAba(id)}
      className={`px-3 py-1.5 flex items-center gap-2 rounded text-xs font-medium transition-all ${
        aba === id ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      <Icone size={14} /> {rotulo}
    </button>
  );

  const chips = (ids, ativo, onEscolher, rotuloDe) => (
    <div className="flex flex-wrap gap-1 mb-3">
      {ids.map((id) => (
        <button
          key={id}
          onClick={() => onEscolher(id)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
            ativo === id
              ? 'bg-blue-500/15 border-blue-500/40 text-blue-200'
              : 'border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700'
          }`}
        >
          {rotuloDe(id)}
        </button>
      ))}
    </div>
  );

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#18181b] border border-zinc-700 w-full max-w-2xl rounded-xl shadow-2xl flex flex-col max-h-[calc(88vh/var(--escala,1))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-zinc-800 flex justify-between items-center bg-[#09090b] rounded-t-xl">
          <h2 className="text-zinc-200 text-sm font-medium">Personalizar</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-rose-500 transition-colors" title="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="inline-flex flex-wrap bg-zinc-900 border border-zinc-800 p-1 rounded-md">
            {abaBtn('colunas', Columns3, 'Colunas')}
            {abaBtn('indicadores', LayoutGrid, 'Indicadores')}
            {abaBtn('cores', Palette, 'Cores')}
            {abaBtn('alertas', BellRing, 'Alertas')}
          </div>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
          {aba === 'colunas' && (
            <>
              {chips(IDS_TABELAS, tabela, setTabela, (t) => TABELAS[t].titulo)}
              <p className="text-xs text-zinc-500 mb-3">
                Arraste as colunas para mudar a ordem, marque as que quer ver e, se quiser, dê outro nome a cada uma.
                Em branco, fica o nome padrão.
              </p>
              <ListaArrastavel
                chaves={atual.ordem}
                onReordenar={(ordem) => mudarAtual((t) => ({ ...t, ordem }))}
                rotuloDe={(k) => definicao[k].rotulo}
                renderItem={(chave) => {
                  const padrao = definicao[chave].rotulo;
                  const visivel = atual.visiveis.has(chave);
                  return (
                    <>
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
                    </>
                  );
                }}
              />
            </>
          )}

          {aba === 'indicadores' && (
            <>
              {chips(IDS_PAINEIS, painel, (p) => { setPainel(p); setAberto(null); }, (p) => (p === 'nota' ? 'Painel da nota fiscal' : 'Painel do produto'))}
              <p className="text-xs text-zinc-500 mb-3">
                Escolha os cartões do painel de detalhamento, arraste para mudar a ordem e dê o nome que quiser.
                Em <span className="text-zinc-300">Cores</span>, defina a cor normal e as cores para quando o valor estiver alto ou baixo.
              </p>
              <ListaArrastavel
                chaves={pAtual.ordem}
                onReordenar={(ordem) => mudarPainel((p) => ({ ...p, ordem }))}
                rotuloDe={(k) => MAPA_INDICADORES[painel][k].rotulo}
                renderItem={(chave) => {
                  const def = MAPA_INDICADORES[painel][chave];
                  const c = pAtual.cfg[chave];
                  const visivel = pAtual.visiveis.has(chave);
                  const comErro = limiteInvalido(c.alto) || limiteInvalido(c.baixo);
                  return (
                    <>
                      <input
                        type="checkbox"
                        checked={visivel}
                        onChange={() => alternarIndicador(chave)}
                        className="accent-blue-600 w-4 h-4 cursor-pointer"
                        aria-label={`Mostrar o indicador ${def.rotulo}`}
                      />
                      <input
                        value={c.rotulo}
                        onChange={(e) => mudarIndicador(chave, { rotulo: e.target.value.slice(0, TAMANHO_MAXIMO_ROTULO) })}
                        placeholder={def.rotulo}
                        aria-label={`Nome do indicador ${def.rotulo}`}
                        title={`Nome padrão: ${def.rotulo}`}
                        className={`flex-1 min-w-0 bg-transparent border border-transparent hover:border-zinc-700 focus:border-blue-500/60 focus:bg-zinc-900 rounded px-2 py-0.5 text-sm outline-none placeholder:text-inherit ${
                          visivel ? 'text-zinc-200' : 'text-zinc-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setAberto(aberto === chave ? null : chave)}
                        aria-expanded={aberto === chave}
                        aria-label={`Cores do indicador ${def.rotulo}`}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] border transition-colors ${
                          comErro ? 'border-rose-500/60 text-rose-300' : aberto === chave ? 'border-zinc-600 text-zinc-200' : 'border-transparent text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        <span className="flex -space-x-1">
                          <span className="w-3 h-3 rounded-full border border-zinc-900" style={{ backgroundColor: c.cor || COR.neutro }} />
                          {c.alto.ativo && <span className="w-3 h-3 rounded-full border border-zinc-900" style={{ backgroundColor: c.alto.cor }} />}
                          {c.baixo.ativo && <span className="w-3 h-3 rounded-full border border-zinc-900" style={{ backgroundColor: c.baixo.cor }} />}
                        </span>
                        Cores
                        <ChevronDown size={12} className={`transition-transform ${aberto === chave ? 'rotate-180' : ''}`} />
                      </button>
                    </>
                  );
                }}
                renderExtra={(chave) => {
                  if (aberto !== chave) return null;
                  const def = MAPA_INDICADORES[painel][chave];
                  const c = pAtual.cfg[chave];
                  const unidade = def.cor ? '%' : def.tipo === 'pct' ? '%' : def.tipo === 'moeda' ? 'R$' : '';
                  const sobre = def.cor ? def.cor.descricao : 'o valor';
                  return (
                    <div className="mx-3 mb-2 mt-0.5 p-3 rounded-md bg-zinc-950/60 border border-zinc-800 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="w-24">Cor normal</span>
                        <SeletorCor valor={c.cor} onMudar={(cor) => mudarIndicador(chave, { cor })} permitirPadrao rotulo="Cor normal" />
                      </div>
                      {temRegraDeCor(def) ? (
                        <>
                          <LinhaRegra
                            titulo={`Quando ${sobre} for maior que`}
                            regra={c.alto}
                            unidade={unidade}
                            onMudar={(alto) => mudarIndicador(chave, { alto })}
                          />
                          <LinhaRegra
                            titulo={`Quando ${sobre} for menor que`}
                            regra={c.baixo}
                            unidade={unidade}
                            onMudar={(baixo) => mudarIndicador(chave, { baixo })}
                          />
                        </>
                      ) : (
                        <p className="text-[11px] text-zinc-500">Datas não têm cor por valor.</p>
                      )}
                    </div>
                  );
                }}
              />
            </>
          )}

          {aba === 'alertas' && (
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
          )}

          {aba === 'cores' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-500">
                A etiqueta de disponibilidade (na coluna e no cartão do produto) usa essa cor. Sem cor, fica cinza.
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
            <RotateCcw size={14} />
            {aba === 'colunas' ? 'Restaurar esta tabela' : aba === 'indicadores' ? 'Restaurar este painel' : 'Restaurar padrão'}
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
