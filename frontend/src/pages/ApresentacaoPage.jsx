// src/pages/ApresentacaoPage.jsx
import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import Topbar from '../components/Topbar';

const today = () => new Date().toISOString().split('T')[0];

const EMPTY_FORM = {
  movimentacao_id:'', cliente_nome:'', empresa:'', cnpj:'', filial:'',
  data_apresentacao: today(), forma_apresentacao:'presencial',
  feedback:'', resultado:'interessado', chance_fechamento:50, proximo_passo:''
};

const EMPTY_DESFECHO = {
  desfecho_status:'venda', desfecho_motivo:'', desfecho_data: today(), desfecho_observacao:''
};

const RESULTADO_COLORS = {
  venda:'var(--green)', interessado:'var(--blue)', negociacao:'var(--purple)',
  proposta:'var(--yellow)', sem_interesse:'var(--red)',
};

// ─── Helper: verifica se a previsão vence nas próximas 12h ───────────────────
function horasRestantes(previsaoStr) {
  if (!previsaoStr) return null;
  const dtStr = (previsaoStr.includes('T') || previsaoStr.includes(' '))
    ? previsaoStr.replace(' ', 'T')
    : `${previsaoStr}T23:59:59`;
  const dtDev = new Date(dtStr);
  if (isNaN(dtDev.getTime())) return null;
  const ms = dtDev.getTime() - Date.now();
  return ms / (1000 * 60 * 60); // horas (pode ser negativo se vencido)
}

function isProximoVencimento(previsaoStr) {
  const h = horasRestantes(previsaoStr);
  return h !== null && h >= 0 && h <= 12;
}

function isVencido(previsaoStr) {
  const h = horasRestantes(previsaoStr);
  return h !== null && h < 0;
}

// ─── Badge de prazo ───────────────────────────────────────────────────────────
function PrazoBadge({ previsao_devolucao }) {
  if (!previsao_devolucao) return null;
  const h = horasRestantes(previsao_devolucao);
  if (h === null) return null;

  if (h < 0) {
    return (
      <span style={{
        fontSize:10, fontWeight:700, padding:'2px 7px', borderRadius:999,
        background:'var(--red-bg)', color:'var(--red)',
        border:'1px solid var(--red)', letterSpacing:'0.3px',
      }}>
        ⚠ VENCIDA
      </span>
    );
  }
  if (h <= 12) {
    const hStr = h < 1 ? `${Math.ceil(h * 60)}min` : `${Math.floor(h)}h`;
    return (
      <span style={{
        fontSize:10, fontWeight:700, padding:'2px 7px', borderRadius:999,
        background:'#fffbeb', color:'#92400e',
        border:'1px solid #f59e0b', letterSpacing:'0.3px',
      }}>
        ⏰ Devolve em até {hStr}
      </span>
    );
  }
  return null;
}

