import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Loader2, FileSearch, AlertCircle, Database, FileText, Package, History, ArrowLeft, X,
} from 'lucide-react';
import { entryCheckService } from '@/services';
import { usePermissions } from '@/hooks/usePermissions';
import LogoSophon from '../../components/LogoSophon';
import UserAvatar from '../../components/UserAvatar';
import PainelNota from './components/PainelNota';
import PainelProduto from './components/PainelProduto';
import ModalSelecaoNota from './components/ModalSelecaoNota';
import ModalSelecaoProduto from './components/ModalSelecaoProduto';
import ModalPersonalizar from './components/ModalPersonalizar';
import {
  carregarColunas, carregarCores, salvarPreferencias, carregarRecentes, registrarRecente,
} from './utils/preferencias';

const BASES = [
  { id: 'real', rotulo: 'Real', banco: 'BDDEMO' },
  { id: 'fiscal', rotulo: 'Fiscal', banco: 'BDENTER' },
];

const MODOS = {
  nota: {
    rotulo: 'Nota fiscal',
    icone: FileText,
    label: 'Número da nota',
    placeholder: 'Ex.: 141209',
    dica: 'Confira custos, markups e preço sugerido de todos os itens de uma nota de entrada.',
  },
  produto: {
    rotulo: 'Produto',
    icone: Package,
    label: 'Código ou descrição do produto',
    placeholder: 'Ex.: 00123 ou parafuso sextavado',
    dica: 'Veja o histórico de compras de um produto: preço de lista, impostos e frete em cada nota.',
  },
};

const PERMISSAO = 'conferencia_entradas:consultar';

function mensagemErro(err) {
  const detalhe = err?.response?.data?.detail;
  if (typeof detalhe === 'string') return detalhe;
  if (err?.response?.status === 403) return 'Você não tem permissão para esta consulta.';
  return 'Não foi possível concluir a consulta. Tente novamente.';
}

