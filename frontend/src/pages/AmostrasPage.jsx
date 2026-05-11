import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import Topbar from '../components/Topbar';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api','') || '';
const STATUS_OPTS = ['disponivel','em_uso','com_cliente','perdida','descartada'];
const EMPTY_FORM = { codigo_interno:'', produto_nome:'', descricao:'', marca:'', categoria:'', quantidade:1, status:'' };

function QtyBar({ disp, emUso, comCli, perdida, total }) {
  if (!total) return null;
  return (
    <div style={{ display:'flex', gap:4, fontSize:10, flexWrap:'wrap' }}>
      {disp > 0     && <span style={{ color:'var(--green)',  background:'var(--green-bg)',  padding:'1px 6px', borderRadius:999 }}>✓ {disp} disp.</span>}
      {emUso > 0    && <span style={{ color:'var(--yellow)', background:'var(--yellow-bg)', padding:'1px 6px', borderRadius:999 }}>↗ {emUso} uso</span>}
      {comCli > 0   && <span style={{ color:'var(--blue)',   background:'var(--blue-bg)',   padding:'1px 6px', borderRadius:999 }}>◎ {comCli} cli.</span>}
      {perdida > 0  && <span style={{ color:'var(--red)',    background:'var(--red-bg)',    padding:'1px 6px', borderRadius:999 }}>✕ {perdida} perd.</span>}
    </div>
  );
}

