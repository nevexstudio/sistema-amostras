import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import logo from '../assets/logo.png';

const ADMIN_NAV = [
  { section: 'Painel' },
  { to: '/',            label: 'Dashboard' },
  { to: '/analitico',   label: 'Analítico' },
  { section: 'Amostras' },
  { to: '/amostras',    label: 'Catálogo' },
  { to: '/retirada',    label: 'Retirada' },
  { to: '/apresentacao',label: 'Apresentação' },
  { to: '/historico',   label: 'Histórico' },
  { section: 'Gestão' },
  { to: '/usuarios',    label: 'Usuários' },
];

const CONSULTOR_NAV = [
  { section: 'Meu Painel' },
  { to: '/amostras',    label: 'Catálogo de Amostras' },
  { to: '/retirada',    label: 'Retirar Amostra' },
  { to: '/apresentacao',label: 'Registrar Apresentação' },
  { to: '/historico',   label: 'Meu Histórico' },
];

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function imgUrl(url) {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `${API_BASE}${url}`;
}

export default function Sidebar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  if (user?.precisa_trocar_senha && user?.provider !== 'microsoft') return null;

  const nav = isAdmin ? ADMIN_NAV : CONSULTOR_NAV;
  const initials = user?.nome?.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';
  const [fotoPerfil, setFotoPerfil] = useState(null);

  useEffect(() => {
    if (!user) return;
    api.get('/perfil')
      .then(r => setFotoPerfil(r.data.foto_perfil_url || null))
      .catch(() => {});
  }, [user]);

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-inner" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px 0' }}>
          <NavLink to="/amostras">
            <img src={logo} alt="Logo" style={{ width: 120, objectFit: 'contain', cursor: 'pointer' }} />
          </NavLink>
        </div>
      </div>

      <nav className="sidebar-nav">
        {nav.map((item, i) =>
          item.section ? (
            <div key={i} className="nav-section" style={{ marginTop: i === 0 ? 0 : 8 }}>{item.section}</div>
          ) : (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              {item.label}
            </NavLink>
          )
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="user-pill">
          <div
            className="user-avatar"
            onClick={() => navigate('/perfil')}
            title="Ver meu perfil"
            style={{ cursor: 'pointer', padding: 0, overflow: 'hidden', flexShrink: 0 }}
          >
            {fotoPerfil ? (
              <img
                src={imgUrl(fotoPerfil)}
                alt="Foto de perfil"
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', display: 'block' }}
              />
            ) : initials}
          </div>
          <div className="user-info" style={{ cursor: 'pointer' }} onClick={() => navigate('/perfil')}>
            <div className="user-name">{user?.nome}</div>
            <div className="user-role">{user?.perfil}</div>
          </div>
          <button className="logout-btn" onClick={() => { logout(); navigate('/login'); }} title="Sair">⏻</button>
        </div>
      </div>
    </aside>
  );
}
