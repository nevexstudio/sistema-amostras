import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AmostrasPage from './pages/AmostrasPage';
import RetiradaPage from './pages/RetiradaPage';
import ApresentacaoPage from './pages/ApresentacaoPage';
import HistoricoPage from './pages/HistoricoPage';
import UsuariosPage from './pages/UsuariosPage';
import AnaliticoPage from './pages/AnaliticoPage';
import PerfilPage from './pages/PerfilPage';
import PrimeiroAcessoPage from './pages/PrimeiroAcessoPage';

function needsPasswordChange(user) {
  return user && user.precisa_trocar_senha && user.provider !== 'microsoft';
}

function PrivateRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (needsPasswordChange(user)) return <Navigate to="/primeiro-acesso" replace />;
  if (adminOnly && user.perfil !== 'admin') return <Navigate to="/amostras" replace />;
  return children;
}

function PrimeiroAcessoRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!needsPasswordChange(user)) return <Navigate to={user.perfil === 'admin' ? '/' : '/amostras'} replace />;
  return children;
}

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">{children}</div>
    </div>
  );
}

function DefaultRedirect() {
  const { user } = useAuth();
  if (needsPasswordChange(user)) return <Navigate to="/primeiro-acesso" replace />;
  return <Navigate to={user?.perfil === 'admin' ? '/' : '/amostras'} replace />;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <DefaultRedirect /> : <LoginPage />} />
      <Route path="/primeiro-acesso" element={<PrimeiroAcessoRoute><PrimeiroAcessoPage /></PrimeiroAcessoRoute>} />

      {/* Admin-only */}
      <Route path="/"          element={<PrivateRoute adminOnly><AppLayout><DashboardPage /></AppLayout></PrivateRoute>} />
      <Route path="/analitico" element={<PrivateRoute adminOnly><AppLayout><AnaliticoPage /></AppLayout></PrivateRoute>} />
      <Route path="/usuarios"  element={<PrivateRoute adminOnly><AppLayout><UsuariosPage /></AppLayout></PrivateRoute>} />

      {/* All authenticated */}
      <Route path="/amostras"     element={<PrivateRoute><AppLayout><AmostrasPage /></AppLayout></PrivateRoute>} />
      <Route path="/retirada"     element={<PrivateRoute><AppLayout><RetiradaPage /></AppLayout></PrivateRoute>} />
      <Route path="/apresentacao" element={<PrivateRoute><AppLayout><ApresentacaoPage /></AppLayout></PrivateRoute>} />
      <Route path="/historico/:id"element={<PrivateRoute><AppLayout><HistoricoPage /></AppLayout></PrivateRoute>} />
      <Route path="/historico"    element={<PrivateRoute><AppLayout><HistoricoPage /></AppLayout></PrivateRoute>} />
      <Route path="/perfil"       element={<PrivateRoute><AppLayout><PerfilPage /></AppLayout></PrivateRoute>} />

      <Route path="*" element={<PrivateRoute><DefaultRedirect /></PrivateRoute>} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/amostras">
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