// ─── Estilos do combobox ──────────────────────────────────────────────────────
const CS = {
  comboWrap: { position: 'relative' },
  comboInput: {
    width: '100%', padding: '10px 40px 10px 14px', borderRadius: 12,
    border: '1.5px solid var(--border, rgba(255,255,255,0.1))',
    background: 'var(--input-bg, rgba(255,255,255,0.04))',
    color: 'var(--text, #e8eaf0)', fontSize: 13.5, outline: 'none',
    transition: 'border-color 0.18s, box-shadow 0.18s', boxSizing: 'border-box',
  },
  inputFocus: {
    borderColor: 'var(--blue, #4f8ef7)',
    boxShadow: '0 0 0 3px rgba(79,142,247,0.15)',
  },
  comboClear: {
    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
    background: 'none', border: 'none', color: 'var(--text-muted, #8b8fa8)',
    cursor: 'pointer', fontSize: 15, padding: 2, lineHeight: 1,
    display: 'flex', alignItems: 'center',
  },
  dropdown: {
    position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
    background: 'var(--card, #1a1d27)',
    border: '1.5px solid var(--border, rgba(255,255,255,0.12))',
    borderRadius: 14, boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
    zIndex: 100, overflow: 'hidden', maxHeight: 260, overflowY: 'auto',
  },
  dropdownItem: (h) => ({
    padding: '10px 14px', cursor: 'pointer',
    background: h ? 'rgba(79,142,247,0.12)' : 'transparent',
    transition: 'background 0.12s',
    borderBottom: '1px solid var(--border, rgba(255,255,255,0.05))',
    display: 'flex', flexDirection: 'column', gap: 3,
  }),
  itemName: { fontSize: 13, color: 'var(--text, #e8eaf0)', fontWeight: 500 },
  itemMeta: { fontSize: 11, color: 'var(--text-muted, #8b8fa8)', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  mono: { fontFamily: "'JetBrains Mono', 'Fira Code', monospace", fontSize: 11.5, color: 'var(--text-muted, #8b8fa8)' },
  selectedCard: {
    borderRadius: 12, padding: '10px 14px',
    background: 'rgba(79,142,247,0.08)', border: '1.5px solid rgba(79,142,247,0.22)',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
  },
  selectedName: { fontSize: 13, fontWeight: 600, color: 'var(--text, #e8eaf0)' },
  selectedCode: { fontSize: 11, color: 'var(--text-muted, #8b8fa8)', fontFamily: 'monospace', marginTop: 2 },
};

// ─── Combobox de movimentação ─────────────────────────────────────────────────
function MovCombobox({ items, allItems, value, onChange }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selected = value ? allItems.find(m => String(m.id) === String(value)) : null;

  const filtered = query.trim().length > 0
    ? allItems.filter(m =>
        m.codigo_interno?.toLowerCase().includes(query.toLowerCase()) ||
        m.produto_nome?.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 12)
    : items.slice(0, 12);

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectItem = (m) => { onChange(String(m.id)); setQuery(''); setOpen(false); };
  const clear = () => { onChange(''); setQuery(''); inputRef.current?.focus(); };

  const handleKey = (e) => {
    if (!open) { if (e.key === 'ArrowDown' || e.key === 'Enter') setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlighted(h => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { if (filtered[highlighted]) selectItem(filtered[highlighted]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  if (selected) {
    return (
      <div style={CS.selectedCard}>
        <div>
          <div style={CS.selectedName}>
            {isVencido(selected.previsao_devolucao) ? '🚨 ' : isProximoVencimento(selected.previsao_devolucao) ? '⏰ ' : ''}
            {selected.produto_nome}
          </div>
          <div style={CS.selectedCode}>{selected.codigo_interno}</div>
          {selected.previsao_devolucao && (
            <div style={{ marginTop: 4, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <PrazoBadge previsao_devolucao={selected.previsao_devolucao} />
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Previsão: {selected.previsao_devolucao}
              </span>
            </div>
          )}
        </div>
        <button style={CS.comboClear} onClick={clear} title="Trocar movimentação">✕</button>
      </div>
    );
  }

  return (
    <div style={CS.comboWrap} ref={wrapRef}>
      <input
        ref={inputRef}
        style={{
          ...CS.comboInput,
          ...(focused ? CS.inputFocus : {}),
          borderColor: open ? 'var(--blue, #4f8ef7)' : undefined,
          boxShadow: open ? '0 0 0 3px rgba(79,142,247,0.15)' : undefined,
        }}
        placeholder="Pesquisar por código ou produto..."
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); setHighlighted(0); }}
        onFocus={() => { setFocused(true); setOpen(true); }}
        onBlur={() => setFocused(false)}
        onKeyDown={handleKey}
        autoComplete="off"
      />
      <span style={{ position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 14, pointerEvents: 'none', color: 'var(--text-muted, #8b8fa8)' }}>
        {open ? '▲' : '▾'}
      </span>
      {open && (
        <div style={CS.dropdown}>
          {filtered.length === 0 ? (
            <div style={{ padding: '12px 14px', color: 'var(--text-muted, #8b8fa8)', fontSize: 13 }}>
              Nenhum resultado encontrado
            </div>
          ) : filtered.map((m, i) => {
            const vencida = isVencido(m.previsao_devolucao);
            const proxima = isProximoVencimento(m.previsao_devolucao);
            return (
              <div
                key={m.id}
                style={CS.dropdownItem(i === highlighted)}
                onMouseEnter={() => setHighlighted(i)}
                onMouseDown={() => selectItem(m)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={CS.itemName}>
                    {vencida ? '🚨 ' : proxima ? '⏰ ' : ''}{m.produto_nome}
                  </span>
                  <span style={CS.mono}>{m.codigo_interno}</span>
                </div>
                {(vencida || proxima || m.previsao_devolucao) && (
                  <div style={CS.itemMeta}>
                    {vencida
                      ? <span style={{ color: 'var(--red, #f87171)' }}>⚠ VENCIDA</span>
                      : proxima
                        ? <span style={{ color: '#f59e0b' }}>⏰ Vence em {Math.ceil(horasRestantes(m.previsao_devolucao))}h</span>
                        : <span>Previsão: {m.previsao_devolucao}</span>
                    }
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Painel de alertas ────────────────────────────────────────────────────────
function AlertasPrazoPanel({ movAtivas, onSelectMov }) {
  const criticas = movAtivas.filter(m => isVencido(m.previsao_devolucao));
  const proximas = movAtivas.filter(m => isProximoVencimento(m.previsao_devolucao));

  if (criticas.length === 0 && proximas.length === 0) return null;

  return (
    <div style={{
      background:'#fffbeb', border:'1px solid #f59e0b', borderRadius:8,
      padding:'14px 18px', marginBottom:18,
    }}>
      <div style={{ fontWeight:700, fontSize:13, color:'#92400e', marginBottom:8 }}>
        ⏰ {criticas.length > 0 ? '🚨 Atenção — amostras vencidas e próximas do prazo' : 'Amostras próximas do prazo de devolução'}
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
        {[...criticas, ...proximas].map(m => (
          <div key={m.id} style={{
            display:'flex', alignItems:'center', gap:10, flexWrap:'wrap',
            padding:'6px 10px', background:'rgba(255,255,255,0.7)', borderRadius:6,
            cursor:'pointer',
          }} onClick={() => onSelectMov(m.id)}>
            <span style={{ fontFamily:'monospace', fontSize:12, color:'#374151' }}>{m.codigo_interno}</span>
            <span style={{ fontSize:13, fontWeight:600, color:'#111', flex:1 }}>{m.produto_nome}</span>
            <PrazoBadge previsao_devolucao={m.previsao_devolucao} />
            <span style={{ fontSize:11, color:'#6b7280' }}>
              Previsão: {m.previsao_devolucao}
            </span>
            <span style={{
              fontSize:11, color:'var(--blue)', fontWeight:600, cursor:'pointer',
              textDecoration:'underline',
            }}>
              Selecionar →
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function ApresentacaoPage() {
  const [apresentacoes, setApresentacoes] = useState([]);
  const [movAtivas, setMovAtivas]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [form, setForm]                   = useState(EMPTY_FORM);
  const [error, setError]                 = useState('');
  const [success, setSuccess]             = useState('');
  const [filterResultado, setFilterResultado] = useState('');
  const [filtroPrazo, setFiltroPrazo]     = useState(false); // novo filtro

  // Desfecho modal
  const [desfechoModal, setDesfechoModal]   = useState(false);
  const [desfechoApresId, setDesfechoApresId] = useState(null);
  const [desfechoForm, setDesfechoForm]     = useState(EMPTY_DESFECHO);
  const [savingDesfecho, setSavingDesfecho] = useState(false);
  const [desfechoError, setDesfechoError]   = useState('');

  const fetchAll = async () => {
    const params = filterResultado ? { resultado: filterResultado } : {};
    const [a, m] = await Promise.all([
      api.get('/apresentacoes', { params }),
      api.get('/apresentacoes/movimentacoes-ativas'),
    ]);
    setApresentacoes(a.data);
    setMovAtivas(m.data);
  };

  useEffect(() => { fetchAll().finally(() => setLoading(false)); }, [filterResultado]);

  const notify = (msg, isErr = false) => {
    if (isErr) { setError(msg); setSuccess(''); } else { setSuccess(msg); setError(''); }
    setTimeout(() => { setError(''); setSuccess(''); }, 5000);
  };

  const handleSave = async () => {
    setError('');
    if (!form.movimentacao_id) { notify('Selecione uma movimentação', true); return; }
    if (!form.cliente_nome)    { notify('Informe o nome do cliente', true); return; }
    setSaving(true);
    try {
      await api.post('/apresentacoes', form);
      notify('Apresentação registrada com sucesso!');
      setForm(EMPTY_FORM);
      fetchAll();
    } catch (err) {
      notify(err.response?.data?.error || err.message || 'Erro ao registrar', true);
    } finally { setSaving(false); }
  };

  const openDesfecho = (apr) => {
    setDesfechoApresId(apr.id);
    setDesfechoForm({ ...EMPTY_DESFECHO, desfecho_data: today() });
    setDesfechoError('');
    setDesfechoModal(true);
  };

  const handleSaveDesfecho = async () => {
    setDesfechoError('');
    if (desfechoForm.desfecho_status === 'sem_venda' && !desfechoForm.desfecho_motivo?.trim()) {
      setDesfechoError('Informe o motivo quando não houve venda'); return;
    }
    setSavingDesfecho(true);
    try {
      await api.put(`/apresentacoes/${desfechoApresId}/desfecho`, desfechoForm);
      setDesfechoModal(false);
      notify('Desfecho registrado com sucesso!');
      fetchAll();
    } catch (err) {
      setDesfechoError(err.response?.data?.error || err.message || 'Erro ao registrar desfecho');
    } finally { setSavingDesfecho(false); }
  };

  // Movimentações com alerta de prazo
  const movComAlerta = movAtivas.filter(m =>
    isProximoVencimento(m.previsao_devolucao) || isVencido(m.previsao_devolucao)
  );

  // Movimentações exibidas no select (com filtro opcional)
  const movExibidas = filtroPrazo ? movComAlerta : movAtivas;

  if (loading) return (
    <>
      <Topbar title="Apresentações" />
      <div className="loading-center"><div className="spinner" /></div>
    </>
  );

  return (
    <>
      <Topbar title="Apresentações" />
      <div className="page-body">
        {error   && <div className="alert alert-error"   style={{ marginBottom:16 }}>{error}</div>}
        {success && <div className="alert alert-success" style={{ marginBottom:16 }}>{success}</div>}

        {/* ── Painel de alertas de prazo ────────────────────────────────── */}
        <AlertasPrazoPanel
          movAtivas={movAtivas}
          onSelectMov={id => setForm(f => ({ ...f, movimentacao_id: String(id) }))}
        />

        <div className="grid-2">
          {/* ── Formulário ─────────────────────────────────────────────────── */}
          <div className="card">
            <h3 style={{ fontSize:15, fontWeight:600, marginBottom:20, display:'flex', justifyContent:'center' }}>
              Registrar Apresentação
            </h3>
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div className="form-group">
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
                  <label style={{ margin:0 }}>Movimentação (Amostra em Uso) *</label>
                  {movComAlerta.length > 0 && (
                    <button
                      onClick={() => setFiltroPrazo(f => !f)}
                      style={{
                        fontSize:11, padding:'2px 8px', borderRadius:999,
                        border:'1px solid', cursor:'pointer',
                        background: filtroPrazo ? '#fffbeb' : 'transparent',
                        color: filtroPrazo ? '#92400e' : 'var(--text-muted)',
                        borderColor: filtroPrazo ? '#f59e0b' : 'var(--border)',
                        fontFamily:'inherit', fontWeight: filtroPrazo ? 700 : 400,
                      }}>
                      {filtroPrazo ? '⏰ Próximas do prazo' : '⏰ Filtrar próximas do prazo'}
                    </button>
                  )}
                </div>
                <MovCombobox
                  items={movExibidas}
                  allItems={movAtivas}
                  value={form.movimentacao_id}
                  onChange={id => setForm(f => ({ ...f, movimentacao_id: id }))}
                />
                {movAtivas.length === 0 && (
                  <span className="form-hint" style={{ color:'var(--yellow)' }}>
                    ⚠ Você precisa retirar uma amostra antes de registrar uma apresentação
                  </span>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Nome do Cliente *</label>
                  <input value={form.cliente_nome}
                    onChange={e => setForm(f => ({ ...f, cliente_nome: e.target.value }))}
                    placeholder="Nome do contato" />
                </div>
                <div className="form-group">
                  <label>Empresa</label>
                  <input value={form.empresa}
                    onChange={e => setForm(f => ({ ...f, empresa: e.target.value }))}
                    placeholder="Empresa do cliente" />
                </div>
                <div className="form-group">
                  <label>CNPJ</label>
                  <input value={form.cnpj}
                    onChange={e => setForm(f => ({ ...f, cnpj: e.target.value }))}
                    placeholder="00.000.000/0000-00" />
                </div>
                <div className="form-group">
                  <label>Filial</label>
                  <input value={form.filial}
                    onChange={e => setForm(f => ({ ...f, filial: e.target.value }))}
                    placeholder="Ex: SP, Matriz, Unidade Sul" />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Data da Apresentação *</label>
                  <input type="date" value={form.data_apresentacao}
                    onChange={e => setForm(f => ({ ...f, data_apresentacao: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Forma</label>
                  <select value={form.forma_apresentacao}
                    onChange={e => setForm(f => ({ ...f, forma_apresentacao: e.target.value }))}>
                    <option value="presencial">Presencial</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="online">Online/Vídeo</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Resultado *</label>
                <select value={form.resultado}
                  onChange={e => setForm(f => ({ ...f, resultado: e.target.value }))}>
                  <option value="interessado">Interessado</option>
                  <option value="negociacao">Em Negociação</option>
                  <option value="proposta">Proposta Enviada</option>
                  <option value="venda">Venda Concluída</option>
                  <option value="sem_interesse">Sem Interesse</option>
                </select>
              </div>

              <div className="form-group">
                <label>Chance de Fechamento: {form.chance_fechamento}%</label>
                <input type="range" min="0" max="100" step="5"
                  value={form.chance_fechamento}
                  onChange={e => setForm(f => ({ ...f, chance_fechamento: parseInt(e.target.value) }))} />
              </div>

              <div className="form-group">
                <label>Feedback do Cliente</label>
                <textarea rows="2" value={form.feedback}
                  onChange={e => setForm(f => ({ ...f, feedback: e.target.value }))}
                  placeholder="Observações sobre a reação do cliente..." />
              </div>

              <div className="form-group">
                <label>Próximo Passo</label>
                <input value={form.proximo_passo}
                  onChange={e => setForm(f => ({ ...f, proximo_passo: e.target.value }))}
                  placeholder="Ex: Ligar em 2 semanas, enviar proposta..." />
              </div>

              <button className="btn btn-primary" onClick={handleSave}
                disabled={saving || !form.movimentacao_id}
                style={{ justifyContent:'center', width:'100%' }}>
                {saving
                  ? <><span className="spinner" style={{ width:14, height:14 }} /> Salvando...</>
                  : '◎ Registrar Apresentação'}
              </button>
            </div>
          </div>

          {/* ── Lista de apresentações ──────────────────────────────────────── */}
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10 }}>
              <span className="section-title" style={{ flex:1 }}>Apresentações ({apresentacoes.length})</span>
              <select className="filter-select" value={filterResultado}
                onChange={e => setFilterResultado(e.target.value)} style={{ minWidth:130 }}>
                <option value="">Todos</option>
                <option value="venda">Venda</option>
                <option value="interessado">Interessado</option>
                <option value="negociacao">Negociação</option>
                <option value="proposta">Proposta</option>
                <option value="sem_interesse">Sem Interesse</option>
              </select>
            </div>
            <div style={{ maxHeight:560, overflowY:'auto' }}>
              {apresentacoes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">◎</div>
                  <h3>Nenhuma apresentação registrada</h3>
                </div>
              ) : apresentacoes.map(p => (
                <div key={p.id} style={{
                  padding:'14px 20px', borderBottom:'1px solid var(--border)',
                  display:'flex', flexDirection:'column', gap:6
                }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
                    <div style={{ fontWeight:600, fontSize:14 }}>{p.cliente_nome}</div>
                    <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                      <StatusBadge status={p.resultado} />
                      {p.resultado === 'negociacao' && !p.desfecho_status && (
                        <button className="btn btn-outline btn-sm" onClick={() => openDesfecho(p)}
                          title="Registrar desfecho da negociação"
                          style={{ fontSize:11, padding:'3px 8px' }}>
                          + Desfecho
                        </button>
                      )}
                      {p.desfecho_status && (
                        <span style={{
                          fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:999,
                          background: p.desfecho_status==='venda' ? 'var(--green-bg)' : 'var(--red-bg)',
                          color: p.desfecho_status==='venda' ? 'var(--green)' : 'var(--red)',
                        }}>
                          {p.desfecho_status === 'venda' ? '✅ Fechou' : '❌ Não fechou'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ fontSize:12, color:'var(--text-muted)', display:'flex', gap:10, flexWrap:'wrap' }}>
                    {p.empresa && <span>{p.empresa}</span>}
                    {p.filial && <span>· Filial: {p.filial}</span>}
                    <span>•</span>
                    <span>{p.forma_apresentacao}</span>
                    <span>•</span>
                    <span>{p.data_apresentacao}</span>
                    {p.consultor_nome && <><span>•</span><span>{p.consultor_nome}</span></>}
                  </div>

                  {p.desfecho_status === 'sem_venda' && p.desfecho_motivo && (
                    <div style={{ fontSize:12, color:'var(--red)', background:'var(--red-bg)', padding:'3px 8px', borderRadius:4 }}>
                      Motivo: {p.desfecho_motivo}
                    </div>
                  )}

                  {p.proximo_passo && (
                    <div style={{ fontSize:12, color:'var(--accent-bright)', background:'rgba(36,120,197,0.08)', padding:'3px 8px', borderRadius:4 }}>
                      → {p.proximo_passo}
                    </div>
                  )}

                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div className="progress-bar" style={{ flex:1, height:4 }}>
                      <div className="progress-fill" style={{
                        width:`${p.chance_fechamento}%`,
                        background: RESULTADO_COLORS[p.resultado] || 'var(--accent-bright)'
                      }} />
                    </div>
                    <span style={{ fontSize:11, color:'var(--text-muted)', minWidth:30 }}>{p.chance_fechamento}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Modal Desfecho ─────────────────────────────────────────────────── */}
      {desfechoModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setDesfechoModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <h3>Registrar Desfecho da Negociação</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDesfechoModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {desfechoError && <div className="alert alert-error">{desfechoError}</div>}

              <div className="form-group">
                <label>Resultado Final *</label>
                <div style={{ display:'flex', gap:10 }}>
                  {[['venda','✅ Fechou venda','var(--green)'],['sem_venda','❌ Não fechou','var(--red)']].map(([val, label, color]) => (
                    <button key={val}
                      onClick={() => setDesfechoForm(f => ({ ...f, desfecho_status: val }))}
                      style={{
                        flex:1, padding:'10px', borderRadius:8, cursor:'pointer',
                        border: desfechoForm.desfecho_status === val ? `2px solid ${color}` : '1px solid var(--border)',
                        background: desfechoForm.desfecho_status === val ? `${color}20` : 'var(--surface)',
                        color: desfechoForm.desfecho_status === val ? color : 'var(--text-muted)',
                        fontWeight:600, fontSize:13, fontFamily:'inherit', transition:'all .15s'
                      }}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {desfechoForm.desfecho_status === 'sem_venda' && (
                <div className="form-group">
                  <label>Motivo da não venda *</label>
                  <input value={desfechoForm.desfecho_motivo}
                    onChange={e => setDesfechoForm(f => ({ ...f, desfecho_motivo: e.target.value }))}
                    placeholder="Ex: Preço alto, concorrência, prazo..." />
                </div>
              )}

              <div className="form-group">
                <label>Data do Desfecho *</label>
                <input type="date" value={desfechoForm.desfecho_data}
                  onChange={e => setDesfechoForm(f => ({ ...f, desfecho_data: e.target.value }))} />
              </div>

              <div className="form-group">
                <label>Observação Final</label>
                <textarea rows="2" value={desfechoForm.desfecho_observacao}
                  onChange={e => setDesfechoForm(f => ({ ...f, desfecho_observacao: e.target.value }))}
                  placeholder="Detalhes adicionais sobre o desfecho..." />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setDesfechoModal(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleSaveDesfecho} disabled={savingDesfecho}>
                {savingDesfecho
                  ? <><span className="spinner" style={{ width:14, height:14 }} /> Salvando...</>
                  : 'Salvar Desfecho'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}