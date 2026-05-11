import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import Topbar from '../components/Topbar';

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api', '') || '';
const today = () => new Date().toISOString().split('T')[0];
const addDays = (d, n) => { const dt = new Date(d); dt.setDate(dt.getDate() + n); return dt.toISOString().split('T')[0]; };

const EMPTY_RET = { amostra_id: '', quantidade: 1, data_retirada: today(), previsao_devolucao: addDays(today(), 7), observacao: '' };
const EMPTY_DEV = { movimentacao_id: '', data_devolucao: today(), condicao: 'boa', destino: 'estoque', observacao: '' };

/* ─── Inline styles ─────────────────────────────────────────────────────── */
const S = {
  page: {
    fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
  },
  card: {
    background: 'var(--card, #1a1d27)',
    borderRadius: 20,
    border: '1px solid var(--border, rgba(255,255,255,0.08))',
    boxShadow: '0 4px 32px rgba(0,0,0,0.25)',
    overflow: 'hidden',
  },
  cardHeader: {
    padding: '18px 24px 16px',
    borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: 'var(--text-muted, #8b8fa8)',
  },
  formBody: {
    padding: '20px 24px 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  label: {
    display: 'block',
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--text-muted, #8b8fa8)',
    marginBottom: 7,
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 12,
    border: '1.5px solid var(--border, rgba(255,255,255,0.1))',
    background: 'var(--input-bg, rgba(255,255,255,0.04))',
    color: 'var(--text, #e8eaf0)',
    fontSize: 13.5,
    outline: 'none',
    transition: 'border-color 0.18s, box-shadow 0.18s',
    boxSizing: 'border-box',
  },
  inputFocus: {
    borderColor: 'var(--blue, #4f8ef7)',
    boxShadow: '0 0 0 3px rgba(79,142,247,0.15)',
  },
  select: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 12,
    border: '1.5px solid var(--border, rgba(255,255,255,0.1))',
    background: 'var(--input-bg, rgba(255,255,255,0.04))',
    color: 'var(--text, #e8eaf0)',
    fontSize: 13.5,
    outline: 'none',
    cursor: 'pointer',
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b8fa8' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 14px center',
    paddingRight: 36,
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 12,
    border: '1.5px solid var(--border, rgba(255,255,255,0.1))',
    background: 'var(--input-bg, rgba(255,255,255,0.04))',
    color: 'var(--text, #e8eaf0)',
    fontSize: 13.5,
    outline: 'none',
    resize: 'vertical',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
  },
  btnPrimary: {
    width: '100%',
    padding: '11px 18px',
    borderRadius: 12,
    border: 'none',
    background: 'linear-gradient(135deg, var(--blue, #4f8ef7), #6c63ff)',
    color: '#fff',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    transition: 'opacity 0.18s, transform 0.12s',
    letterSpacing: '0.01em',
  },
  btnDisabled: {
    opacity: 0.45,
    cursor: 'not-allowed',
    transform: 'none',
  },
  btnSecondary: {
    padding: '8px 14px',
    borderRadius: 10,
    border: '1.5px solid var(--border, rgba(255,255,255,0.12))',
    background: 'transparent',
    color: 'var(--blue, #4f8ef7)',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  tabBar: {
    display: 'flex',
    gap: 6,
    background: 'var(--card, #1a1d27)',
    borderRadius: 14,
    padding: 5,
    border: '1px solid var(--border, rgba(255,255,255,0.08))',
    marginBottom: 20,
    width: 'fit-content',
  },
  tabBtn: (active) => ({
    padding: '8px 20px',
    borderRadius: 10,
    border: 'none',
    background: active ? 'var(--blue, #4f8ef7)' : 'transparent',
    color: active ? '#fff' : 'var(--text-muted, #8b8fa8)',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.18s',
    letterSpacing: '0.01em',
  }),
  hint: (color) => ({
    fontSize: 11.5,
    color: color || 'var(--text-muted, #8b8fa8)',
    marginTop: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  }),
  pill: (color) => ({
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 9px',
    borderRadius: 20,
    background: `${color}20`,
    color: color,
    letterSpacing: '0.02em',
  }),
  alertError: {
    borderRadius: 12,
    padding: '12px 16px',
    background: 'rgba(239,68,68,0.1)',
    border: '1px solid rgba(239,68,68,0.25)',
    color: '#f87171',
    fontSize: 13,
    marginBottom: 16,
  },
  alertSuccess: {
    borderRadius: 12,
    padding: '12px 16px',
    background: 'rgba(34,197,94,0.1)',
    border: '1px solid rgba(34,197,94,0.25)',
    color: '#4ade80',
    fontSize: 13,
    marginBottom: 16,
  },
  alertWarn: {
    borderRadius: 12,
    padding: '12px 16px',
    background: 'rgba(250,176,5,0.1)',
    border: '1px solid rgba(250,176,5,0.25)',
    color: '#fbbf24',
    fontSize: 13,
  },
  tableWrap: {
    maxHeight: 460,
    overflowY: 'auto',
  },
  th: {
    fontSize: 10.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'var(--text-muted, #8b8fa8)',
    padding: '10px 14px',
    textAlign: 'left',
    borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))',
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '11px 14px',
    fontSize: 13,
    borderBottom: '1px solid var(--border, rgba(255,255,255,0.05))',
    verticalAlign: 'middle',
  },
  mono: {
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    fontSize: 11.5,
    color: 'var(--text-muted, #8b8fa8)',
  },
  badge: (color) => ({
    fontSize: 11,
    fontWeight: 700,
    padding: '3px 10px',
    borderRadius: 20,
    background: `${color}18`,
    color: color,
    letterSpacing: '0.04em',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
  }),
  /* combobox */
  comboWrap: {
    position: 'relative',
  },
  comboInput: {
    width: '100%',
    padding: '10px 40px 10px 14px',
    borderRadius: 12,
    border: '1.5px solid var(--border, rgba(255,255,255,0.1))',
    background: 'var(--input-bg, rgba(255,255,255,0.04))',
    color: 'var(--text, #e8eaf0)',
    fontSize: 13.5,
    outline: 'none',
    transition: 'border-color 0.18s, box-shadow 0.18s',
    boxSizing: 'border-box',
  },
  comboClear: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    color: 'var(--text-muted, #8b8fa8)',
    cursor: 'pointer',
    fontSize: 15,
    padding: 2,
    lineHeight: 1,
    display: 'flex',
    alignItems: 'center',
  },
  dropdown: {
    position: 'absolute',
    top: 'calc(100% + 6px)',
    left: 0,
    right: 0,
    background: 'var(--card, #1a1d27)',
    border: '1.5px solid var(--border, rgba(255,255,255,0.12))',
    borderRadius: 14,
    boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
    zIndex: 100,
    overflow: 'hidden',
    maxHeight: 260,
    overflowY: 'auto',
  },
  dropdownItem: (highlighted) => ({
    padding: '10px 14px',
    cursor: 'pointer',
    background: highlighted ? 'rgba(79,142,247,0.12)' : 'transparent',
    transition: 'background 0.12s',
    borderBottom: '1px solid var(--border, rgba(255,255,255,0.05))',
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
  }),
  dropdownItemName: {
    fontSize: 13,
    color: 'var(--text, #e8eaf0)',
    fontWeight: 500,
  },
  dropdownItemMeta: {
    fontSize: 11,
    color: 'var(--text-muted, #8b8fa8)',
    display: 'flex',
    gap: 10,
  },
  selectedCard: {
    borderRadius: 12,
    padding: '10px 14px',
    background: 'rgba(79,142,247,0.08)',
    border: '1.5px solid rgba(79,142,247,0.22)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  selectedName: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text, #e8eaf0)',
  },
  selectedCode: {
    fontSize: 11,
    color: 'var(--text-muted, #8b8fa8)',
    fontFamily: 'monospace',
    marginTop: 2,
  },
  statsRow: {
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    marginTop: 2,
  },
};