export default function ConferenciaEntradas({ onLogout }) {
  const navigate = useNavigate();
  const { can, loading: permissoesCarregando } = usePermissions();
  const usuarioLogado = localStorage.getItem('nome_usuario') || localStorage.getItem('usuario') || 'Usuário';

  const [base, setBase] = useState('real');
  const [modo, setModo] = useState('nota');
  const [termo, setTermo] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  // Visão atual: { tipo: 'nota', dados } | { tipo: 'produto', dados, codpro }
  const [visao, setVisao] = useState(null);
  // Pilha para voltar após navegar de uma nota para um produto (e vice-versa)
  const [pilha, setPilha] = useState([]);
  const [notasParaSelecao, setNotasParaSelecao] = useState(null);
  const [produtosParaSelecao, setProdutosParaSelecao] = useState(null);
  const [limite, setLimite] = useState(30);
  const [modalPersonalizar, setModalPersonalizar] = useState(false);
  const [colunasVisiveis, setColunasVisiveis] = useState(carregarColunas);
  const [cores, setCores] = useState(carregarCores);
  const [recentes, setRecentes] = useState(() => ({
    nota: carregarRecentes('nota'),
    produto: carregarRecentes('produto'),
  }));

  const limpar = () => {
    setVisao(null);
    setPilha([]);
    setNotasParaSelecao(null);
    setProdutosParaSelecao(null);
    setErro('');
  };

  const mudarBase = (nova) => {
    if (nova === base) return;
    setBase(nova);
    limpar();
  };

  const mudarModo = (novo) => {
    if (novo === modo) return;
    setModo(novo);
    setTermo('');
    setErro('');
  };

  /** Executa uma consulta com indicador de carregamento e tratamento de erro */
  const executar = async (fn) => {
    setErro('');
    setCarregando(true);
    try {
      await fn();
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setCarregando(false);
    }
  };

  /** Troca a visão; com `empilhar`, guarda a atual para o botão Voltar */
  const mostrar = (nova, empilhar = false) => {
    if (empilhar && visao) setPilha((p) => [...p, visao]);
    else if (!empilhar) setPilha([]);
    setVisao(nova);
  };

  const lembrar = (m, valor) => setRecentes((r) => ({ ...r, [m]: registrarRecente(m, valor) }));

  const buscar = (e, valorForcado) => {
    e?.preventDefault();
    const valor = (valorForcado ?? termo).trim();
    if (valorForcado !== undefined) setTermo(valorForcado);
    if (!valor) {
      setErro(modo === 'nota' ? 'Informe o número da nota.' : 'Informe o código ou a descrição do produto.');
      return;
    }
    if (modo === 'nota' && !/^\d+$/.test(valor)) {
      setErro('O número da nota deve conter apenas dígitos.');
      return;
    }
    executar(async () => {
      if (modo === 'nota') {
        const resp = await entryCheckService.buscarNota(valor, base);
        lembrar('nota', valor);
        if (resp.action === 'select_note') setNotasParaSelecao(resp.notas);
        else mostrar({ tipo: 'nota', dados: resp.conferencia });
      } else {
        const resp = await entryCheckService.buscarProduto(valor, base, limite);
        lembrar('produto', valor);
        if (resp.action === 'select_product') setProdutosParaSelecao(resp.produtos);
        else mostrar({ tipo: 'produto', dados: resp.historico, codpro: String(resp.historico.resumo.codpro).trim() });
      }
    });
  };

  const abrirNota = (numord, empilhar = false) => {
    setNotasParaSelecao(null);
    executar(async () => {
      mostrar({ tipo: 'nota', dados: await entryCheckService.conferirNota(numord, base) }, empilhar);
    });
  };

  const abrirProduto = (codpro, empilhar = false, novoLimite = limite) => {
    setProdutosParaSelecao(null);
    executar(async () => {
      const dados = await entryCheckService.historicoProduto(codpro, base, novoLimite);
      mostrar({ tipo: 'produto', dados, codpro }, empilhar);
    });
  };

  const mudarLimite = (novo) => {
    setLimite(novo);
    if (visao?.tipo === 'produto') {
      executar(async () => {
        const dados = await entryCheckService.historicoProduto(visao.codpro, base, novo);
        setVisao({ ...visao, dados });
      });
    }
  };

  const voltar = () => {
    setPilha((p) => {
      const anterior = p[p.length - 1];
      if (anterior) setVisao(anterior);
      return p.slice(0, -1);
    });
  };

  const aplicarPreferencias = (novasColunas, novasCores) => {
    setColunasVisiveis(novasColunas);
    setCores(novasCores);
    salvarPreferencias(novasColunas, novasCores);
    setModalPersonalizar(false);
  };

  const bancoAtual = BASES.find((b) => b.id === base);
  const cfgModo = MODOS[modo];

  return (
    <div className="bg-[#09090b] min-h-screen text-zinc-300 font-sans selection:bg-blue-500/30 pb-10">
      {/* NAVBAR UNIFICADA */}
      <nav className="bg-[#09090b]/95 backdrop-blur border-b border-zinc-800/80 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/selector')}
            className="flex items-center justify-center h-6 hover:opacity-80 transition-opacity focus:outline-none group"
            title="Voltar ao Portal"
          >
            <LogoSophon className="h-12 w-auto text-zinc-100 group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all" />
          </button>
          <div className="h-5 w-[1px] bg-zinc-700"></div>
          <span className="text-sm font-medium text-zinc-400 tracking-wider leading-5">Conferência de Entradas</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-md shadow-sm" title="Base de dados consultada">
            {BASES.map((b) => (
              <button
                key={b.id}
                onClick={() => mudarBase(b.id)}
                disabled={carregando}
                className={`px-4 py-1.5 flex items-center gap-2 rounded text-xs font-medium transition-all ${
                  base === b.id
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700'
                    : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                }`}
              >
                <Database size={14} /> {b.rotulo}
                <span className="text-[10px] text-zinc-500 font-mono">{b.banco}</span>
              </button>
            ))}
          </div>
          <div className="h-5 w-[1px] bg-zinc-800"></div>
          <UserAvatar usuarioLogado={usuarioLogado} onLogout={onLogout} showName={false} />
        </div>
      </nav>

      <main className="max-w-[1800px] mx-auto px-6 py-6 animate-in fade-in duration-300">
        {permissoesCarregando ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-zinc-500 text-xs font-black uppercase tracking-widest animate-pulse">Carregando...</div>
          </div>
        ) : !can(PERMISSAO) ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <AlertCircle size={32} className="text-zinc-600 mb-3" />
            <p className="text-zinc-400 text-sm">Você não tem permissão para a Conferência de Entradas.</p>
            <p className="text-zinc-600 text-xs mt-1">Solicite ao administrador a permissão "{PERMISSAO}".</p>
          </div>
        ) : (
          <>
            {/* BUSCA */}
            <section className="bg-[#0c0c0e] border border-zinc-800 rounded-xl p-5 mb-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Conferir por</span>
                  <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-md h-[42px]">
                    {Object.entries(MODOS).map(([id, m]) => {
                      const Icone = m.icone;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => mudarModo(id)}
                          disabled={carregando}
                          className={`px-3 flex items-center gap-2 rounded text-xs font-medium transition-all ${
                            modo === id
                              ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700'
                              : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                          }`}
                        >
                          <Icone size={14} /> {m.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={buscar} className="flex items-end gap-3 flex-1 min-w-[320px]">
                  <div className="flex flex-col gap-1.5 flex-1 max-w-xl">
                    <label htmlFor="termo-busca" className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      {cfgModo.label}
                    </label>
                    <div className="relative">
                      <FileSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                      <input
                        id="termo-busca"
                        autoFocus
                        autoComplete="off"
                        inputMode={modo === 'nota' ? 'numeric' : 'text'}
                        value={termo}
                        onChange={(e) => setTermo(e.target.value)}
                        placeholder={cfgModo.placeholder}
                        disabled={carregando}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-md pl-9 pr-8 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-50"
                      />
                      {termo && !carregando && (
                        <button
                          type="button"
                          onClick={() => setTermo('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-300"
                          title="Limpar"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={carregando}
                    className="h-[42px] px-5 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 transition-colors shadow-[0_0_20px_rgba(37,99,235,0.25)]"
                  >
                    {carregando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                    {carregando ? 'Buscando...' : 'Buscar'}
                  </button>
                </form>

                <span className="ml-auto text-[11px] text-zinc-600 self-center">
                  Base <span className="text-zinc-400">{bancoAtual.rotulo}</span> ({bancoAtual.banco})
                </span>
              </div>

              {recentes[modo].length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <History size={13} className="text-zinc-600" />
                  <span className="text-[11px] text-zinc-600">Recentes</span>
                  {recentes[modo].map((r) => (
                    <button
                      key={r}
                      onClick={() => buscar(null, r)}
                      disabled={carregando}
                      className="px-2.5 py-0.5 rounded-full border border-zinc-800 bg-zinc-900/60 text-[11px] text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition-colors max-w-[220px] truncate"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {erro && (
              <div className="mb-5 flex items-center gap-2 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
                <AlertCircle size={16} /> {erro}
              </div>
            )}

            {pilha.length > 0 && (
              <button
                onClick={voltar}
                className="mb-3 inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-200 transition-colors"
              >
                <ArrowLeft size={14} /> Voltar para {pilha[pilha.length - 1].tipo === 'nota' ? 'a nota' : 'o produto'}
              </button>
            )}

            <div className={carregando && visao ? 'opacity-50 pointer-events-none transition-opacity' : 'transition-opacity'}>
              {visao?.tipo === 'nota' && (
                <PainelNota
                  key={visao.dados.numord}
                  conferencia={visao.dados}
                  colunasVisiveis={colunasVisiveis}
                  cores={cores}
                  onPersonalizar={() => setModalPersonalizar(true)}
                  onAbrirProduto={(cod) => abrirProduto(String(cod).trim(), true)}
                />
              )}
              {visao?.tipo === 'produto' && (
                <PainelProduto
                  historico={visao.dados}
                  cores={cores}
                  limite={limite}
                  onMudarLimite={mudarLimite}
                  onAbrirNota={(numord) => abrirNota(numord, true)}
                />
              )}
            </div>

            {!visao && !erro && !carregando && (
              <div className="grid md:grid-cols-2 gap-4 max-w-3xl mx-auto mt-12">
                {Object.entries(MODOS).map(([id, m]) => {
                  const Icone = m.icone;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        mudarModo(id);
                        document.getElementById('termo-busca')?.focus();
                      }}
                      className={`text-left p-5 rounded-xl border transition-all ${
                        modo === id ? 'border-zinc-700 bg-zinc-900/60' : 'border-zinc-800/70 hover:border-zinc-700'
                      }`}
                    >
                      <Icone size={20} className={id === 'nota' ? 'text-blue-400 mb-3' : 'text-violet-400 mb-3'} />
                      <p className="text-sm font-medium text-zinc-200">Por {m.rotulo.toLowerCase()}</p>
                      <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{m.dica}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {carregando && !visao && (
              <div className="flex items-center justify-center gap-2 py-20 text-zinc-500 text-sm">
                <Loader2 size={16} className="animate-spin" /> Consultando...
              </div>
            )}
          </>
        )}
      </main>

      {notasParaSelecao && (
        <ModalSelecaoNota notas={notasParaSelecao} onSelect={(n) => abrirNota(n)} onClose={() => setNotasParaSelecao(null)} />
      )}
      {produtosParaSelecao && (
        <ModalSelecaoProduto
          produtos={produtosParaSelecao}
          cores={cores}
          onSelect={(c) => abrirProduto(c)}
          onClose={() => setProdutosParaSelecao(null)}
        />
      )}
      {modalPersonalizar && (
        <ModalPersonalizar
          visiveisAtuais={colunasVisiveis}
          coresAtuais={cores}
          onSalvar={aplicarPreferencias}
          onClose={() => setModalPersonalizar(false)}
        />
      )}
    </div>
  );
}
