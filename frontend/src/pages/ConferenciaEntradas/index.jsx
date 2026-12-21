import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search, Loader2, FileSearch, AlertCircle, Database, FileText, Package, History, ArrowLeft, X, Inbox, CheckCircle2, ChevronDown, Maximize2,
} from 'lucide-react';
import { entryCheckService } from '@/services';
import { usePermissions } from '@/hooks/usePermissions';
import { useTamanhoFonte, estiloEscala } from '@/hooks/useTamanhoFonte';
import ControleFonte from '../../components/ControleFonte';
import { error as logError } from '@/utils/logger';
import LogoSophon from '../../components/LogoSophon';
import UserAvatar from '../../components/UserAvatar';
import PainelNota from './components/PainelNota';
import PainelProduto from './components/PainelProduto';
import PainelRecentes from './components/PainelRecentes';
import ModalSelecaoNota from './components/ModalSelecaoNota';
import ModalSelecaoProduto from './components/ModalSelecaoProduto';
import ModalPersonalizar from './components/ModalPersonalizar';
import Recolhivel from './components/Recolhivel';
import { RecolherContext, ATRIBUTO_ROLAGEM } from './utils/recolher';
import { AMBIENTE_REMARCACAO } from './utils/colunas';
import {
  normalizar, lerLocal, gravarLocal, servidorVazio, comRecente, colunasDe, configDe, OUTRAS_TABELAS,
} from './utils/preferencias';
import { LargurasContext } from './utils/larguras';
import { TABELAS } from './utils/colunas';

const BASES = [
  { id: 'real', rotulo: 'Real', banco: 'BDDEMO' },
  { id: 'fiscal', rotulo: 'Fiscal', banco: 'BDENTER' },
];

const MODOS = {
  nota: {
    rotulo: 'Nota fiscal',
    icone: FileText,
    cor: 'text-blue-400',
    label: 'Número da nota',
    placeholder: 'Ex.: 141209',
    dica: 'Confira custos, markups e preço sugerido de todos os itens de uma nota de entrada.',
  },
  produto: {
    rotulo: 'Produto',
    icone: Package,
    cor: 'text-violet-400',
    label: 'Código ou descrição do produto',
    placeholder: 'Ex.: 00123 ou parafuso sextavado',
    dica: 'Histórico de compras do produto e comparação de preços entre fornecedores. Número com 6 ou mais dígitos é buscado como nota.',
  },
  recentes: {
    rotulo: 'Notas recentes',
    icone: Inbox,
    cor: 'text-amber-400',
    dica: 'Notas que chegaram nos últimos dias e ainda não foram conferidas.',
  },
};

const PERMISSAO = 'conferencia_entradas:consultar';
const PERMISSAO_CONFERIR = 'conferencia_entradas:conferir';
const PERMISSAO_REMARCAR = 'precificacao:consultar';