function AmostraModal({ open, onClose, onSaved, editData }) {
  const [form, setForm]         = useState(EMPTY_FORM);
  const [fotoFile, setFotoFile] = useState(null);
  const [fichaFile, setFichaFile]= useState(null);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(editData ? {
      codigo_interno: editData.codigo_interno, produto_nome: editData.produto_nome,
      descricao: editData.descricao||'', marca: editData.marca||'',
      categoria: editData.categoria||'', quantidade: editData.quantidade, status: editData.status||''
    } : EMPTY_FORM);
    setFotoFile(null); setFichaFile(null); setError('');
    setFotoPreview(editData?.foto_url ? `${API_BASE}${editData.foto_url}` : null);
  }, [open, editData]);

  const handleSave = async () => {
    setError('');
    if (!form.codigo_interno?.trim()) { setError('Código interno é obrigatório'); return; }
    if (!form.produto_nome?.trim())   { setError('Nome do produto é obrigatório'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v !== '' && v != null) fd.append(k, v); });
      if (fotoFile)  fd.append('foto', fotoFile);
      if (fichaFile) fd.append('ficha_tecnica', fichaFile);
      if (editData)  await api.put(`/amostras/${editData.id}`, fd, { headers:{ 'Content-Type':'multipart/form-data' } });
      else           await api.post('/amostras', fd, { headers:{ 'Content-Type':'multipart/form-data' } });
      onSaved();
    } catch (err) { setError(err.response?.data?.error || err.message || 'Erro ao salvar'); }
    finally { setSaving(false); }
  };

  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <h3>{editData ? 'Editar Amostra' : 'Nova Amostra'}</h3>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-row">
            <div className="form-group">
              <label>Código Interno *</label>
              <input value={form.codigo_interno} disabled={!!editData}
                onChange={e => setForm(f => ({ ...f, codigo_interno:e.target.value }))} placeholder="AMS-001" />
            </div>
            <div className="form-group">
              <label>Quantidade</label>
              <input type="number" min="1" value={form.quantidade}
                onChange={e => setForm(f => ({ ...f, quantidade:parseInt(e.target.value)||1 }))} />
            </div>
          </div>
          <div className="form-group">
            <label>Nome do Produto *</label>
            <input value={form.produto_nome} onChange={e => setForm(f => ({ ...f, produto_nome:e.target.value }))} />
          </div>
          <div className="form-group">
            <label>Descrição</label>
            <textarea rows="2" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao:e.target.value }))} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Marca</label>
              <input value={form.marca} onChange={e => setForm(f => ({ ...f, marca:e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Categoria</label>
              <input value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria:e.target.value }))} />
            </div>
          </div>
          {editData && (
            <div className="form-group">
              <label>Status</label>
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status:e.target.value }))}>
                {STATUS_OPTS.map(s => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
              </select>
            </div>
          )}
          <div className="form-group">
            <label>Foto da Amostra</label>
            {fotoPreview && <img src={fotoPreview} alt="preview" className="img-preview" style={{ marginBottom:8 }} />}
            <input type="file" accept=".jpg,.jpeg,.png,.webp"
              onChange={e => { const f=e.target.files?.[0]; if(f){setFotoFile(f);setFotoPreview(URL.createObjectURL(f));}}} />
            <span className="form-hint">JPG, PNG, WEBP — máx 10 MB</span>
          </div>
          <div className="form-group">
            <label>Ficha Técnica</label>
            {editData?.ficha_tecnica_url && !fichaFile && (
              <a href={`${API_BASE}${editData.ficha_tecnica_url}`} target="_blank" rel="noreferrer"
                className="btn btn-outline btn-sm" style={{ width:'fit-content', marginBottom:8 }}>
                📄 Abrir ficha atual
              </a>
            )}
            <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx"
              onChange={e => setFichaFile(e.target.files?.[0]||null)} />
            <span className="form-hint">PDF, DOC, XLSX — máx 10 MB</span>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><span className="spinner" style={{ width:14,height:14 }} /> Salvando...</> : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AmostrasPage() {
  const [amostras, setAmostras] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filters, setFilters]   = useState({ status:'', search:'' });
  const [modalOpen, setModalOpen]= useState(false);
  const [editData, setEditData] = useState(null);
  const { isAdmin }             = useAuth();
  const navigate                = useNavigate();

  const fetchAmostras = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.search) params.search = filters.search;
      const r = await api.get('/amostras', { params });
      setAmostras(r.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAmostras(); }, [filters]);

  const [deleteModal, setDeleteModal] = useState(null); // {id, nome, status, temMovs}

  const openDeleteModal = async (a) => {
    // Check if has any movimentacoes
    try {
      const hist = await api.get(`/amostras/${a.id}/historico`);
      const temMovs = hist.data.movimentacoes?.length > 0;
      setDeleteModal({ id: a.id, nome: a.produto_nome, codigo: a.codigo_interno, status: a.status, temMovs });
    } catch { setDeleteModal({ id: a.id, nome: a.produto_nome, codigo: a.codigo_interno, status: a.status, temMovs: false }); }
  };

  const handleDelete = async (modo) => {
    const { id, nome } = deleteModal;
    try {
      const r = await api.delete(`/amostras/${id}?modo=${modo}`);
      setDeleteModal(null);
      fetchAmostras();
    } catch (err) { alert(err.response?.data?.error || 'Erro ao excluir'); }
  };

  return (
    <>
      <Topbar title={isAdmin ? 'Amostras' : 'Catálogo de Amostras'}>
        {isAdmin && (
          <button className="btn btn-primary btn-sm" onClick={() => { setEditData(null); setModalOpen(true); }}>
            + Nova Amostra
          </button>
        )}
      </Topbar>

      <div className="page-body">
        {!isAdmin && (
          <div className="alert alert-info" style={{ marginBottom:16, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            📋 Consulte as amostras disponíveis abaixo. Para retirar, vá em <strong> Retirar Amostra</strong>.
          </div>
        )}

        <div className="filters-bar">
          <input className="search-input" placeholder="🔍  Buscar por nome, código ou marca..."
            value={filters.search} onChange={e => setFilters(f => ({ ...f, search:e.target.value }))} />
          <select className="filter-select" value={filters.status}
            onChange={e => setFilters(f => ({ ...f, status:e.target.value }))}>
            <option value="">Todos os status</option>
            {STATUS_OPTS.map(s => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => setFilters({ status:'', search:'' })}>Limpar</button>
        </div>

        <div className="card" style={{ padding:0 }}>
          <div className="table-wrap">
            {loading ? (
              <div className="loading-center"><div className="spinner" /></div>
            ) : amostras.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">⬡</div>
                <h3>Nenhuma amostra encontrada</h3>
                <p>Ajuste os filtros</p>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th style={{ width:54 }}>Foto</th>
                    <th>Código</th><th>Produto</th><th>Marca</th><th>Categoria</th>
                    <th>Disponível</th><th>Estoque Detalhado</th><th>Status</th>
                    {isAdmin && <th>Ficha</th>}
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {amostras.map(a => (
                    <tr key={a.id}>
                      <td>
                        {a.foto_url
                          ? <img src={`${API_BASE}${a.foto_url}`} alt={a.produto_nome} className="img-thumb" />
                          : <div className="img-placeholder">📦</div>}
                      </td>
                      <td className="mono">{a.codigo_interno}</td>
                      <td>
                        <strong>{a.produto_nome}</strong>
                        {a.descricao && <div style={{ fontSize:11, color:'var(--text-dim)', marginTop:2 }}>
                          {a.descricao.length > 50 ? a.descricao.slice(0,50)+'…' : a.descricao}
                        </div>}
                      </td>
                      <td>{a.marca||'—'}</td>
                      <td>{a.categoria||'—'}</td>
                      <td>
                        <span style={{
                          fontSize:15, fontWeight:700, fontFamily:'JetBrains Mono, monospace',
                          color: a.quantidade_disponivel > 0 ? 'var(--green)' : 'var(--red)'
                        }}>{a.quantidade_disponivel}</span>
                        <span style={{ fontSize:11, color:'var(--text-dim)' }}> / {a.quantidade_total}</span>
                      </td>
                      <td>
                        <QtyBar disp={a.quantidade_disponivel} emUso={a.quantidade_em_uso}
                          comCli={a.quantidade_com_cliente} perdida={a.quantidade_perdida}
                          total={a.quantidade_total} />
                      </td>
                      <td><StatusBadge status={a.status} /></td>
                      {isAdmin && (
                        <td>
                          {a.ficha_tecnica_url
                            ? <a href={`${API_BASE}${a.ficha_tecnica_url}`} target="_blank" rel="noreferrer"
                                className="btn btn-outline btn-sm btn-icon" title="Abrir ficha">📄</a>
                            : <span style={{ color:'var(--text-dim)', fontSize:12 }}>—</span>}
                        </td>
                      )}
                      <td>
                        <div style={{ display:'flex', gap:5 }}>
                          <button className="btn btn-ghost btn-sm btn-icon" title="Histórico"
                            onClick={() => navigate(`/historico/${a.id}`)}>⊙</button>
                          {isAdmin && (
                            <button className="btn btn-ghost btn-sm btn-icon" title="Editar"
                              onClick={() => { setEditData(a); setModalOpen(true); }}>✎</button>
                          )}
                          {isAdmin && a.status !== 'descartada' && (
                            <button className="btn btn-danger btn-sm btn-icon" title="Excluir / Descartar"
                              onClick={() => openDeleteModal(a)}>🗑</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {isAdmin && (
        <AmostraModal open={modalOpen} onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); fetchAmostras(); }}
          editData={editData} />
      )}

      {/* ── Modal de exclusão ──────────────────────────────────────── */}
      {deleteModal && (
        <div className="modal-overlay" onClick={e => e.target===e.currentTarget && setDeleteModal(null)}>
          <div className="modal" style={{ maxWidth:460 }}>
            <div className="modal-header">
              <h3>Excluir Amostra</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDeleteModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom:4 }}>
                <strong style={{ color:'var(--text)' }}>{deleteModal.nome}</strong>
                <span className="mono" style={{ marginLeft:8, fontSize:12 }}>{deleteModal.codigo}</span>
              </div>
              <p style={{ fontSize:13, color:'var(--text-muted)', marginBottom:16 }}>
                Escolha como deseja remover esta amostra do sistema:
              </p>

              <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                {/* Descartar */}
                {deleteModal.status !== 'descartada' && (
                  <div style={{
                    padding:'14px 16px', border:'1px solid var(--border)', borderRadius:8,
                    background:'var(--surface)', cursor:'pointer'
                  }} onClick={() => handleDelete('descartar')}>
                    <div style={{ fontWeight:700, color:'var(--yellow)', marginBottom:4 }}>📦 Descartar (recomendado)</div>
                    <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                      Marca como descartada e preserva todo o histórico de movimentações e apresentações.
                      {deleteModal.temMovs && <span style={{ color:'var(--green)' }}> ✓ Esta amostra possui histórico.</span>}
                    </div>
                  </div>
                )}

                {/* Excluir permanente */}
                <div style={{
                  padding:'14px 16px', border:'1px solid rgba(248,113,113,0.3)', borderRadius:8,
                  background:'var(--red-bg)', cursor: deleteModal.temMovs ? 'not-allowed' : 'pointer',
                  opacity: deleteModal.temMovs ? 0.5 : 1,
                }} onClick={() => !deleteModal.temMovs && handleDelete('permanente')}>
                  <div style={{ fontWeight:700, color:'var(--red)', marginBottom:4 }}>🗑 Excluir permanentemente</div>
                  <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                    {deleteModal.temMovs
                      ? '⚠ Não disponível: esta amostra possui movimentações registradas. Use "Descartar" para manter o histórico.'
                      : 'Remove completamente do banco de dados. Não pode ser desfeito. Só disponível se não houver movimentações.'}
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setDeleteModal(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