/* ─── Autocomplete Combobox ─────────────────────────────────────────────── */
function SampleCombobox({ amostras, value, onChange }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selected = value ? amostras.find(a => a.id === parseInt(value)) : null;

  const filtered = query.trim().length > 0
    ? amostras.filter(a =>
        a.codigo_interno?.toLowerCase().includes(query.toLowerCase()) ||
        a.produto_nome?.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 12)
    : amostras.slice(0, 12);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectItem = (a) => {
    onChange(String(a.id));
    setQuery('');
    setOpen(false);
  };

  const clear = () => {
    onChange('');
    setQuery('');
    inputRef.current?.focus();
  };

  const handleKey = (e) => {
    if (!open) { if (e.key === 'ArrowDown' || e.key === 'Enter') setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlighted(h => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { if (filtered[highlighted]) selectItem(filtered[highlighted]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  if (selected) {
    return (
      <div style={S.selectedCard}>
        <div>
          <div style={S.selectedName}>{selected.produto_nome}</div>
          <div style={S.selectedCode}>{selected.codigo_interno}</div>
          <div style={S.statsRow}>
            <span style={S.badge('var(--green, #4ade80)')}>✓ {selected.quantidade_disponivel} disp.</span>
            <span style={S.badge('var(--yellow, #fbbf24)')}>↗ {selected.quantidade_em_uso} uso</span>
            <span style={S.badge('var(--blue, #4f8ef7)')}>◎ {selected.quantidade_com_cliente} cliente</span>
          </div>
        </div>
        <button style={S.comboClear} onClick={clear} title="Trocar amostra">✕</button>
      </div>
    );
  }

  return (
    <div style={S.comboWrap} ref={wrapRef}>
      <input
        ref={inputRef}
        style={{
          ...S.comboInput,
          ...(inputFocused ? S.inputFocus : {}),
          borderColor: open ? 'var(--blue, #4f8ef7)' : undefined,
          boxShadow: open ? '0 0 0 3px rgba(79,142,247,0.15)' : undefined,
        }}
        placeholder="Pesquisar por código ou produto..."
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); setHighlighted(0); }}
        onFocus={() => { setInputFocused(true); setOpen(true); }}
        onBlur={() => setInputFocused(false)}
        onKeyDown={handleKey}
        autoComplete="off"
      />
      <span style={{ position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 14, pointerEvents: 'none', color: 'var(--text-muted, #8b8fa8)' }}>
        {open ? '▲' : '▾'}
      </span>

      {open && (
        <div style={S.dropdown}>
          {filtered.length === 0 ? (
            <div style={{ padding: '12px 14px', color: 'var(--text-muted, #8b8fa8)', fontSize: 13 }}>
              Nenhum resultado encontrado
            </div>
          ) : filtered.map((a, i) => (
            <div
              key={a.id}
              style={S.dropdownItem(i === highlighted)}
              onMouseEnter={() => setHighlighted(i)}
              onMouseDown={() => selectItem(a)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={S.dropdownItemName}>{a.produto_nome}</span>
                <span style={S.mono}>{a.codigo_interno}</span>
              </div>
              <div style={S.dropdownItemMeta}>
                <span style={{ color: 'var(--green, #4ade80)' }}>✓ {a.quantidade_disponivel} disponível</span>
                <span style={{ color: 'var(--yellow, #fbbf24)' }}>↗ {a.quantidade_em_uso} em uso</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Movement Combobox (Devolver) ─────────────────────────────────────────── */
function MovCombobox({ movAtivas, value, onChange }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selected = value ? movAtivas.find(m => m.id === parseInt(value)) : null;

  const filtered = query.trim().length > 0
    ? movAtivas.filter(m =>
        m.codigo_interno?.toLowerCase().includes(query.toLowerCase()) ||
        m.produto_nome?.toLowerCase().includes(query.toLowerCase()) ||
        m.usuario_nome?.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 12)
    : movAtivas.slice(0, 12);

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
      <div style={S.selectedCard}>
        <div>
          <div style={S.selectedName}>{selected.produto_nome}</div>
          <div style={S.selectedCode}>{selected.codigo_interno} — {selected.usuario_nome} ({selected.data_retirada})</div>
          {!selected.tem_apresentacao && (
            <div style={{ fontSize: 11.5, color: 'var(--yellow, #fbbf24)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
              ⚠ sem apresentação registrada
            </div>
          )}
        </div>
        <button style={S.comboClear} onClick={clear} title="Trocar movimentação">✕</button>
      </div>
    );
  }

  return (
    <div style={S.comboWrap} ref={wrapRef}>
      <input
        ref={inputRef}
        style={{
          ...S.comboInput,
          ...(inputFocused ? S.inputFocus : {}),
          borderColor: open ? 'var(--blue, #4f8ef7)' : undefined,
          boxShadow: open ? '0 0 0 3px rgba(79,142,247,0.15)' : undefined,
        }}
        placeholder="Pesquisar por código, produto ou consultor..."
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); setHighlighted(0); }}
        onFocus={() => { setInputFocused(true); setOpen(true); }}
        onBlur={() => setInputFocused(false)}
        onKeyDown={handleKey}
        autoComplete="off"
      />
      <span style={{ position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)', fontSize: 14, pointerEvents: 'none', color: 'var(--text-muted, #8b8fa8)' }}>
        {open ? '▲' : '▾'}
      </span>
      {open && (
        <div style={S.dropdown}>
          {filtered.length === 0 ? (
            <div style={{ padding: '12px 14px', color: 'var(--text-muted, #8b8fa8)', fontSize: 13 }}>
              Nenhum resultado encontrado
            </div>
          ) : filtered.map((m, i) => (
            <div
              key={m.id}
              style={S.dropdownItem(i === highlighted)}
              onMouseEnter={() => setHighlighted(i)}
              onMouseDown={() => selectItem(m)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={S.dropdownItemName}>{m.produto_nome}</span>
                <span style={S.mono}>{m.codigo_interno}</span>
              </div>
              <div style={S.dropdownItemMeta}>
                <span>{m.usuario_nome}</span>
                <span>•</span>
                <span>{m.data_retirada}</span>
                {!m.tem_apresentacao && <span style={{ color: 'var(--yellow, #fbbf24)' }}>⚠ sem apresentação</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────────── */
export default function RetiradaPage() {
  const [tab, setTab] = useState('retirar');
  const [amostras, setAmostras] = useState([]);
  const [movAtivas, setMovAtivas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [retForm, setRetForm] = useState(EMPTY_RET);
  const [devForm, setDevForm] = useState(EMPTY_DEV);
  const navigate = useNavigate();

  const reload = useCallback(async () => {
    const [a, m] = await Promise.all([
      api.get('/amostras', { params: { status: 'disponivel' } }),
      api.get('/apresentacoes/movimentacoes-ativas'),
    ]);
    setAmostras(a.data);
    setMovAtivas(m.data);
  }, []);

  useEffect(() => { reload().finally(() => setLoading(false)); }, [reload]);

  const notify = (msg, isErr = false) => {
    if (isErr) { setError(msg); setSuccess(''); }
    else { setSuccess(msg); setError(''); }
    setTimeout(() => { setError(''); setSuccess(''); }, 6000);
  };

  const handleRetirar = async () => {
    if (!retForm.amostra_id) { notify('Selecione uma amostra', true); return; }
    if (!retForm.data_retirada) { notify('Informe a data de retirada', true); return; }
    setSaving(true);
    try {
      const r = await api.post('/amostras/retirar', {
        amostra_id: parseInt(retForm.amostra_id),
        quantidade: parseInt(retForm.quantidade) || 1,
        data_retirada: retForm.data_retirada,
        previsao_devolucao: retForm.previsao_devolucao || null,
        observacao: retForm.observacao || null,
      });
      notify(r.data.message || 'Amostra retirada com sucesso!');
      setRetForm(EMPTY_RET);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || err.message || 'Erro ao registrar retirada', true);
    } finally { setSaving(false); }
  };

  const handleDevolver = async () => {
    if (!devForm.movimentacao_id) { notify('Selecione uma movimentação', true); return; }
    setSaving(true);
    try {
      const r = await api.post('/amostras/devolver', {
        movimentacao_id: parseInt(devForm.movimentacao_id),
        data_devolucao: devForm.data_devolucao,
        condicao: devForm.condicao,
        destino: devForm.destino,
        observacao: devForm.observacao || null,
      });
      notify(r.data.message || 'Devolução registrada com sucesso!');
      setDevForm(EMPTY_DEV);
      await reload();
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.code === 'APRESENTACAO_REQUIRED') {
        setError(errData.error);
      } else {
        notify(errData?.error || err.message || 'Erro ao registrar devolução', true);
      }
    } finally { setSaving(false); }
  };

  const movSelecionada = devForm.movimentacao_id
    ? movAtivas.find(m => m.id === parseInt(devForm.movimentacao_id))
    : null;
  const precisaApresentacao = movSelecionada && !movSelecionada.tem_apresentacao;

  if (loading) return (
    <>
      <Topbar title="Retirada & Devolução" />
      <div className="loading-center"><div className="spinner" /><span>Carregando...</span></div>
    </>
  );

  return (
    <div style={S.page}>
      <Topbar title="Retirada & Devolução" />
      <div className="page-body">

        {error && <div style={S.alertError}>⚠ {error}</div>}
        {success && <div style={S.alertSuccess}>✓ {success}</div>}

        {/* Tab bar */}
        <div style={S.tabBar}>
          <button style={S.tabBtn(tab === 'retirar')} onClick={() => setTab('retirar')}>
            ↗ Retirar Amostra
          </button>
          <button style={S.tabBtn(tab === 'devolver')} onClick={() => setTab('devolver')}>
            ↙ Devolver Amostra
          </button>
        </div>

        <div className="grid-2">
          {/* ── Form card ─────────────────────────────────────────────────────── */}
          <div style={S.card}>
            <div style={S.cardHeader}>
              <span style={{ fontSize: 16 }}>{tab === 'retirar' ? '↗' : '↙'}</span>
              <span style={S.cardTitle}>{tab === 'retirar' ? 'Registrar Retirada' : 'Registrar Devolução'}</span>
            </div>

            <div style={S.formBody}>
              {tab === 'retirar' ? (
                <>
                  {/* Autocomplete de amostras */}
                  <div>
                    <label style={S.label}>Amostra Disponível *</label>
                    <SampleCombobox
                      amostras={amostras}
                      value={retForm.amostra_id}
                      onChange={id => setRetForm(f => ({ ...f, amostra_id: id }))}
                    />
                    {amostras.length === 0 && (
                      <div style={S.hint('var(--yellow, #fbbf24)')}>
                        ⚠ Nenhuma amostra disponível no momento
                      </div>
                    )}
                  </div>

                  <div style={S.row}>
                    <div>
                      <label style={S.label}>Quantidade</label>
                      <input
                        style={S.input}
                        type="number" min="1"
                        value={retForm.quantidade}
                        onChange={e => setRetForm(f => ({ ...f, quantidade: e.target.value }))}
                        onFocus={e => Object.assign(e.target.style, S.inputFocus)}
                        onBlur={e => { e.target.style.borderColor = ''; e.target.style.boxShadow = ''; }}
                      />
                    </div>
                    <div>
                      <label style={S.label}>Data de Retirada *</label>
                      <input
                        style={S.input}
                        type="date"
                        value={retForm.data_retirada}
                        onChange={e => setRetForm(f => ({ ...f, data_retirada: e.target.value }))}
                        onFocus={e => Object.assign(e.target.style, S.inputFocus)}
                        onBlur={e => { e.target.style.borderColor = ''; e.target.style.boxShadow = ''; }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={S.label}>Previsão de Devolução</label>
                    <input
                      style={S.input}
                      type="date"
                      value={retForm.previsao_devolucao}
                      onChange={e => setRetForm(f => ({ ...f, previsao_devolucao: e.target.value }))}
                      onFocus={e => Object.assign(e.target.style, S.inputFocus)}
                      onBlur={e => { e.target.style.borderColor = ''; e.target.style.boxShadow = ''; }}
                    />
                  </div>

                  <div>
                    <label style={S.label}>Observação</label>
                    <textarea
                      style={S.textarea}
                      rows={2}
                      placeholder="Observações sobre a retirada..."
                      value={retForm.observacao}
                      onChange={e => setRetForm(f => ({ ...f, observacao: e.target.value }))}
                    />
                  </div>

                  <button
                    style={{ ...S.btnPrimary, ...(saving || !retForm.amostra_id ? S.btnDisabled : {}) }}
                    onClick={handleRetirar}
                    disabled={saving || !retForm.amostra_id}
                  >
                    {saving
                      ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Registrando...</>
                      : '↗ Confirmar Retirada'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label style={S.label}>Movimentação em Aberto *</label>
                    <MovCombobox
                      movAtivas={movAtivas}
                      value={devForm.movimentacao_id}
                      onChange={id => setDevForm(f => ({ ...f, movimentacao_id: id }))}
                    />
                    {movAtivas.length === 0 && (
                      <div style={S.hint()}>Nenhuma movimentação em aberto</div>
                    )}
                  </div>

                  {precisaApresentacao && (
                    <div style={S.alertWarn}>
                      <strong>Apresentação obrigatória</strong><br />
                      Registre a apresentação ao cliente antes de devolver esta amostra.
                      <button
                        style={{ ...S.btnPrimary, marginTop: 10 }}
                        onClick={() => navigate('/apresentacao')}
                      >
                        ◎ Registrar Apresentação
                      </button>
                    </div>
                  )}

                  <div>
                    <label style={S.label}>Data de Devolução *</label>
                    <input
                      style={S.input}
                      type="date"
                      value={devForm.data_devolucao}
                      onChange={e => setDevForm(f => ({ ...f, data_devolucao: e.target.value }))}
                      onFocus={e => Object.assign(e.target.style, S.inputFocus)}
                      onBlur={e => { e.target.style.borderColor = ''; e.target.style.boxShadow = ''; }}
                    />
                  </div>

                  <div style={S.row}>
                    <div>
                      <label style={S.label}>Condição</label>
                      <select style={S.select} value={devForm.condicao} onChange={e => setDevForm(f => ({ ...f, condicao: e.target.value }))}>
                        <option value="boa">Boa</option>
                        <option value="danificada">Danificada</option>
                        <option value="perdida">Perdida</option>
                      </select>
                    </div>
                    <div>
                      <label style={S.label}>Destino</label>
                      <select style={S.select} value={devForm.destino} onChange={e => setDevForm(f => ({ ...f, destino: e.target.value }))}>
                        <option value="estoque">Estoque (disponível)</option>
                        <option value="cliente">Com Cliente</option>
                        <option value="perdida">Perdida</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={S.label}>Observação</label>
                    <textarea
                      style={S.textarea}
                      rows={2}
                      placeholder="Estado, detalhes..."
                      value={devForm.observacao}
                      onChange={e => setDevForm(f => ({ ...f, observacao: e.target.value }))}
                    />
                  </div>

                  <button
                    style={{ ...S.btnPrimary, ...(saving || !devForm.movimentacao_id || precisaApresentacao ? S.btnDisabled : {}) }}
                    onClick={handleDevolver}
                    disabled={saving || !devForm.movimentacao_id || precisaApresentacao}
                  >
                    {saving
                      ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Registrando...</>
                      : precisaApresentacao
                        ? '↙ Bloqueado — registre a apresentação'
                        : '↙ Confirmar Devolução'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* ── Active movements table ────────────────────────────────────────── */}
          <div style={{ ...S.card, padding: 0 }}>
            <div style={S.cardHeader}>
              <span style={{ fontSize: 16 }}>◈</span>
              <span style={S.cardTitle}>Movimentações em Aberto</span>
              <span style={{
                marginLeft: 'auto',
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: 20,
                background: 'rgba(79,142,247,0.15)',
                color: 'var(--blue, #4f8ef7)',
              }}>{movAtivas.length}</span>
            </div>

            <div style={S.tableWrap}>
              {movAtivas.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">↗</div>
                  <h3>Nenhuma movimentação ativa</h3>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={S.th}>Produto</th>
                      <th style={S.th}>Consultor</th>
                      <th style={S.th}>Retirada</th>
                      <th style={S.th}>Previsão</th>
                      <th style={S.th}>Apres.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movAtivas.map(m => {
                      const atrasada = m.previsao_devolucao && m.previsao_devolucao < today();
                      return (
                        <tr key={m.id} style={{ transition: 'background 0.12s' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          <td style={S.td}>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{m.produto_nome}</div>
                            <div style={S.mono}>{m.codigo_interno}</div>
                          </td>
                          <td style={S.td}>{m.usuario_nome}</td>
                          <td style={{ ...S.td, ...S.mono }}>{m.data_retirada}</td>
                          <td style={{ ...S.td, ...S.mono, color: atrasada ? 'var(--red, #f87171)' : 'var(--text-muted, #8b8fa8)' }}>
                            {m.previsao_devolucao || '—'}{atrasada ? ' ⚠' : ''}
                          </td>
                          <td style={S.td}>
                            {m.tem_apresentacao
                              ? <span style={S.badge('var(--green, #4ade80)')}>✓ Sim</span>
                              : <span style={S.badge('var(--yellow, #fbbf24)')}>⚠ Não</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}