import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { PermissionProvider } from './context/PermissionContext';
import ApiErrorListener from './components/ApiErrorListener';
import Login from './pages/Login';
import AppSelector from './pages/AppSelector';
import Precificacao from './pages/Precificacao';
import NaoConformidades from './pages/NaoConformidades';
import ConferenciaEntradas from './pages/ConferenciaEntradas';

export default function App() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  // Verifica se o usuário está autenticado
  const isAuthenticated = !!localStorage.getItem('access_token');

  return (
    <PermissionProvider>
      {/* Listener global para erros 403 da API */}
      <ApiErrorListener />
      
      <Routes>
        {/* 1. ROTAS PÚBLICAS */}

        {/* Decisão inteligente na raiz: Se logado, vai pro menu. Se não, login */}
        <Route
          path="/"
          element={
            localStorage.getItem('access_token')
              ? <Navigate to="/selector" replace />
              : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/login"
          element={<Login onLoginSuccess={() => navigate('/selector')} />}
        />

        {/* 2. GRUPO DE ROTAS PROTEGIDAS */}
        {/* Proteção manual baseada em isAuthenticated */}
        {!isAuthenticated ? (
          <Route path="*" element={<Navigate to="/login" replace />} />
        ) : (
          <>
            {/* Rota do Portal (Cards) */}
            <Route
              path="/selector"
              element={
                <AppSelector
                  onSelectRemarcacao={() => navigate('/remarcacao')}
                  onLogout={handleLogout}
                />
              }
            />

            {/* Rota de Precificação (Remarcação) */}
            <Route
              path="/remarcacao"
              element={
                <Precificacao
                  onLogout={handleLogout}
                  onVoltarMenu={() => navigate('/selector')}
                />
              }
            />

            {/* Rota de Não Conformidades */}
            <Route
              path="/nao-conformidades/*"
              element={<NaoConformidades />}
            />

            {/* Rota de Conferência de Entradas (por nota ou por produto) */}
            <Route
              path="/conferencia-entradas"
              element={<ConferenciaEntradas onLogout={handleLogout} />}
            />
            <Route path="/conferencia-nf" element={<Navigate to="/conferencia-entradas" replace />} />
          </>
        )}

        {/* 3. FALLBACK: Se o usuário digitar qualquer coisa errada, volta pro login */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PermissionProvider>
  );
}
