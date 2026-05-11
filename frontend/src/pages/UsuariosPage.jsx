import React, { useEffect, useState } from 'react';
import api from '../services/api';
import Topbar from '../components/Topbar';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = { nome: '', email: '', senha: '', perfil: 'consultor' };

export default function UsuariosPage() {
  const { user: me } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null); // null = criar, objeto = editar
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(null); // id do usuário sendo toggleado
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    api.get('/auth/usuarios').then(r => { setUsuarios(r.data); setLoading(false); });
  };
  useEffect(() => { load(); }, []);

  function openCreate() {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setError('');
    setModal(true);
  }

  function openEdit(u) {
    setEditingUser(u);
    setForm({ nome: u.nome, email: u.email, senha: '', perfil: u.perfil });
    setError('');
    setModal(true);
  }

  function closeModal() {
    setModal(false);
    setEditingUser(null);
    setError('');
  }

  const handleSave = async () => {
    if (!form.nome || !form.email) { setError('Nome e email são obrigatórios'); return; }
    if (!editingUser && !form.senha) { setError('Senha é obrigatória para novo usuário'); return; }
    setSaving(true); setError('');
    try {
      if (editingUser) {
        await api.put(`/auth/usuarios/${editingUser.id}`, form);
        setSuccess('Usuário atualizado com sucesso!');
      } else {
        await api.post('/auth/usuarios', form);
        setSuccess('Usuário criado com sucesso!');
      }
      closeModal();
      setTimeout(() => setSuccess(''), 3000);
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAtivo = async (u) => {
    setToggling(u.id);
    try {
      const { data } = await api.patch(`/auth/usuarios/${u.id}/ativo`);
      setUsuarios(prev => prev.map(x => x.id === u.id ? { ...x, ativo: data.ativo } : x));
      setSuccess(`Usuário ${data.ativo ? 'ativado' : 'desativado'} com sucesso!`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setSuccess('');
      alert(err.response?.data?.error || 'Erro ao alterar status');
    } finally {
      setToggling(null);
    }
  };

  const ativos   = usuarios.filter(u => u.ativo);
  const inativos = usuarios.filter(u => !u.ativo);

  if (loading) return <><Topbar title="Gestão de Usuários" /><div className="loading-center"><div className="spinner" /></div></>;

  return (
    <>
      <Topbar title="Gestão de Usuários">
        <button className="btn btn-primary" onClick={openCreate}>+ Novo Usuário</button>
      </Topbar>

      <div className="page-body">
        {success && (
          <div style={{ marginBottom: 16, padding: '10px 16px', borderRadius: 8, background: 'var(--green-bg)', color: 'var(--green)', fontSize: 13, border: '1px solid rgba(34,197,94,.25)' }}>
            {success}
          </div>
        )}

        {/* Resumo */}
        <div className="stat-grid" style={{ marginBottom: 20 }}>
          {[
            ['Total',    usuarios.length, 'var(--blue)'],
            ['Ativos',   ativos.length,   'var(--green)'],
            ['Inativos', inativos.length, 'var(--red)'],
            ['Admins',   usuarios.filter(u => u.perfil === 'admin').length, 'var(--purple)'],
          ].map(([label, val, color]) => (
            <div className="stat-card" key={label} style={{ '--stat-color': color }}>
              <div className="stat-label">{label}</div>
              <div className="stat-value">{val}</div>
            </div>
          ))}
        </div>

        {/* Tabela */}
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Email</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th>Cadastro</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map(u => (
                  <tr key={u.id} style={{ opacity: u.ativo ? 1 : 0.55 }}>
                    <td style={{ fontWeight: 600 }}>{u.nome}</td>
                    <td className="mono" style={{ fontSize: 12 }}>{u.email}</td>
                    <td>
                      <span style={{
                        display: 'inline-block', padding: '2px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                        background: u.perfil === 'admin' ? 'var(--purple-bg)' : u.perfil === 'executivo' ? 'var(--green-bg)' : 'var(--blue-bg)',
                        color: u.perfil === 'admin' ? 'var(--purple)' : u.perfil === 'executivo' ? 'var(--green)' : 'var(--blue)',
                      }}>
                        {u.perfil === 'admin' ? 'Administrador' : u.perfil === 'executivo' ? 'Executivo' : 'Consultor'}
                      </span>
                    </td>
                    <td>
                      <span style={{
                        display: 'inline-block', padding: '2px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                        background: u.ativo ? 'var(--green-bg)' : 'var(--red-bg)',
                        color: u.ativo ? 'var(--green)' : 'var(--red)',
                      }}>
                        {u.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{u.created_at?.substring(0, 10)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-outline"
                          style={{ padding: '4px 12px', fontSize: 12 }}
                          onClick={() => openEdit(u)}
                        >
                          Editar
                        </button>
                        {u.id !== me?.id && (
                          <button
                            className="btn"
                            style={{
                              padding: '4px 12px', fontSize: 12,
                              background: u.ativo ? 'var(--red-bg)' : 'var(--green-bg)',
                              color: u.ativo ? 'var(--red)' : 'var(--green)',
                              border: `1px solid ${u.ativo ? 'rgba(248,113,113,.3)' : 'rgba(34,197,94,.3)'}`,
                            }}
                            onClick={() => handleToggleAtivo(u)}
                            disabled={toggling === u.id}
                          >
                            {toggling === u.id ? '...' : u.ativo ? 'Desativar' : 'Ativar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal">
            <div className="modal-header">
              <h3>{editingUser ? `Editar — ${editingUser.nome}` : 'Novo Usuário'}</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={closeModal}>✕</button>
            </div>
            <div className="modal-body">
              {error && (
                <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 6, background: 'var(--red-bg)', color: 'var(--red)', fontSize: 13 }}>
                  {error}
                </div>
              )}
              <div className="form-group">
                <label>Nome completo *</label>
                <input
                  value={form.nome}
                  onChange={e => setForm(f => ({ ...f, nome: e.target.value }))}
                  placeholder="Nome do usuário"
                />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="email@empresa.com"
                />
              </div>
              <div className="form-group">
                <label>{editingUser ? 'Nova senha (deixe em branco para manter)' : 'Senha provisória *'}</label>
                <input
                  type="password"
                  value={form.senha}
                  onChange={e => setForm(f => ({ ...f, senha: e.target.value }))}
                  placeholder={editingUser ? 'Nova senha (opcional)' : 'Mínimo 6 caracteres'}
                />
              </div>
              <div className="form-group">
                <label>Perfil</label>
                <select value={form.perfil} onChange={e => setForm(f => ({ ...f, perfil: e.target.value }))}>
                  <option value="consultor">Consultor</option>
                  <option value="executivo">Executivo</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={closeModal}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving
                  ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Salvando...</>
                  : editingUser ? 'Salvar Alterações' : 'Criar Usuário'
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
