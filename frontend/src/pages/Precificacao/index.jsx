import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense,useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import LogoSophon from '../../components/LogoSophon';
import ToggleSwitch from './components/ToggleSwitch';
import ResizableHeader from './components/ResizableHeader';
import ProductRow from './components/ProductRow';
import UserAvatar from '../../components/UserAvatar';
import { ArrowLeftRight, UserCog, Scale,Loader2 } from 'lucide-react';
import ConferenciaNotaInfo from './components/ConferenciaNotaInfo';
import { usePermissions } from '../../hooks/usePermissions';
import { error as logError } from '@/utils/logger';

import { adaptarProdutoDeEntrada } from './utils/adapters';
import { COLUNAS } from './utils/columnsConfig';
import { recalcularProduto, round1, round2, roundTo05, resetarFlagsEdicao } from './utils/calculations';
import { useTamanhoFonte, estiloEscala } from '@/hooks/useTamanhoFonte';
import ControleFonte from '../../components/ControleFonte';

// CARGA PREGUIÇOSA (Lazy Loading) DOS MODAIS
const ModalRecalculos = lazy(() => import('./components/ModalRecalculos'));
const CustomizeModal = lazy(() => import('./components/CustomizeModal'));
const ModalPesquisa = lazy(() => import('../../components/ModalPesquisa'));
const ModalSelecaoNota = lazy(() => import('./components/ModalSelecaoNota'));
const ModalUsuarios = lazy(() => import('../../components/ModalUsuarios'));
const ModalLogs = lazy(() => import('../../components/ModalLogs'));

