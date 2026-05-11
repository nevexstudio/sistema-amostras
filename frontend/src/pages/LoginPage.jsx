import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isMicrosoftEnabled } from '../auth/msalConfig';
import logo from '../assets/logo.png';

function MicrosoftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="9" height="9" fill="#F25022"/>
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00"/>
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF"/>
      <rect x="11" y="11" width="9" height="9" fill="#FFB900"/>
    </svg>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMs, setLoadingMs] = useState(false);
  const [error, setError] = useState('');
  const { login, loginMicrosoft } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !senha) { setError('Preencha todos os campos'); return; }
    setLoading(true); setError('');
    try {
      const data = await login(email, senha);
      if (data.usuario?.precisa_trocar_senha && data.usuario?.provider !== 'microsoft') {
        navigate('/primeiro-acesso');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Credenciais inválidas');
    } finally {
      setLoading(false);
    }
  };

  const handleMicrosoftLogin = async () => {
    setLoadingMs(true); setError('');
    try {
      await loginMicrosoft();
      navigate('/');
    } catch (err) {
      if (err.name === 'BrowserAuthError' || err.name === 'InteractionRequiredAuthError') {
        setError('Login Microsoft cancelado ou bloqueado pelo navegador');
      } else {
        setError(err.response?.data?.error || err.message || 'Erro ao autenticar com Microsoft');
      }
    } finally {
      setLoadingMs(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)', padding: 20,
    }}>
      {/* Grid overlay */}
      <div style={{
        position: 'fixed', inset: 0, opacity: 0.04, pointerEvents: 'none',
        backgroundImage: 'linear-gradient(var(--border) 1px,transparent 1px),linear-gradient(90deg,var(--border) 1px,transparent 1px)',
        backgroundSize: '40px 40px',
      }} />

      <div style={{ width: '100%', maxWidth: 400, position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src={logo}
            alt="Logo"
            style={{ width: 140, objectFit: 'contain' }}
          />
        </div>

        <div style={{
          background: 'var(--card)', border: '1px solid var(--border-light)',
          borderRadius: 14, padding: 32, boxShadow: 'var(--shadow)',
        }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label>Email</label>
              <input type="email" placeholder="seu@email.com" value={email}
                onChange={e => setEmail(e.target.value)} autoFocus autoComplete="email" />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input type="password" placeholder="••••••••" value={senha}
                onChange={e => setSenha(e.target.value)} autoComplete="current-password" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading || loadingMs}
              style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 14, marginTop: 4 }}>
              {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Entrando...</> : 'Entrar'}
            </button>
          </form>

          {isMicrosoftEnabled && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
                <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
                <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>ou</span>
                <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
              </div>

              <button
                type="button"
                onClick={handleMicrosoftLogin}
                disabled={loading || loadingMs}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  gap: 10, padding: '11px 16px', fontSize: 14, fontWeight: 500,
                  background: 'var(--bg)', border: '1px solid var(--border-light)',
                  borderRadius: 8, color: 'var(--text)',
                  cursor: loadingMs ? 'not-allowed' : 'pointer',
                  transition: 'background 0.15s, border-color 0.15s',
                  opacity: loadingMs ? 0.7 : 1,
                }}
                onMouseEnter={e => { if (!loadingMs) e.currentTarget.style.background = 'var(--hover)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg)'; }}
              >
                {loadingMs
                  ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Autenticando...</>
                  : <><MicrosoftIcon /> Entrar com Microsoft</>
                }
              </button>
            </>
          )}
        </div>

        {/* Solicitar acesso */}
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>Não tem acesso? </span>
          <a
            href={[
              'mailto:caua.ribeiro@spequipamentos.com.br,igor.silva@protcap.com.br,kelly.castelhano@protcap.com.br,diogo.alessandro@casadoepi.com.br',
              '?subject=', encodeURIComponent('Solicitação de Acesso — Sistema de Amostras'),
              '&body=', encodeURIComponent(
                'Olá,\n\n' +
                'Gostaria de solicitar acesso ao Sistema de Amostras.\n\n' +
                'Nome completo: \n' +
                'E-mail: \n' +
                'Empresa / Setor: \n' +
                'Motivo da solicitação: \n\n' +
                'Aguardo o retorno.\n\n' +
                'Atenciosamente,'
              ),
            ].join('')}
            style={{
              fontSize: 13, color: 'var(--blue)', textDecoration: 'none', fontWeight: 600,
              borderBottom: '1px solid transparent', transition: 'border-color .15s',
            }}
            onMouseEnter={e => e.currentTarget.style.borderBottomColor = 'var(--blue)'}
            onMouseLeave={e => e.currentTarget.style.borderBottomColor = 'transparent'}
          >
            Solicitar acesso
          </a>
        </div>

      </div>
    </div>
  );
}
