import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import logo from '../assets/logo.png';

function CheckIcon({ ok }) {
  return (
    <span style={{ marginRight: 6, color: ok ? '#22c55e' : 'var(--text-dim)', fontSize: 13 }}>
      {ok ? '✓' : '○'}
    </span>
  );
}

function EyeIcon({ visible }) {
  return visible ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

export default function PrimeiroAcessoPage() {
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarNova, setMostrarNova] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();

  const regras = {
    minimo: novaSenha.length >= 8,
    maiuscula: /[A-Z]/.test(novaSenha),
    minuscula: /[a-z]/.test(novaSenha),
    numero: /[0-9]/.test(novaSenha),
    simbolo: /[^A-Za-z0-9]/.test(novaSenha),
    confirmacao: novaSenha.length > 0 && novaSenha === confirmarSenha,
  };

  const tudo = Object.values(regras).every(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    if (!novaSenha || !confirmarSenha) {
      setErro('Preencha todos os campos');
      return;
    }
    if (!tudo) {
      if (!regras.confirmacao) { setErro('As senhas não conferem'); return; }
      setErro('A senha precisa conter letra maiúscula, minúscula, número e símbolo');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/alterar-senha-primeiro-acesso', {
        nova_senha: novaSenha,
        confirmar_senha: confirmarSenha,
      });
      setSucesso(true);
      updateUser({ precisa_trocar_senha: false });
      setTimeout(() => {
        navigate(user?.perfil === 'admin' ? '/' : '/amostras', { replace: true });
      }, 2000);
    } catch (err) {
      setErro(err.response?.data?.error || 'Erro ao alterar senha');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      padding: 20,
    }}>
      {/* Grid overlay */}
      <div style={{
        position: 'fixed', inset: 0, opacity: 0.04, pointerEvents: 'none',
        backgroundImage: 'linear-gradient(var(--border) 1px,transparent 1px),linear-gradient(90deg,var(--border) 1px,transparent 1px)',
        backgroundSize: '40px 40px',
      }} />

      <div style={{ width: '100%', maxWidth: 440, position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img src={logo} alt="Logo" style={{ width: 140, objectFit: 'contain' }} />
        </div>

        <div style={{
          background: 'var(--card)',
          border: '1px solid var(--border-light)',
          borderRadius: 14,
          padding: 32,
          boxShadow: 'var(--shadow)',
        }}>
          {/* Cabeçalho */}
          <div style={{ marginBottom: 24 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 48, height: 48, borderRadius: 12,
              background: 'rgba(59,130,246,0.12)', marginBottom: 14,
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </div>
            <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>
              Defina sua senha
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Por segurança, cadastre uma senha definitiva para sua conta
              {user?.nome ? <><br /><strong style={{ color: 'var(--text)' }}>{user.nome}</strong></> : ''}.
            </p>
          </div>

          {sucesso ? (
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: 12, padding: '20px 0', textAlign: 'center',
            }}>
              <div style={{
                width: 56, height: 56, borderRadius: '50%',
                background: 'rgba(34,197,94,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#22c55e' }}>
                Sua senha foi alterada com sucesso.
              </p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Redirecionando...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {erro && <div className="alert alert-error">{erro}</div>}

              {/* Nova senha */}
              <div className="form-group">
                <label>Nova senha</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={mostrarNova ? 'text' : 'password'}
                    placeholder="Mínimo 8 caracteres"
                    value={novaSenha}
                    onChange={e => setNovaSenha(e.target.value)}
                    autoFocus
                    autoComplete="new-password"
                    style={{ paddingRight: 42 }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarNova(v => !v)}
                    style={{
                      position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text-muted)', padding: 0, display: 'flex',
                    }}
                    tabIndex={-1}
                  >
                    <EyeIcon visible={mostrarNova} />
                  </button>
                </div>
              </div>

              {/* Confirmar senha */}
              <div className="form-group">
                <label>Confirmar senha</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={mostrarConfirmar ? 'text' : 'password'}
                    placeholder="Repita a nova senha"
                    value={confirmarSenha}
                    onChange={e => setConfirmarSenha(e.target.value)}
                    autoComplete="new-password"
                    style={{ paddingRight: 42 }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarConfirmar(v => !v)}
                    style={{
                      position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text-muted)', padding: 0, display: 'flex',
                    }}
                    tabIndex={-1}
                  >
                    <EyeIcon visible={mostrarConfirmar} />
                  </button>
                </div>
              </div>

              {/* Checklist de regras */}
              {novaSenha.length > 0 && (
                <div style={{
                  background: 'var(--bg)', border: '1px solid var(--border-light)',
                  borderRadius: 8, padding: '12px 14px', fontSize: 13,
                  display: 'flex', flexDirection: 'column', gap: 5,
                }}>
                  <div style={{ color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Requisitos
                  </div>
                  {[
                    [regras.minimo,    'Mínimo 8 caracteres'],
                    [regras.maiuscula, 'Letra maiúscula'],
                    [regras.minuscula, 'Letra minúscula'],
                    [regras.numero,    'Número'],
                    [regras.simbolo,   'Símbolo (ex: @, #, !)'],
                    [regras.confirmacao,'Senhas conferem'],
                  ].map(([ok, label]) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', color: ok ? 'var(--text)' : 'var(--text-muted)' }}>
                      <CheckIcon ok={ok} />
                      {label}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || !tudo}
                style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 14, marginTop: 4 }}
              >
                {loading
                  ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Salvando...</>
                  : 'Definir senha e entrar'}
              </button>
            </form>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button
            onClick={() => { logout(); navigate('/login'); }}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 13, color: 'var(--text-dim)',
            }}
          >
            Sair e voltar ao login
          </button>
        </div>
      </div>
    </div>
  );
}
