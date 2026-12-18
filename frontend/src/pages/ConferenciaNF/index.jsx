import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Settings2, Loader2, FileSearch, AlertCircle, Database } from 'lucide-react';
import { invoiceCheckService } from '@/services';
import { usePermissions } from '@/hooks/usePermissions';
import LogoSophon from '../../components/LogoSophon';
import UserAvatar from '../../components/UserAvatar';
import TabelaItens from './components/TabelaItens';
import ModalSelecaoNota from './components/ModalSelecaoNota';
import ModalPersonalizar from './components/ModalPersonalizar';
import { formatarMoeda } from './utils/colunas';
import { carregarColunas, carregarCores, salvarPreferencias } from './utils/preferencias';

const BASES = [
  { id: 'real', rotulo: 'Real', banco: 'BDDEMO' },
  { id: 'fiscal', rotulo: 'Fiscal', banco: 'BDENTER' },
];

const PERMISSAO = 'conferencia_nf:consultar';

function mensagemErro(err) {
  const detalhe = err?.response?.data?.detail;
  if (typeof detalhe === 'string') return detalhe;
  if (err?.response?.status === 403) return 'Você não tem permissão para consultar notas.';
  return 'Não foi possível consultar a nota. Tente novamente.';
}

export default function ConferenciaNF({ onLogout }) {
  const navigate = useNavigate();
  const { can, loading: permissoesCarregando } = usePermissions();
  const usuarioLogado = localStorage.getItem('nome_usuario') || localStorage.getItem('usuario') || 'Usuário';

  const [base, setBase] = useState('real');
  const [numero, setNumero] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [conferencia, setConferencia] = useState(null);
  const [notasParaSelecao, setNotasParaSelecao] = useState(null);
  const [modalPersonalizar, setModalPersonalizar] = useState(false);
  const [colunasVisiveis, setColunasVisiveis] = useState(carregarColunas);
  const [cores, setCores] = useState(carregarCores);

  const limpar = () => {
    setConferencia(null);
    setNotasParaSelecao(null);
    setErro('');
  };

  const mudarBase = (novaBase) => {
    if (novaBase === base) return;
    setBase(novaBase);
    limpar();
  };

  const buscar = async (e) => {
    e?.preventDefault();
    const valor = numero.trim();
    if (!valor) {
      setErro('Informe o número da nota.');
      return;
    }
    if (!/^\d+$/.test(valor)) {
      setErro('O número da nota deve conter apenas dígitos.');
      return;
    }
    limpar();
    setCarregando(true);
    try {
      const resp = await invoiceCheckService.buscarPorNumero(valor, base);
      if (resp.action === 'select_note') setNotasParaSelecao(resp.notas);
      else setConferencia(resp.conferencia);
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setCarregando(false);
    }
  };

  const selecionarNota = async (numord) => {
    setNotasParaSelecao(null);
    setCarregando(true);
    try {
      setConferencia(await invoiceCheckService.conferirNota(numord, base));
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setCarregando(false);
    }
  };

  const aplicarPreferencias = (novasColunas, novasCores) => {
    setColunasVisiveis(novasColunas);
    setCores(novasCores);
    salvarPreferencias(novasColunas, novasCores);
    setModalPersonalizar(false);
  };

  const resumo = conferencia?.resumo;
  const bancoAtual = BASES.find((b) => b.id === base);

  return (
    <div className="bg-[#09090b] min-h-screen text-zinc-300 font-sans selection:bg-blue-500/30 pb-10">
      {/* NAVBAR UNIFICADA */}
      <nav className="bg-[#09090b] border-b border-zinc-800/80 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/selector')}
            className="flex items-center justify-center h-6 hover:opacity-80 transition-opacity focus:outline-none group"
            title="Voltar ao Portal"
          >
            <LogoSophon className="h-12 w-auto text-zinc-100 group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all" />
          </button>
          <div className="h-5 w-[1px] bg-zinc-700"></div>
          <span className="text-sm font-medium text-zinc-400 tracking-wider leading-5">Conferência de NF</span>
        </div>

        <div className="flex items-center gap-4">
          {/* SELETOR DE BASE */}
          <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-md shadow-sm" title="Base de dados consultada">
            {BASES.map((b) => (
              <button
                key={b.id}
                onClick={() => mudarBase(b.id)}
                disabled={carregando}
                className={`px-4 py-1.5 flex items-center gap-2 rounded text-xs font-medium transition-all ${
                  base === b.id
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700'
                    : 'text-zinc-500 hover:text-zinc-300'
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

      <main className="max-w-[1800px] mx-auto px-6 py-8 animate-in fade-in duration-300">
        {permissoesCarregando ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-zinc-500 text-xs font-black uppercase tracking-widest animate-pulse">Carregando...</div>
          </div>
        ) : !can(PERMISSAO) ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <AlertCircle size={32} className="text-zinc-600 mb-3" />
            <p className="text-zinc-400 text-sm">Você não tem permissão para consultar notas fiscais.</p>
            <p className="text-zinc-600 text-xs mt-1">Solicite ao administrador a permissão "{PERMISSAO}".</p>
          </div>
        ) : (
          <>
            {/* BUSCA */}
            <form
              onSubmit={buscar}
              className="bg-[#0c0c0e] border border-zinc-800 rounded-lg p-5 mb-6 flex flex-wrap items-end gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="numero-nota" className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Número da nota
                </label>
                <div className="relative">
                  <FileSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                  <input
                    id="numero-nota"
                    autoFocus
                    inputMode="numeric"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    placeholder="Ex.: 141209"
                    disabled={carregando}
                    className="w-72 bg-zinc-900 border border-zinc-800 rounded-md pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-50"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={carregando}
                className="h-[42px] px-5 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 transition-colors"
              >
                {carregando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                {carregando ? 'Buscando...' : 'Buscar'}
              </button>
              <button
                type="button"
                onClick={() => setModalPersonalizar(true)}
                disabled={carregando}
                className="h-[42px] px-4 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 text-sm flex items-center gap-2 transition-colors"
              >
                <Settings2 size={16} /> Colunas e cores
              </button>
              <span className="ml-auto text-[11px] text-zinc-600">
                Consultando base <span className="text-zinc-400">{bancoAtual.rotulo}</span> ({bancoAtual.banco})
              </span>
            </form>

            {erro && (
              <div className="mb-6 flex items-center gap-2 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-4 py-3">
                <AlertCircle size={16} /> {erro}
              </div>
            )}

            {conferencia && (
              <>
                {/* CABEÇALHO DA NOTA */}
                <div className="bg-[#0c0c0e] border border-zinc-800 rounded-lg p-5 mb-4">
                  <div className="flex items-baseline gap-3 mb-4">
                    <h1 className="text-xl font-semibold text-zinc-100">Nota nº {resumo.nota || '—'}</h1>
                    <span className="text-xs text-zinc-500">
                      {resumo.quantidade_itens} {resumo.quantidade_itens === 1 ? 'item' : 'itens'} · ordem {conferencia.numord}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Fornecedor</p>
                      <p className="text-sm font-medium text-zinc-200 mt-1 truncate" title={resumo.fornecedor}>
                        {resumo.fornecedor || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Custo total</p>
                      <p className="text-lg font-semibold text-zinc-200 mt-0.5 tabular-nums">{formatarMoeda(resumo.custo_total)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Venda total</p>
                      <p className="text-lg font-semibold text-blue-400 mt-0.5 tabular-nums">{formatarMoeda(resumo.venda_total)}</p>
                    </div>
                  </div>
                </div>

                {conferencia.itens.length ? (
                  <TabelaItens itens={conferencia.itens} colunasVisiveis={colunasVisiveis} cores={cores} />
                ) : (
                  <p className="text-center text-sm text-zinc-500 py-16">Nota sem itens.</p>
                )}
              </>
            )}

            {!conferencia && !erro && !carregando && (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <FileSearch size={36} className="text-zinc-700 mb-3" />
                <p className="text-zinc-500 text-sm">Digite o número de uma nota de entrada para conferir custos, markups e preço sugerido.</p>
              </div>
            )}
          </>
        )}
      </main>

      {notasParaSelecao && (
        <ModalSelecaoNota
          notas={notasParaSelecao}
          onSelect={selecionarNota}
          onClose={() => setNotasParaSelecao(null)}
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