function mensagemErro(err) {
  const detalhe = err?.response?.data?.detail;
  if (typeof detalhe === 'string') return detalhe;
  if (err?.response?.status === 403) return 'Você não tem permissão para esta ação.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}

export default function ConferenciaEntradas({ onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  // Chegada pela Remarcação: { origem: 'remarcacao', base, abrir: {tipo, codpro|numord}, voltar }
  const [entrada] = useState(() => (location.state?.origem === 'remarcacao' ? location.state : null));
  const entradaProcessada = useRef(false);
  // Consulta da Remarcação para onde o botão "Voltar para a Remarcação" leva
  const [voltarRemarcacao] = useState(() => entrada?.voltar || null);
  const { can, loading: permissoesCarregando } = usePermissions();
  const usuarioLogado = localStorage.getItem('nome_usuario') || localStorage.getItem('usuario') || 'Usuário';

  const [base, setBase] = useState(() => (['real', 'fiscal'].includes(entrada?.base) ? entrada.base : 'real'));
  const [modo, setModo] = useState(() => (entrada?.abrir?.tipo === 'produto' ? 'produto' : 'nota'));
  const [termo, setTermo] = useState(() => (entrada?.abrir?.tipo === 'produto' ? entrada.abrir.codpro || '' : ''));
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo: 'ok' | 'erro', texto }
  // Visão atual: { tipo: 'nota', dados } | { tipo: 'produto', dados, codpro }
  const [visao, setVisao] = useState(null);
  // Pilha para voltar após navegar entre nota, produto e notas recentes
  const [pilha, setPilha] = useState([]);
  const [notasParaSelecao, setNotasParaSelecao] = useState(null);
  const [produtosParaSelecao, setProdutosParaSelecao] = useState(null);
  const [limite, setLimite] = useState(30);
  const [meses, setMeses] = useState(12);
  const [dias, setDias] = useState(7);
  const [recentes, setRecentes] = useState(null);
  // Tabela aberta no Personalizar (null = fechado)
  const [modalPersonalizar, setModalPersonalizar] = useState(null);
  // Busca e resumo recolhidos para a tabela ganhar espaço
  const [recolhido, setRecolhido] = useState(false);
  // Histórico de produto aberto ao lado da nota: { codpro, dados | null }
  const [gaveta, setGaveta] = useState(null);
  const pedidoGaveta = useRef(0);
  const [prefs, setPrefs] = useState(() => normalizar(lerLocal() || {}));
  // Tamanho da letra: o módulo inteiro é ampliado (zoom), para quem enxerga mal
  const [fonte, mudarFonte] = useTamanhoFonte('conferencia_entradas');
  const timerAviso = useRef(null);

  const podeConsultar = can(PERMISSAO);
  const podeConferir = can(PERMISSAO_CONFERIR);
  const podeRemarcar = can(PERMISSAO_REMARCAR);

  const avisar = useCallback((texto, tipo = 'ok') => {
    clearTimeout(timerAviso.current);
    setAviso({ texto, tipo });
    timerAviso.current = setTimeout(() => setAviso(null), 4500);
  }, []);
  useEffect(() => () => clearTimeout(timerAviso.current), []);

  // ---------- Preferências: servidor é a fonte; localStorage é cópia ----------

  useEffect(() => {
    if (permissoesCarregando || !podeConsultar) return;
    let ativo = true;
    entryCheckService
      .obterPreferencias()
      .then((servidor) => {
        if (!ativo) return;
        if (servidorVazio(servidor)) {
          // Primeira vez no servidor: leva o que estava só neste navegador
          const local = lerLocal();
          if (local) entryCheckService.salvarPreferencias(normalizar(local)).catch(() => {});
          return;
        }
        const normalizadas = normalizar(servidor);
        setPrefs(normalizadas);
        gravarLocal(normalizadas);
      })
      .catch((err) => logError('Preferências do servidor indisponíveis; usando as deste navegador.', err));
    return () => {
      ativo = false;
    };
  }, [permissoesCarregando, podeConsultar]);

  const atualizarPrefs = (novas, campos) => {
    setPrefs(novas);
    gravarLocal(novas);
    const parcial = Object.fromEntries(campos.map((c) => [c, novas[c]]));
    entryCheckService
      .salvarPreferencias(parcial)
      .catch((err) => logError('Não foi possível salvar preferências no servidor.', err));
  };

  // Largura de coluna arrastada no cabeçalho (px), ou null para voltar ao conteúdo inteiro
  const definirLargura = (tabela, chave, px) => {
    const daTabela = { ...prefs.larguras[tabela] };
    if (px == null) delete daTabela[chave];
    else daTabela[chave] = px;
    atualizarPrefs({ ...prefs, larguras: { ...prefs.larguras, [tabela]: daTabela } }, ['larguras']);
  };

  const lembrar = (m, valor) => atualizarPrefs(comRecente(prefs, m, valor), ['recentes']);

  // ---------- Navegação ----------

  const limpar = () => {
    setVisao(null);
    setPilha([]);
    setNotasParaSelecao(null);
    setProdutosParaSelecao(null);
    setRecentes(null);
    setErro('');
  };

  const mudarBase = (nova) => {
    if (nova === base) return;
    setBase(nova);
    limpar();
    if (modo === 'recentes') carregarRecentes(dias, nova);
  };

  const mudarModo = (novo) => {
    if (novo === modo) return;
    setModo(novo);
    setTermo('');
    setErro('');
    if (novo === 'recentes') {
      setVisao(null);
      setPilha([]);
      carregarRecentes(dias);
    }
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
    if (empilhar) setPilha((p) => [...p, visao || { tipo: 'recentes' }]);
    else setPilha([]);
    setVisao(nova);
  };

  const carregarRecentes = (d = dias, b = base) =>
    executar(async () => {
      setRecentes(await entryCheckService.notasRecentes(d, b));
    });

  const buscar = (e, valorForcado) => {
    e?.preventDefault();
    const valor = (valorForcado ?? termo).trim();
    if (valorForcado !== undefined) setTermo(valorForcado);
    if (!valor) {
      setErro(modo === 'nota' ? 'Informe o número da nota.' : 'Informe o código ou a descrição do produto.');
      return;
    }
    // Mesma regra da Remarcação: só dígitos e 6 ou mais é número de nota (códigos têm 5 dígitos).
    // Notas com o mesmo número são escolhidas e abertas pela ordem (numord), a chave da nota.
    const comoNota = modo === 'nota' || /^\d{6,}$/.test(valor);
    if (comoNota && !/^\d+$/.test(valor)) {
      setErro('O número da nota deve conter apenas dígitos.');
      return;
    }
    if (comoNota && modo !== 'nota') setModo('nota');
    executar(async () => {
      if (comoNota) {
        const resp = await entryCheckService.buscarNota(valor, base);
        lembrar('nota', valor);
        if (resp.action === 'select_note') setNotasParaSelecao(resp.notas);
        else mostrar({ tipo: 'nota', dados: resp.conferencia });
      } else {
        const resp = await entryCheckService.buscarProduto(valor, base, limite, meses);
        lembrar('produto', valor);
        if (resp.action === 'select_product') setProdutosParaSelecao(resp.produtos);
        else mostrar({ tipo: 'produto', dados: resp.historico, codpro: String(resp.historico.resumo.codpro).trim() });
      }
    });
  };

  const abrirNota = (numord, empilhar = false, b = base) => {
    setNotasParaSelecao(null);
    executar(async () => {
      mostrar({ tipo: 'nota', dados: await entryCheckService.conferirNota(numord, b) }, empilhar);
    });
  };

  const abrirProduto = (codpro, empilhar = false, b = base) => {
    setProdutosParaSelecao(null);
    executar(async () => {
      const dados = await entryCheckService.historicoProduto(codpro, b, limite, meses);
      mostrar({ tipo: 'produto', dados, codpro }, empilhar);
    });
  };

  // ---------- Gaveta: histórico do produto sem sair da nota ----------

  const carregarGaveta = (codpro, l = limite, m = meses) => {
    const pedido = ++pedidoGaveta.current;
    setGaveta((g) => ({ codpro, dados: g?.codpro === codpro ? g.dados : null, carregando: true }));
    entryCheckService
      .historicoProduto(codpro, base, l, m)
      .then((dados) => {
        if (pedido === pedidoGaveta.current) setGaveta({ codpro, dados, carregando: false });
      })
      .catch((err) => {
        if (pedido !== pedidoGaveta.current) return;
        setGaveta(null);
        avisar(mensagemErro(err), 'erro');
      });
  };
  const fecharGaveta = () => {
    pedidoGaveta.current += 1;
    setGaveta(null);
  };
  const gavetaEmTelaCheia = () => {
    const cod = gaveta?.codpro;
    fecharGaveta();
    if (cod) abrirProduto(cod, true);
  };

  const recarregarProduto = (novoLimite, novosMeses) => {
    if (visao?.tipo !== 'produto') return;
    executar(async () => {
      const dados = await entryCheckService.historicoProduto(visao.codpro, base, novoLimite, novosMeses);
      setVisao({ ...visao, dados });
    });
  };

  const voltar = () => {
    const anterior = pilha[pilha.length - 1];
    setPilha((p) => p.slice(0, -1));
    if (anterior?.tipo === 'recentes') {
      setVisao(null);
      carregarRecentes();
    } else if (anterior) {
      setVisao(anterior);
    }
  };

  // ---------- Conferência ----------

  const marcar = async (numord, observacao) => {
    try {
      const status = await entryCheckService.marcarConferida(numord, base, observacao);
      setVisao((v) => (v?.tipo === 'nota' ? { ...v, dados: { ...v.dados, status_conferencia: status } } : v));
      avisar('Nota marcada como conferida.');
    } catch (err) {
      avisar(mensagemErro(err), 'erro');
      // Outra pessoa pode ter conferido: atualiza o status mostrado
      if (err?.response?.status === 409) abrirNota(numord);
    }
  };

  const desmarcar = async (numord) => {
    try {
      await entryCheckService.desmarcarConferida(numord, base);
      setVisao((v) => (v?.tipo === 'nota' ? { ...v, dados: { ...v.dados, status_conferencia: null } } : v));
      avisar('Conferência desfeita.');
    } catch (err) {
      avisar(mensagemErro(err), 'erro');
    }
  };

  // ---------- Remarcação ----------

  const enviarRemarcacao = (codigos) => {
    if (!codigos.length) return;
    navigate('/remarcacao', {
      state: { origem: 'conferencia_entradas', codigos, ambiente: AMBIENTE_REMARCACAO[base] },
    });
  };

  // Volta para a Remarcação refazendo a consulta que estava aberta lá
  const voltarParaRemarcacao = () => {
    const v = voltarRemarcacao || {};
    navigate('/remarcacao', {
      state: {
        origem: 'conferencia_entradas',
        ambiente: v.ambiente || AMBIENTE_REMARCACAO[base],
        ...(v.codigos ? { codigos: v.codigos } : {}),
        ...(v.registro ? { registro: v.registro, isNumOrd: !!v.isNumOrd, numnota: v.numnota || null } : {}),
      },
    });
  };

  const abrirNotaNaRemarcacao = (numord, numnota) => {
    navigate('/remarcacao', {
      state: {
        origem: 'conferencia_entradas', ambiente: AMBIENTE_REMARCACAO[base],
        registro: String(numord), isNumOrd: true, numnota: numnota || null,
      },
    });
  };

  // Abre o que a Remarcação pediu (produto do duplo clique ou nota do selo de conferência)
  useEffect(() => {
    if (!entrada || entradaProcessada.current || permissoesCarregando || !podeConsultar) return;
    entradaProcessada.current = true;
    // Limpa o state para um F5 não repetir a abertura (o botão de voltar continua na tela)
    navigate(location.pathname, { replace: true, state: null });
    const { abrir } = entrada;
    if (abrir?.tipo === 'produto' && abrir.codpro) abrirProduto(abrir.codpro, false, base);
    else if (abrir?.tipo === 'nota' && abrir.numord) abrirNota(abrir.numord, false, base);
    // Só na chegada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissoesCarregando, podeConsultar]);

  // Colunas de cada tabela, na ordem e com os nomes do usuário
  const colunas = Object.fromEntries(Object.keys(TABELAS).map((t) => [t, colunasDe(prefs, t)]));

  const aplicarPreferencias = (config, cores, limiteAumento, indicadores) => {
    atualizarPrefs(
      {
        ...prefs,
        visiveis: config.nota.visiveis,
        rotulos: config.nota.rotulos,
        tabelas: Object.fromEntries(OUTRAS_TABELAS.map((t) => [t, config[t]])),
        cores,
        limite_aumento_lista: limiteAumento,
        indicadores,
      },
      ['visiveis', 'versao_colunas', 'rotulos', 'tabelas', 'cores', 'limite_aumento_lista', 'indicadores'],
    );
    setModalPersonalizar(null);
  };

  // ---------- Tabela em foco: recolher busca e resumo ao rolar ----------

  const temTabela = Boolean(visao || (modo === 'recentes' && recentes));
  const tituloRecolhido =
    visao?.tipo === 'nota'
      ? `Nota ${visao.dados.resumo?.nota ?? ''} · ${visao.dados.resumo?.fornecedor ?? ''}`
      : visao?.tipo === 'produto'
        ? `${visao.dados.resumo?.codpro ?? ''} · ${visao.dados.resumo?.descricao ?? ''}`
        : 'Notas recentes';

  // Nova consulta ou outro modo: tudo visível de novo (e a gaveta lateral fecha)
  useEffect(() => {
    setRecolhido(false);
    pedidoGaveta.current += 1;
    setGaveta(null);
  }, [visao, modo, base]);

  // ---------- Atalhos de teclado do módulo ----------
  // "/" vai para a busca; Esc fecha a gaveta, sai do campo ou volta de tela.
  // (Setas, Enter e Espaço na tabela de itens ficam na própria tabela.)
  const atalhos = useRef({});
  useEffect(() => {
    atalhos.current = { gaveta, pilha, voltar, fecharGaveta };
  });
  useEffect(() => {
    const aoTeclar = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target;
      const editando = alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName));
      const outroDialogo = document.querySelector('[role="dialog"]:not([data-gaveta])');
      const { gaveta: g, pilha: p, voltar: v, fecharGaveta: fechar } = atalhos.current;
      if (e.key === '/' && !editando && !outroDialogo && !g) {
        const campo = document.getElementById('termo-busca');
        if (!campo) return;
        e.preventDefault();
        setRecolhido(false);
        setTimeout(() => {
          campo.focus();
          campo.select();
        }, 0);
      } else if (e.key === 'Escape' && !outroDialogo) {
        if (g) {
          e.preventDefault();
          fechar();
        } else if (editando) {
          alvo.blur();
        } else if (p.length) {
          e.preventDefault();
          v();
        }
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  // Roda para baixo recolhe; para cima, com a tabela no topo (ou fora dela), mostra de novo
  const aoGirarRoda = (e) => {
    if (!temTabela || modalPersonalizar || e.deltaY === 0 || e.target.closest?.('[role=dialog]')) return;
    if (e.deltaY > 0) {
      if (!recolhido) setRecolhido(true);
      return;
    }
    const rolagem = e.target.closest?.(`[${ATRIBUTO_ROLAGEM}]`);
    if (recolhido && (!rolagem || rolagem.scrollTop <= 0)) setRecolhido(false);
  };

  // Barra de rolagem arrastada ou teclado: recolhe quando a tabela desce
  const aoRolar = (e) => {
    if (temTabela && !recolhido && e.target.hasAttribute?.(ATRIBUTO_ROLAGEM) && e.target.scrollTop > 24) setRecolhido(true);
  };

  const bancoAtual = BASES.find((b) => b.id === base);
  const cfgModo = MODOS[modo];
  const listaRecentes = modo !== 'recentes' ? prefs.recentes[modo] : [];
  const destinoVoltar = pilha[pilha.length - 1]?.tipo;

  return (
    <div
      className="bg-[#09090b] h-[calc(100vh/var(--escala,1))] flex flex-col text-zinc-300 font-sans selection:bg-blue-500/30"
      style={estiloEscala(fonte)}
    >
      <LargurasContext.Provider value={{ larguras: prefs.larguras, definir: definirLargura }}>
      <RecolherContext.Provider value={recolhido && temTabela}>
      {/* NAVBAR UNIFICADA (some com a busca ao rolar a tabela) */}
      <Recolhivel className="flex-shrink-0 relative z-20">
      <nav className="bg-[#09090b]/95 backdrop-blur border-b border-zinc-800/80 px-6 py-3 flex items-center justify-between ">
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
          <ControleFonte tamanho={fonte} onMudar={mudarFonte} />
          <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-md shadow-sm" title="Base de dados consultada">
            {BASES.map((b) => (
              <button
                key={b.id}
                onClick={() => mudarBase(b.id)}
                disabled={carregando}
                className={`px-4 py-1.5 flex items-center gap-2 rounded text-xs font-medium transition-all border ${
                  base === b.id ? 'bg-zinc-800 text-zinc-100 shadow-sm border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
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
      </Recolhivel>
      </RecolherContext.Provider>

      {/* AVISO FLUTUANTE */}
      {aviso && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-[80] flex items-center gap-2 rounded-lg border px-4 py-3 text-sm shadow-2xl backdrop-blur ${
            aviso.tipo === 'erro'
              ? 'border-rose-500/30 bg-rose-950/80 text-rose-200'
              : 'border-emerald-500/30 bg-emerald-950/80 text-emerald-200'
          }`}
        >
          {aviso.tipo === 'erro' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {aviso.texto}
          <button onClick={() => setAviso(null)} className="ml-2 opacity-60 hover:opacity-100" aria-label="Fechar aviso">
            <X size={14} />
          </button>
        </div>
      )}

      <main
        className="flex-1 min-h-0 w-full max-w-[1800px] mx-auto px-6 pt-5 pb-4 flex flex-col overflow-y-auto custom-scrollbar animate-in fade-in duration-300"
        onWheel={aoGirarRoda}
        onScrollCapture={aoRolar}
      >
        {permissoesCarregando ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-zinc-500 text-xs font-black uppercase tracking-widest animate-pulse">Carregando...</div>
          </div>
        ) : !podeConsultar ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <AlertCircle size={32} className="text-zinc-600 mb-3" />
            <p className="text-zinc-400 text-sm">Você não tem permissão para a Conferência de Entradas.</p>
            <p className="text-zinc-600 text-xs mt-1">Solicite ao administrador a permissão "{PERMISSAO}".</p>
          </div>
        ) : (
          <RecolherContext.Provider value={recolhido}>
            {/* Busca, avisos e "voltar": somem ao rolar a tabela */}
            <Recolhivel className="flex-shrink-0">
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
                          className={`px-3 flex items-center gap-2 rounded text-xs font-medium transition-all border ${
                            modo === id ? 'bg-zinc-800 text-zinc-100 shadow-sm border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border-transparent'
                          }`}
                        >
                          <Icone size={14} className={modo === id ? m.cor : ''} /> {m.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {modo !== 'recentes' ? (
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
                ) : (
                  <p className="flex-1 min-w-[320px] text-xs text-zinc-500 self-center">{cfgModo.dica}</p>
                )}

                <span className="ml-auto text-[11px] text-zinc-600 self-center">
                  Base <span className="text-zinc-400">{bancoAtual.rotulo}</span> ({bancoAtual.banco})
                </span>
              </div>

              {listaRecentes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <History size={13} className="text-zinc-600" />
                  <span className="text-[11px] text-zinc-600">Recentes</span>
                  {listaRecentes.map((r) => (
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

            {voltarRemarcacao && (
              <button
                onClick={voltarParaRemarcacao}
                className="mb-3 mr-4 inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                title="Voltar à consulta que estava aberta na Remarcação"
              >
                <ArrowLeft size={14} /> Voltar para a Remarcação
                {voltarRemarcacao.numnota ? ` (NF ${voltarRemarcacao.numnota})` : ''}
              </button>
            )}
            {pilha.length > 0 && visao && (
              <button onClick={voltar} className="mb-3 inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-200 transition-colors">
                <ArrowLeft size={14} /> Voltar para{' '}
                {destinoVoltar === 'nota' ? 'a nota' : destinoVoltar === 'produto' ? 'o produto' : 'as notas recentes'}
              </button>
            )}
            </Recolhivel>

            {recolhido && temTabela && (
              <button
                onClick={() => setRecolhido(false)}
                className="flex-shrink-0 mb-3 w-full flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-4 py-1.5 text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition-colors"
                title="Mostrar a busca e o resumo (ou role a tabela até o topo e continue rolando para cima)"
              >
                <span className="truncate text-zinc-300">{tituloRecolhido}</span>
                <span className="ml-auto inline-flex items-center gap-1 flex-shrink-0">
                  <ChevronDown size={14} /> Mostrar busca e resumo
                </span>
              </button>
            )}

            <div
              className={`flex flex-col ${temTabela ? 'flex-1 min-h-0' : ''} ${
                carregando && (visao || recentes) ? 'opacity-50 pointer-events-none transition-opacity' : 'transition-opacity'
              }`}
            >
              {visao?.tipo === 'nota' && (
                <PainelNota
                  key={`${base}-${visao.dados.numord}`}
                  conferencia={visao.dados}
                  base={base}
                  colunas={colunas.nota}
                  cores={prefs.cores}
                  limiteAumento={prefs.limite_aumento_lista}
                  podeConferir={podeConferir}
                  podeRemarcar={podeRemarcar}
                  onPersonalizar={() => setModalPersonalizar('nota')}
                  indicadores={prefs.indicadores.nota}
                  onPersonalizarIndicadores={() => setModalPersonalizar('indicadores:nota')}
                  onAbrirProduto={(cod) => carregarGaveta(String(cod).trim())}
                  onEnviarRemarcacao={enviarRemarcacao}
                  onAbrirNaRemarcacao={podeRemarcar ? abrirNotaNaRemarcacao : undefined}
                  onMarcar={marcar}
                  onDesmarcar={desmarcar}
                  onAviso={(t) => avisar(t, 'erro')}
                />
              )}
              {visao?.tipo === 'produto' && (
                <PainelProduto
                  historico={visao.dados}
                  colunasEntradas={colunas.produto}
                  colunasFornecedores={colunas.fornecedores}
                  onPersonalizar={setModalPersonalizar}
                  personalizando={modalPersonalizar !== null}
                  indicadores={prefs.indicadores.produto}
                  onPersonalizarIndicadores={() => setModalPersonalizar('indicadores:produto')}
                  cores={prefs.cores}
                  limite={limite}
                  limiteAumento={prefs.limite_aumento_lista}
                  podeRemarcar={podeRemarcar}
                  onMudarLimite={(l) => {
                    setLimite(l);
                    recarregarProduto(l, meses);
                  }}
                  onMudarMeses={(m) => {
                    setMeses(m);
                    recarregarProduto(limite, m);
                  }}
                  onAbrirNota={(numord) => abrirNota(numord, true)}
                  onEnviarRemarcacao={enviarRemarcacao}
                  onAviso={(t) => avisar(t, 'erro')}
                />
              )}
              {!visao && modo === 'recentes' && recentes && (
                <PainelRecentes
                  notas={recentes}
                  colunas={colunas.recentes}
                  onPersonalizar={() => setModalPersonalizar('recentes')}
                  dias={dias}
                  carregando={carregando}
                  onMudarDias={(d) => {
                    setDias(d);
                    carregarRecentes(d);
                  }}
                  onAtualizar={() => carregarRecentes()}
                  onAbrirNota={(numord) => abrirNota(numord, true)}
                />
              )}
            </div>

            {!visao && modo !== 'recentes' && !erro && !carregando && (
              <div className="grid md:grid-cols-3 gap-4 max-w-5xl mx-auto mt-12">
                {Object.entries(MODOS).map(([id, m]) => {
                  const Icone = m.icone;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        mudarModo(id);
                        if (id !== 'recentes') setTimeout(() => document.getElementById('termo-busca')?.focus(), 0);
                      }}
                      className={`text-left p-5 rounded-xl border transition-all ${
                        modo === id ? 'border-zinc-700 bg-zinc-900/60' : 'border-zinc-800/70 hover:border-zinc-700'
                      }`}
                    >
                      <Icone size={20} className={`${m.cor} mb-3`} />
                      <p className="text-sm font-medium text-zinc-200">{id === 'recentes' ? m.rotulo : `Por ${m.rotulo.toLowerCase()}`}</p>
                      <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{m.dica}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {carregando && !visao && !recentes && (
              <div className="flex items-center justify-center gap-2 py-20 text-zinc-500 text-sm">
                <Loader2 size={16} className="animate-spin" /> Consultando...
              </div>
            )}
          </RecolherContext.Provider>
        )}
      </main>

      {notasParaSelecao && (
        <ModalSelecaoNota notas={notasParaSelecao} onSelect={(n) => abrirNota(n)} onClose={() => setNotasParaSelecao(null)} />
      )}
      {produtosParaSelecao && (
        <ModalSelecaoProduto
          produtos={produtosParaSelecao}
          cores={prefs.cores}
          onSelect={(c) => abrirProduto(c)}
          onClose={() => setProdutosParaSelecao(null)}
        />
      )}
      {gaveta && (
        <RecolherContext.Provider value={false}>
          <div className="fixed inset-0 z-[50] bg-black/40 animate-in fade-in duration-150" onClick={fecharGaveta} aria-hidden />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Histórico do produto ${gaveta.codpro}`}
            data-gaveta
            className="fixed top-0 right-0 z-[50] h-[calc(100vh/var(--escala,1))] w-[min(1150px,calc(94vw/var(--escala,1)))] flex flex-col bg-[#09090b] border-l border-zinc-800 shadow-[-24px_0_48px_rgba(0,0,0,0.5)] animate-in slide-in-from-right duration-200"
          >
            <div className="flex-shrink-0 flex items-center gap-3 px-5 py-3 border-b border-zinc-800">
              <Package size={16} className="text-violet-400" />
              <span className="text-sm font-medium text-zinc-200">Histórico do produto</span>
              <span className="font-mono text-xs text-zinc-500">{gaveta.codpro}</span>
              {gaveta.carregando && gaveta.dados && <Loader2 size={14} className="animate-spin text-zinc-500" />}
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={gavetaEmTelaCheia}
                  className="px-3 py-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-xs inline-flex items-center gap-1.5 transition-colors"
                  title="Abrir o produto na tela inteira (o Voltar retorna à nota)"
                >
                  <Maximize2 size={13} /> Abrir em tela cheia
                </button>
                <button
                  onClick={fecharGaveta}
                  className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
                  aria-label="Fechar (Esc)"
                  title="Fechar (Esc)"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 flex flex-col px-5 pt-4 pb-4 overflow-y-auto custom-scrollbar">
              {!gaveta.dados ? (
                <div className="flex items-center justify-center gap-2 py-20 text-zinc-500 text-sm">
                  <Loader2 size={16} className="animate-spin" /> Consultando...
                </div>
              ) : (
                <div className={`flex-1 min-h-0 flex flex-col ${gaveta.carregando ? 'opacity-50 pointer-events-none' : ''}`}>
                  <PainelProduto
                    historico={gaveta.dados}
                    colunasEntradas={colunas.produto}
                    colunasFornecedores={colunas.fornecedores}
                    onPersonalizar={setModalPersonalizar}
                    personalizando={modalPersonalizar !== null}
                    indicadores={prefs.indicadores.produto}
                    onPersonalizarIndicadores={() => setModalPersonalizar('indicadores:produto')}
                    cores={prefs.cores}
                    limite={limite}
                    limiteAumento={prefs.limite_aumento_lista}
                    podeRemarcar={podeRemarcar}
                    onMudarLimite={(l) => {
                      setLimite(l);
                      carregarGaveta(gaveta.codpro, l, meses);
                    }}
                    onMudarMeses={(m) => {
                      setMeses(m);
                      carregarGaveta(gaveta.codpro, limite, m);
                    }}
                    onAbrirNota={(numord) => {
                      fecharGaveta();
                      abrirNota(numord, true);
                    }}
                    onEnviarRemarcacao={enviarRemarcacao}
                    onAviso={(t) => avisar(t, 'erro')}
                  />
                </div>
              )}
            </div>
          </aside>
        </RecolherContext.Provider>
      )}
      {modalPersonalizar && (
        <ModalPersonalizar
          configAtual={Object.fromEntries(Object.keys(TABELAS).map((t) => [t, configDe(prefs, t)]))}
          indicadoresAtuais={prefs.indicadores}
          inicial={modalPersonalizar}
          coresAtuais={prefs.cores}
          limiteAtual={prefs.limite_aumento_lista}
          onSalvar={aplicarPreferencias}
          onClose={() => setModalPersonalizar(null)}
        />
      )}
      </LargurasContext.Provider>
    </div>
  );
}