export default function Precificacao({ onLogout, onVoltarMenu }) {
  const usuarioLogadoId = localStorage.getItem('usuario') || "Sistema"; 
  const usuarioLogado = localStorage.getItem('nome_usuario') || localStorage.getItem('usuario') || 'Usuário';
  const btnRecalculoRef = useRef(null);
  
  // Hook de permissões do dashboard
  const {
    can,
    isLoading: loadingPermissoes
  } = usePermissions();

  // permissões especificas

  const podeRecalcular = can('precificacao:editar')
  const podeRemarcar = can('precificacao:editar')
  const podePersonalizarVisual = can('precificacao:consultar')
  const podeSelecionarNota = can('precificacao:consultar')
  const podeVerCustos = can('precificacao:consultar')
  const podeAbrirConferencia = can('conferencia_entradas:consultar')

  const [modalRecalculoOpen, setModalRecalculoOpen] = useState(false);
  const [registro, setRegistro] = useState('');
  const [produtos, setProdutos] = useState([]);
  const [selecionados, setSelecionados] = useState([]); 
  const [ambiente, setAmbiente] = useState('demo');
  const [opcoes, setOpcoes] = useState({ mkp: false, custo: false, arredondar: false});
  const [loading, setLoading] = useState(false);
  const [resultadosDivergencias, setResultadosDivergencias] = useState([]);



  
  const [loadingAcao, setLoadingAcao] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const [preferencias, setPreferencias] = useState({});
  // Tamanho da letra do usuário neste módulo
  const [fonte, mudarFonte] = useTamanhoFonte('remarcacao');
  const estiloHeader = useMemo(() => preferencias['__header__'] || {}, [preferencias]);
  
  const [modalConfigOpen, setModalConfigOpen] = useState(false);
  const [modalPesquisaOpen, setModalPesquisaOpen] = useState(false); 
  
  const [modalNotaOpen, setModalNotaOpen] = useState(false);
  const [notasDisponiveis, setNotasDisponiveis] = useState([]);
  // Quem conferiu a nota carregada (módulo Conferência de Entradas); null = não é consulta de nota
  const [conferenciaNota, setConferenciaNota] = useState(null);
  const consultaConferencia = useRef(0);

  // ESTADOS DE ADMINISTRAÇÃO
  const [modalUserOpen, setModalUserOpen] = useState(false);
  const [modalLogsOpen, setModalLogsOpen] = useState(false);
  
  const nivelAcesso = localStorage.getItem('nivel_acesso');

  // ==========================================
  // LÓGICA DE PREFERÊNCIAS SALVAS NO BANCO
  // ==========================================
  
  useEffect(() => {
    const carregarPrefsDoBanco = async () => {
      try {
        const res = await api.get('/settings/preferencias');
        if (res.data && Object.keys(res.data).length > 0) {
          setPreferencias(res.data);
          localStorage.setItem(`prefs_${usuarioLogadoId}`, JSON.stringify(res.data));
        } else {
          const cache = localStorage.getItem(`prefs_${usuarioLogadoId}`);
          if (cache) setPreferencias(JSON.parse(cache));
        }
      } catch (e) {
        logError("Modo offline para preferências.");
        const cache = localStorage.getItem(`prefs_${usuarioLogadoId}`);
        if (cache) setPreferencias(JSON.parse(cache));
      }
    };
    
    carregarPrefsDoBanco();
  }, [usuarioLogadoId]);

  const handleAtualizarPreferencias = useCallback(async (novasPreferencias) => {
    setPreferencias(novasPreferencias);
    localStorage.setItem(`prefs_${usuarioLogadoId}`, JSON.stringify(novasPreferencias));
    
    try {
      await api.put('/settings/preferencias', { preferencias: novasPreferencias });
    } catch (err) {
      logError("Erro ao sincronizar preferências com o banco de dados.", err);
    }
  }, [usuarioLogadoId]);

  // ==========================================

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F3') {
        e.preventDefault();
        setModalPesquisaOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Busca discreta do status de conferência; qualquer falha só deixa o selo de fora
  const carregarConferenciaNota = async (isNumOrd, termo, amb, numnota) => {
    const id = ++consultaConferencia.current;
    const ehNota = isNumOrd || (/^\d{6,}$/.test(String(termo)));
    if (!ehNota) return;
    try {
      const params = { ambiente: amb, ...(isNumOrd ? { numord: termo } : { numero: termo }) };
      const res = await api.get('/conferencia-entradas/remarcacao/conferencia', { params });
      const dados = res.data ? { ...res.data, numnota: res.data.numnota || numnota || null } : null;
      if (id === consultaConferencia.current) setConferenciaNota(dados);
    } catch (err) {
      logError('Status de conferência da nota indisponível.', err);
    }
  };

  const limparConferenciaNota = () => {
    consultaConferencia.current += 1;
    setConferenciaNota(null);
  };

  // Última consulta carregada: a Conferência de Entradas usa para voltar exatamente a ela
  const ultimaConsulta = useRef(null);

  const buscar = async (isNumOrd = false, overrideRegistro = null, ambienteForcado = null, numnotaConhecida = null) => {
    limparConferenciaNota();
    const amb = ambienteForcado || ambiente;
    try {
      const termoBusca = overrideRegistro || registro;
      if (!termoBusca) return;

      const url = `/precificacao/produto/${termoBusca}?ambiente=${amb}${isNumOrd ? '&is_numord=true' : ''}`;
      const res = await api.get(url);

      if (res.data && res.data.action === "select_note") {
        setNotasDisponiveis(res.data.notes);
        setModalNotaOpen(true);
        return;
      }

      const dados = Array.isArray(res.data) ? res.data : [res.data];
      setProdutos(dados.map(adaptarProdutoDeEntrada));
      setSelecionados([]);
      setSortConfig({ key: null, direction: 'asc' }); 
      // Escolhida na janela de seleção: o número digitado é o da nota
      const numnota = numnotaConhecida || (isNumOrd && /^\d+$/.test(registro) ? registro : null);
      ultimaConsulta.current = { registro: String(termoBusca), isNumOrd, ambiente: amb, numnota };
      carregarConferenciaNota(isNumOrd, termoBusca, amb, numnota);
    } catch (err) {
      alert(err?.response?.data?.detail && typeof err.response.data.detail === 'string'
        ? err.response.data.detail
        : "Erro na busca ou registro não encontrado.");
    }
  };

  // ==========================================
  // INTEGRAÇÃO COM A CONFERÊNCIA DE ENTRADAS
  // Chegada: navigate('/remarcacao', { state: { origem: 'conferencia_entradas', ambiente,
  //   codigos } })  -> carrega esses produtos
  //   registro, isNumOrd, numnota } -> refaz essa consulta (nota ou código)
  // Saída: duplo clique no código/descrição ou "Abrir na Conferência de Entradas"
  // ==========================================
  const location = useLocation();
  const navigate = useNavigate();
  const envioProcessado = useRef(false);

  const carregarLote = async (codigos, amb) => {
    setLoadingAcao(true);
    try {
      const res = await api.post(`/precificacao/produtos-lote?ambiente=${amb}`, { codigos });
      const dados = Array.isArray(res.data) ? res.data : [res.data];
      setProdutos(dados.map(adaptarProdutoDeEntrada));
      setSelecionados([]);
      setSortConfig({ key: null, direction: 'asc' });
      ultimaConsulta.current = { codigos, ambiente: amb };
    } catch (err) {
      logError('Erro ao carregar produtos enviados pela Conferência de Entradas.', err);
      alert('Não foi possível carregar os produtos enviados pela Conferência de Entradas.');
    } finally {
      setLoadingAcao(false);
    }
  };

  useEffect(() => {
    const envio = location.state;
    if (envioProcessado.current || envio?.origem !== 'conferencia_entradas') return;
    if (!envio.codigos?.length && !envio.registro) return;
    envioProcessado.current = true;
    const ambienteEnvio = ['producao', 'demo', 'treina'].includes(envio.ambiente) ? envio.ambiente : ambiente;
    setAmbiente(ambienteEnvio);
    limparConferenciaNota();
    // Limpa o state para um F5 não recarregar o envio
    navigate(location.pathname, { replace: true, state: null });

    if (envio.registro) {
      setRegistro(String(envio.numnota || (envio.isNumOrd ? '' : envio.registro)));
      buscar(!!envio.isNumOrd, String(envio.registro), ambienteEnvio, envio.numnota || null);
    } else {
      carregarLote(envio.codigos, ambienteEnvio);
    }
    // Executa uma vez ao abrir a tela com um envio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Banco da Remarcação -> base da Conferência de Entradas (TREINA não existe lá)
  const BASE_CONFERENCIA = { demo: 'real', producao: 'fiscal' };

  const irParaConferencia = (abrir) => {
    const base = BASE_CONFERENCIA[ambiente];
    if (!base) {
      alert('A Conferência de Entradas não tem o banco TREINA. Troque para DEMO ou ENTER.');
      return;
    }
    navigate('/conferencia-entradas', {
      state: { origem: 'remarcacao', base, abrir, voltar: ultimaConsulta.current },
    });
  };

  // Estável para não re-renderizar todas as linhas (ProductRow é memo)
  const irParaConferenciaRef = useRef(irParaConferencia);
  irParaConferenciaRef.current = irParaConferencia;
  const abrirProdutoNaConferencia = useCallback(
    (codpro) => irParaConferenciaRef.current({ tipo: 'produto', codpro: String(codpro).trim() }),
    [],
  );
  const abrirNotaNaConferencia = (numord) => irParaConferencia({ tipo: 'nota', numord });

  const handleSelectNota = (numord) => {
    if (!podeSelecionarNota) {
      alert('Você não tem permissão para selecionar notas fiscais.');
      return;
    }
    setModalNotaOpen(false);  
    buscar(true, numord); 
  };

  const handleProdutosSelecionadosDoModal = useCallback(async (codigos) => {
    consultaConferencia.current += 1;
    setConferenciaNota(null);
    setLoadingAcao(true);
    try {
      const res = await api.post(`/precificacao/produtos-lote?ambiente=${ambiente}`, { 
        codigos: codigos 
      });
      
      const dados = Array.isArray(res.data) ? res.data : [res.data];
      
      setProdutos(dados.map(adaptarProdutoDeEntrada));
      setSelecionados([]); 
      setSortConfig({ key: null, direction: 'asc' });
      ultimaConsulta.current = { codigos, ambiente };

    } catch (err) {
      alert("Erro ao buscar os detalhes dos produtos em lote.");
    } finally {
      setLoadingAcao(false);
    }
  }, [ambiente]);

  const buscarDivergenciasMarkup = async () => {
    if (loading) return;
    limparConferenciaNota();
    ultimaConsulta.current = null;
    
    setLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      
      const response = await api.get('/precificacao/divergencias-markup', {
        params: { ambiente: ambiente },
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const dados = Array.isArray(response.data) ? response.data : [];
      
      if (dados.length > 0) {
        const produtosAdaptados = dados.map(adaptarProdutoDeEntrada);
        setProdutos(produtosAdaptados);
        setSelecionados([]);
        setSortConfig({ key: null, direction: 'asc' });
        // Sem alerta de sucesso
      } else {
        setProdutos([]);
        // Sem alerta de "nenhum produto"
      }
    } catch (err) {
      logError('Erro ao buscar divergências:', err);
      alert('Erro ao carregar divergências de markup');
    } finally {
      setLoading(false);
    }
  };

  const handleAplicarRecalculo = useCallback(({ campoAlvo, tipoAjuste, valorAjuste }) => {
    
    setProdutos((prevProdutos) => {
      
      const novosProdutos = prevProdutos.map((produto, index) => {
        const valorAtual = produto[campoAlvo];
        let novoValor;

        if (tipoAjuste === 'percentual') {
          novoValor = valorAtual * (1 + valorAjuste / 100);
        } else {
          novoValor = valorAtual + valorAjuste;
        }

        // ✅ CORRIGIDO: Agora passamos o valor numérico, e NÃO convertemos pra string
        novoValor = round2(Math.max(0, novoValor));



        // ✅ CORRIGIDO: Criamos o objeto atualizado diretamente, sem chamar recalcularProduto com string
        const produtoAtualizado = { ...produto, [campoAlvo]: novoValor };
        
        // ✅ CORRIGIDO: Recalculamos os dependentes manualmente E marcamos as edições
        const resultado = {
          ...produtoAtualizado,
          precoEditado: campoAlvo === 'atual' ? true : false,
          custoEditado: campoAlvo === 'custo' ? true : false,
          markupEditado: campoAlvo === 'markup' ? true : false
        };

        // Se alterou o custo, recalcula sugerido e markups
        if (campoAlvo === 'custo') {
          resultado.sugerido = round2(novoValor * (1 + (produto.markup / 100)));
        }
        
        // Se alterou o sugerido, recalcula markup
        if (campoAlvo === 'sugerido') {
          resultado.markup = produto.custo > 0 ? round1(((novoValor - produto.custo) / produto.custo) * 100) : 0;
        }

        // Se alterou o markup (não é o caso aqui, mas por segurança)
        if (campoAlvo === 'markup') {
          resultado.sugerido = round2(produto.custo * (1 + (novoValor / 100)));
        }

        // Recalcula markupReal e difMarkup sempre
        resultado.markupReal = resultado.custo > 0 ? round1(((resultado.atual - resultado.custo) / resultado.custo) * 100) : 0;
        resultado.difMarkup = round1(resultado.markupReal - resultado.markup);
        
        return resultado;
      });
      
      return novosProdutos;
    });
  }, []);
  const requestSort = useCallback((key) => {
    setSortConfig((prevConfig) => {
      let novaDirecao = 'asc';
      if (prevConfig.key === key && prevConfig.direction === 'asc') novaDirecao = 'desc';

      setProdutos((prevProdutos) => {
        return [...prevProdutos].sort((a, b) => {
          let valA = a[key] !== null && a[key] !== undefined ? a[key] : ''; 
          let valB = b[key] !== null && b[key] !== undefined ? b[key] : '';
          
          if (typeof valA === 'number' && typeof valB === 'number') {
             return novaDirecao === 'asc' ? valA - valB : valB - valA;
          }
          
          if (typeof valA === 'string') valA = valA.toLowerCase();
          if (typeof valB === 'string') valB = valB.toLowerCase();
          
          if (valA < valB) return novaDirecao === 'asc' ? -1 : 1;
          if (valA > valB) return novaDirecao === 'asc' ? 1 : -1;
          return 0;
        });
      });

      return { key, direction: novaDirecao };
    });
  }, []);

  const handleCellEdit = useCallback((index, campoEditado, valorDigitado) => {
    setProdutos((prevProdutos) => {
      const novosProdutos = [...prevProdutos];
      novosProdutos[index] = recalcularProduto(novosProdutos[index], campoEditado, valorDigitado);
      return novosProdutos;
    });
  }, []);

    const produtosExibidos = useMemo(() => {
    if (!opcoes.arredondar) return produtos;
    return produtos.map(p => ({
      ...p,
      custo: roundTo05(p.custo),
      sugerido: roundTo05(p.sugerido),
      atual: roundTo05(p.atual),
    }));
    }, [produtos, opcoes.arredondar]);

  const toggleSelecionarTudo = useCallback(() => {
    setSelecionados((prev) => prev.length === produtosExibidos.length ? [] : produtosExibidos.map(p => p.id));
  }, [produtosExibidos]);

  const toggleInverterSelecao = useCallback(() => {
  setSelecionados((prev) => {
    const idsProdutos = produtosExibidos.map(p => p.id);
    return idsProdutos.filter(id => !prev.includes(id));
  });
  }, [produtosExibidos]);

  const toggleCheck = useCallback((id) => {
    setSelecionados((prev) => prev.includes(id) ? prev.filter(cod => cod !== id) : [...prev, id]);
  }, []);

  const handleRemarcarSelecionados = async () => {

    if (!podeRemarcar) {
      alert('Você não tem permissão para remarcar produtos.');
      return;
    }
    
    if (selecionados.length === 0) return;
    setLoadingAcao(true);
    let erros = 0;
    const ignorados = [];
    const errosIds = [];
    
    const produtosMarcados = produtos.filter(p => selecionados.includes(p.id));

    for (let p of produtosMarcados) {
      try {
        // 🆕 Aplica arredondamento nos valores antes de enviar
        let mkpFinal = p.markup;
        let custoFinal = p.custo;
        
        // ✅ VERIFICA SE HOUVE EDIÇÃO MANUAL EM CADA CAMPO
        // Se foi editado manualmente, usa o valor editado. Caso contrário, usa o sugerido/original.
        let precoRemarcacao = p.precoAtualEditado ? p.atual : p.sugerido;
        
        // Se o custo foi editado manualmente, envia o custo editado
        // Se não, mantém o custo original (não envia atualização de custo)
        const custoEditado = p.custoEditado || false;
        
        // Se o markup foi editado manualmente, envia o markup editado
        // Se não, mantém o markup original (não envia atualização de markup)
        const markupEditado = p.markupEditado || false;
        


        if (opcoes.arredondar) {
          mkpFinal = roundTo05(mkpFinal);
          custoFinal = roundTo05(custoFinal);
          precoRemarcacao = roundTo05(precoRemarcacao);
        }

        // Trava de segurança: nunca grava preço/custo zerado, negativo ou inválido
        // (ex.: produto sem custo → preço sugerido 0). Confere tudo ANTES de gravar
        // qualquer campo, para não deixar o produto pela metade.
        const valido = (n) => Number.isFinite(n) && n > 0;
        if (!valido(precoRemarcacao)
          || (opcoes.custo && custoEditado && !valido(custoFinal))
          || (opcoes.mkp && markupEditado && !(Number.isFinite(mkpFinal) && mkpFinal > -100))) {
          ignorados.push(p.id);
          continue;
        }

        // ✅ SÓ ENVIA ATUALIZAÇÃO DE MKP SE O USUÁRIO EDITOU MANUALMENTE E MARCOU A OPÇÃO
        if (opcoes.mkp && markupEditado) {
          await api.put(`/precificacao/atualizar-mkp`, null, { params: { codigo: p.id, novo_mkp: mkpFinal.toFixed(4), ambiente } });
        }
        
        // ✅ SÓ ENVIA ATUALIZAÇÃO DE CUSTO SE O USUÁRIO EDITOU MANUALMENTE E MARCOU A OPÇÃO
        if (opcoes.custo && custoEditado) {
          await api.put(`/precificacao/atualizar-custo`, null, { params: { codigo: p.id, novo_custo: custoFinal.toFixed(4), ambiente } });
        }
        
        // ✅ ENVIA REMARCAÇÃO SEMPRE (usando o preço editado ou sugerido)
        await api.put(`/precificacao/remarcar`, null, { params: { codigo: p.id, novo_preco: precoRemarcacao.toFixed(4), ambiente } });

      } catch (err) { 
        logError(`Erro ao processar o produto ${p.id}:`, err);
        erros++;
        errosIds.push(p.id);
      }
    }
    setOpcoes({ mkp: false, custo: false });


    const gravados = produtosMarcados.length - erros - ignorados.length;
    if (gravados > 0) {
      try {
        // Uma consulta só para todos (antes era uma por produto, todas ao mesmo tempo)
        const codigosAtualizados = produtosMarcados.map(p => p.id).filter(id => !ignorados.includes(id));
        const res = await api.post(`/precificacao/produtos-lote?ambiente=${ambiente}`, { codigos: codigosAtualizados });
        const produtosFresquinhos = (Array.isArray(res.data) ? res.data : []).map(adaptarProdutoDeEntrada);

        setProdutos(prevProdutos => prevProdutos.map(p => {
          const atualizado = produtosFresquinhos.find(novo => novo.id === p.id);
          if (atualizado) {
            // ✅ Resetar TODAS as flags de edição após o refresh
            return resetarFlagsEdicao(atualizado);
          }
          return p;
        }));
      } catch (err) {
        logError("Erro ao dar refresh nos itens atualizados", err);
      }
    }

    setLoadingAcao(false);
    
    const avisos = [];
    if (ignorados.length > 0) {
      avisos.push(`${ignorados.length} produto(s) NÃO foram remarcados porque o preço, o custo ou o markup ficaria zerado ou inválido (geralmente produto sem custo): ${ignorados.join(', ')}.`);
    }
    if (erros > 0) {
      avisos.push(`${erros} produto(s) tiveram erro ao gravar. Verifique o console (F12).`);
    }
    if (avisos.length > 0) {
      // Mantém marcados só os que não foram gravados, para revisar
      setSelecionados(prev => prev.filter(id => ignorados.includes(id) || errosIds.includes(id)));
      alert(avisos.join('\n\n'));
    } else {
      setSelecionados([]); 
    }
  };


  const tabelaRenderizada = useMemo(() => {
    if (produtosExibidos.length === 0) {
      return <tr><td colSpan={COLUNAS.length} className="py-16 text-center text-zinc-500">Nenhum produto listado.</td></tr>;
    }
    return produtosExibidos.map((p, i) => (
      <ProductRow 
        key={p.id} 
        produto={p} 
        colunas={COLUNAS} 
        index={i} 
        isSelected={selecionados.includes(p.id)} 
        onToggleCheck={toggleCheck} 
        onCellEdit={handleCellEdit} 
        preferencias={preferencias} 
        podeEditarCelulas={podeRecalcular}
        podeVerCustos={podeVerCustos}
        onAbrirConferencia={podeAbrirConferencia ? abrirProdutoNaConferencia : undefined}
      />
    ));
  }, [produtosExibidos, selecionados, preferencias, handleCellEdit, toggleCheck, podeRecalcular, podeVerCustos, podeAbrirConferencia, abrirProdutoNaConferencia]);


  return (
    <div
      data-escala
      className="bg-[#09090b] min-h-[calc(100vh/var(--escala,1))] text-zinc-300 font-sans selection:bg-blue-500/30 pb-10"
      style={estiloEscala(fonte)}
    >

      <Suspense fallback={<div className="hidden">Loading...</div>}>
        {modalConfigOpen && (
          <CustomizeModal 
            isOpen={modalConfigOpen}
            onClose={() => setModalConfigOpen(false)}
            colunas={COLUNAS}
            preferencias={preferencias}
            onAtualizarPreferencias={handleAtualizarPreferencias} 
          />
        )}

        {modalPesquisaOpen && (
          <ModalPesquisa 
            isOpen={modalPesquisaOpen}
            onClose={() => setModalPesquisaOpen(false)}
            onSelect={handleProdutosSelecionadosDoModal}
            ambiente={ambiente}
          />
        )}

        {modalNotaOpen && (
          <ModalSelecaoNota 
            isOpen={modalNotaOpen}
            onClose={() => setModalNotaOpen(false)}
            notas={notasDisponiveis}
            onSelect={handleSelectNota}
          />
        )}

        {modalUserOpen && (
          <ModalUsuarios 
            isOpen={modalUserOpen}
            onClose={() => setModalUserOpen(false)}
          />
        )}

        {modalLogsOpen && (
          <ModalLogs 
            isOpen={modalLogsOpen}
            onClose={() => setModalLogsOpen(false)}
            ambiente={ambiente}
          />
        )}

        {modalRecalculoOpen && (
          <ModalRecalculos 
            isOpen={modalRecalculoOpen}
            onClose={() => setModalRecalculoOpen(false)}
            produtos={produtos}
            onAplicarRecalculo={handleAplicarRecalculo}
            triggerRef={btnRecalculoRef}
          />
        )}

      </Suspense>

      <nav className="bg-[#09090b] border-b border-zinc-800/80 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        
        {/* LADO ESQUERDO - Logo e Título */}
        <div className="flex items-center gap-4">
          <button 
            onClick={onVoltarMenu} 
            className="flex items-center justify-center h-6 hover:opacity-80 transition-opacity focus:outline-none group"
            title="Voltar ao Portal"
          >
            <LogoSophon className="h-12 w-auto text-zinc-100 group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all" />
          </button>
          <div className="h-5 w-[1px] bg-zinc-700"></div>
          <span className="text-sm font-medium text-zinc-400 tracking-wider leading-5">Remarcação</span>
        </div>

        {/* LADO DIREITO - Seletor BD, Admin e Avatar */}
        <div className="flex items-center gap-4">
          <ControleFonte tamanho={fonte} onMudar={mudarFonte} />

          {/* SELETOR DE BANCO DE DADOS */}
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 py-1 px-3 rounded-md shadow-sm">
            <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">BD:</span>
            <span className={`w-1.5 h-1.5 rounded-full ${ambiente === 'producao' ? 'bg-emerald-500' : ambiente === 'demo' ? 'bg-amber-500' : 'bg-blue-500'}`}></span>
            <select className="bg-transparent text-sm font-medium text-zinc-300 outline-none cursor-pointer pr-4" value={ambiente} onChange={e => { setAmbiente(e.target.value); limparConferenciaNota(); }}>
              <option value="producao" className="bg-zinc-900">ENTER</option>
              <option value="demo" className="bg-zinc-900">DEMO</option>
              <option value="treina" className="bg-zinc-900">TREINA</option>
            </select>
          </div>

          <div className="h-5 w-[1px] bg-zinc-800"></div>

          {/* MENU ADMIN (Dropdown) */}
          {nivelAcesso === 'ADMIN' && (
            <div className="relative group">
              <button className="bg-zinc-900 border border-zinc-800 group-hover:border-zinc-700 p-2 rounded-md text-zinc-300 transition-all shadow-sm flex items-center justify-center">
                <UserCog size={18} />
              </button>

              <div className="absolute right-0 pt-2 w-48 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 transform origin-top-right group-hover:translate-y-0 translate-y-1">
                <div className="bg-[#121215] border border-zinc-800/80 rounded-lg shadow-2xl p-1.5 flex flex-col gap-1">
                  
                  <button 
                    onClick={() => setModalUserOpen(true)}
                    className="flex items-center gap-3 px-3 py-2 text-sm text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50 rounded-md transition-all text-left"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    Usuários
                  </button>
                  
                  <button 
                    onClick={() => setModalLogsOpen(true)}
                    className="flex items-center gap-3 px-3 py-2 text-sm text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50 rounded-md transition-all text-left"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    Logs
                  </button>

                  
                </div>
              </div>
            </div>
          )}
          
          {/* AVATAR DO USUÁRIO */}
          <UserAvatar 
            usuarioLogado={usuarioLogado} 
            onLogout={onLogout} 
            showName={false}
            userPermissions={[]}
            extraAction={!podePersonalizarVisual ? null : {
              label: 'Personalização',
              title: !podePersonalizarVisual ? 'Você não tem permissão para personalizar' : 'Personalizar colunas',
              icon: (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ transform: 'rotate(-90deg)' }}>
                  <line x1="4" y1="21" x2="4" y2="14"/>
                  <line x1="4" y1="10" x2="4" y2="3"/>
                  <line x1="12" y1="21" x2="12" y2="12"/>
                  <line x1="12" y1="8" x2="12" y2="3"/>
                  <line x1="20" y1="21" x2="20" y2="16"/>
                  <line x1="20" y1="12" x2="20" y2="3"/>
                  <circle cx="4" cy="12" r="2" fill="currentColor" fillOpacity="0.2"/>
                  <circle cx="12" cy="10" r="2" fill="currentColor" fillOpacity="0.2"/>
                  <circle cx="20" cy="14" r="2" fill="currentColor" fillOpacity="0.2"/>
                </svg>
              ),
              onClick: () => setModalConfigOpen(true)
            }}
          />
          
        </div>
      </nav>

      <main className="max-w-[1800px] mx-auto px-6 py-8">

        <div className="bg-[#18181b] border border-zinc-800/80 rounded-lg p-3 mb-6 flex flex-wrap justify-between gap-4 shadow-sm">
          <div className="flex gap-2 w-full max-w-md">
            <input 
              className="w-full bg-[#09090b] border border-zinc-800 rounded px-4 py-2 outline-none focus:border-blue-500 font-mono text-zinc-200" 
              placeholder="Nº NF ou Código" 
              value={registro} 
              onChange={e => setRegistro(e.target.value)} 
              onKeyDown={e => e.key === 'Enter' && buscar()} 
            />
            <button 
              onClick={() => buscar()} 
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors" 
              title="Buscar"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </button>

            <button 
              onClick={() => setModalPesquisaOpen(true)} 
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors" 
              title="Pesquisa Avançada (F3)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 13 10 21 14 18 14 13 22 3"></polygon>
              </svg>
            </button>

            <button 
              onClick={() => buscarDivergenciasMarkup()} 
              disabled={loading} // Evita cliques duplos enquanto busca
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed" 
              title="Divergências de Markup"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin text-emerald-500" />
              ) : (
                <Scale size={18} />
              )}
            </button>
            
          </div>
          
          <div className="flex items-center gap-4">

            <button 
              onClick={() => alert('Funcionalidade em desenvolvimento. Futura implementação.')} 
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors" 
              title="Preço Futuro"
            >
              Preço Futuro
            </button>

            <button 
              ref={btnRecalculoRef}
              onClick={() => setModalRecalculoOpen(true)} 
              disabled={!podeRecalcular || produtos.length === 0}
              className={`bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${!podeRecalcular ? 'opacity-40 cursor-not-allowed' : ''}`} 
              title={!podeRecalcular ? "Você não tem permissão para recálculos" : "Recálculos em lote"}
            >
              Recálculos {!podeRecalcular && '🔒'}
            </button>

            <div className="flex gap-5 pr-4 border-r border-zinc-800">
              <ToggleSwitch key="toggle-arredondar" label="Arredondar Centavos" checked={opcoes.arredondar} onChange={() => setOpcoes(prev => ({ ...prev, arredondar: !prev.arredondar }))} />
              <ToggleSwitch key="toggle-mkp" label="Atualizar Markup" checked={opcoes.mkp} onChange={() => setOpcoes(prev => ({ ...prev, mkp: !prev.mkp }))} />
              <ToggleSwitch key="toggle-custo" label="Atualizar Custo" checked={opcoes.custo} onChange={() => setOpcoes(prev => ({ ...prev, custo: !prev.custo }))} />
            </div>

            <button 
              onClick={handleRemarcarSelecionados} 
              disabled={selecionados.length === 0 || loadingAcao} 
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-5 py-2 rounded font-medium shadow-sm transition-colors"
            >
              {loadingAcao ? 'Processando...' : `Remarcar (${selecionados.length})`}
            </button>

            <button 
              onClick={toggleInverterSelecao} 
              disabled={selecionados.length === 0 || loadingAcao} 
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded text-zinc-300 font-medium shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed" 
              title="Inverter seleção"
            >
              <ArrowLeftRight size={20} />
            </button>

          </div>
          
        </div>

        {conferenciaNota && (
          <ConferenciaNotaInfo
            dados={conferenciaNota}
            onAbrirNaConferencia={podeAbrirConferencia ? abrirNotaNaConferencia : undefined}
          />
        )}

        <div className="bg-[#18181b] border border-zinc-800/80 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh/var(--escala,1)-230px)] relative custom-scrollbar">
            <table className="w-full text-[12px] text-left table-fixed">
              <thead className="sticky top-0 z-20 shadow-md">
                <tr 
                  style={{ 
                    backgroundColor: estiloHeader.bg || 'transparent',
                    transition: 'background-color 0.2s' 
                  }}
                >
                  {COLUNAS.map((col) => (
                    <ResizableHeader
                      key={col.key}
                      label={col.key === 'check' ? (
                        <input 
                          type="checkbox" 
                          onChange={toggleSelecionarTudo} 
                          checked={produtosExibidos.length > 0 && selecionados.length === produtosExibidos.length} 
                          className="accent-blue-600 cursor-pointer" 
                        />
                      ) : col.label}
                      sortKey={col.key} 
                      sortable={col.sortable} 
                      currentSort={sortConfig} 
                      requestSort={requestSort} 
                      initialWidth={col.width} 
                      align={col.align} 
                      userId={usuarioLogadoId}
                      estiloHeader={estiloHeader} 
                    />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {tabelaRenderizada}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}