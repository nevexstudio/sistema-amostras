import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import Topbar from '../components/Topbar';
import { useAuth } from '../context/AuthContext';

const MEDAL_THRESHOLDS = [
  { min: 75, nivel: 'diamante', label: 'Diamante', cor: '#00e5ff',  emoji: '💎', next: null },
  { min: 50, nivel: 'ouro',     label: 'Ouro',     cor: '#FFD700',  emoji: '🥇', next: 75 },
  { min: 25, nivel: 'prata',    label: 'Prata',    cor: '#C0C0C0',  emoji: '🥈', next: 50 },
  { min: 1,  nivel: 'bronze',   label: 'Bronze',   cor: '#CD7F32',  emoji: '🥉', next: 25 },
  { min: 0,  nivel: 'iniciante',label: 'Iniciante',cor: '#6a86a0',  emoji: '⭐', next: 1 },
];

function getMedalInfo(taxa) {
  return MEDAL_THRESHOLDS.find(m => taxa >= m.min) || MEDAL_THRESHOLDS[MEDAL_THRESHOLDS.length - 1];
}

function ProgressBar({ taxa, cor }) {
  const medal = getMedalInfo(taxa);
  const nextThreshold = medal.next;
  const prevThreshold = medal.min;
  const pct = nextThreshold
    ? Math.round(((taxa - prevThreshold) / (nextThreshold - prevThreshold)) * 100)
    : 100;

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
        <span>{prevThreshold}%</span>
        {nextThreshold && <span>Próximo nível: {getMedalInfo(nextThreshold).emoji} {getMedalInfo(nextThreshold).label} ({nextThreshold}%)</span>}
        {!nextThreshold && <span>Nível máximo atingido!</span>}
      </div>
      <div style={{ background: 'var(--accent)', borderRadius: 99, height: 6, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: cor, borderRadius: 99, transition: 'width 1s ease' }} />
      </div>
    </div>
  );
}

export default function PerfilPage() {
  const { user } = useAuth();
  const [perfil, setPerfil] = useState(null);
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [fotoFile, setFotoFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [bannerPreview, setBannerPreview] = useState(null);
  const [msg, setMsg] = useState('');
  const fotoRef = useRef();
  const bannerRef = useRef();

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3001';

  function imgUrl(url) {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${apiBase}${url}`;
  }

  useEffect(() => {
    Promise.all([
      api.get('/perfil'),
      api.get('/perfil/ranking'),
    ]).then(([p, r]) => {
      setPerfil(p.data);
      setEditNome(p.data.nome);
      setRanking(r.data);
    }).finally(() => setLoading(false));
  }, []);

  function handleFotoChange(e) {
    const f = e.target.files[0];
    if (!f) return;
    setFotoFile(f);
    setFotoPreview(URL.createObjectURL(f));
  }

  function handleBannerChange(e) {
    const f = e.target.files[0];
    if (!f) return;
    setBannerFile(f);
    setBannerPreview(URL.createObjectURL(f));
  }

  async function handleSave() {
    setSaving(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('nome', editNome);
      if (fotoFile)   fd.append('foto_perfil', fotoFile);
      if (bannerFile) fd.append('banner', bannerFile);
      const { data } = await api.put('/perfil', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPerfil(prev => ({ ...prev, nome: data.nome, foto_perfil_url: data.foto_perfil_url, banner_url: data.banner_url }));
      setFotoFile(null); setBannerFile(null);
      setFotoPreview(null); setBannerPreview(null);
      setEditMode(false);
      setMsg('Perfil atualizado com sucesso!');
    } catch (e) {
      setMsg(e.response?.data?.error || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return (
    <>
      <Topbar title="Meu Perfil" />
      <div className="loading-center"><div className="spinner" /><span>Carregando perfil...</span></div>
    </>
  );

  if (!perfil) return null;

  const medal    = perfil.medalha || getMedalInfo(perfil.stats?.taxa_conversao || 0);
  const stats    = perfil.stats || {};
  const bannerSrc = bannerPreview || imgUrl(perfil.banner_url);
  const fotoSrc   = fotoPreview  || imgUrl(perfil.foto_perfil_url);
  const initials  = perfil.nome?.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';

  return (
    <>
      <Topbar title="Meu Perfil" />
      <div className="page-body">

        {/* ── Banner + Avatar ───────────────────────────────────────────── */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
          {/* Banner */}
          <div
            style={{
              height: 180,
              background: bannerSrc
                ? `url('${bannerSrc}') center/cover no-repeat`
                : 'linear-gradient(135deg, var(--accent) 0%, var(--accent-bright) 100%)',
              position: 'relative',
              cursor: editMode ? 'pointer' : 'default',
            }}
            onClick={() => editMode && bannerRef.current?.click()}
          >
            {editMode && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'rgba(0,0,0,0.45)', color: '#fff', fontSize: 14, fontWeight: 600, gap: 8,
              }}>
                <span>📷</span> Clique para trocar o banner
              </div>
            )}
            <input ref={bannerRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBannerChange} />
          </div>

          {/* Avatar + info */}
          <div style={{ padding: '0 28px 24px', display: 'flex', alignItems: 'flex-end', gap: 20, marginTop: -48 }}>
            <div
              style={{ position: 'relative', cursor: editMode ? 'pointer' : 'default' }}
              onClick={() => editMode && fotoRef.current?.click()}
            >
              {fotoSrc ? (
                <img
                  src={fotoSrc}
                  alt="Foto de perfil"
                  style={{ width: 96, height: 96, borderRadius: '50%', border: '4px solid var(--card)', objectFit: 'cover', background: 'var(--surface)' }}
                />
              ) : (
                <div style={{
                  width: 96, height: 96, borderRadius: '50%', border: '4px solid var(--card)',
                  background: 'linear-gradient(135deg,var(--accent),var(--accent-bright))',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 28, fontWeight: 700, color: '#fff',
                }}>
                  {initials}
                </div>
              )}
              {editMode && (
                <div style={{
                  position: 'absolute', inset: 0, borderRadius: '50%', background: 'rgba(0,0,0,0.5)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
                }}>📷</div>
              )}
              <input ref={fotoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFotoChange} />
            </div>

            <div style={{ flex: 1, paddingTop: 52 }}>
              {editMode ? (
                <input
                  value={editNome}
                  onChange={e => setEditNome(e.target.value)}
                  style={{
                    background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 6,
                    color: 'var(--text)', fontSize: 20, fontWeight: 700, padding: '4px 10px', width: 260,
                  }}
                />
              ) : (
                <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 2 }}>{perfil.nome}</h2>
              )}
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {perfil.email} &nbsp;·&nbsp;
                <span style={{ textTransform: 'capitalize', color: 'var(--blue)' }}>{perfil.perfil}</span>
              </div>
            </div>

            <div style={{ paddingTop: 52, display: 'flex', gap: 8 }}>
              {editMode ? (
                <>
                  <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                    {saving ? 'Salvando...' : '✓ Salvar'}
                  </button>
                  <button className="btn btn-outline" onClick={() => { setEditMode(false); setFotoFile(null); setBannerFile(null); setFotoPreview(null); setBannerPreview(null); setEditNome(perfil.nome); }}>
                    Cancelar
                  </button>
                </>
              ) : (
                <button className="btn btn-outline" onClick={() => setEditMode(true)}>✏ Editar Perfil</button>
              )}
            </div>
          </div>

          {msg && (
            <div style={{ margin: '0 28px 16px', padding: '10px 14px', borderRadius: 6, background: msg.includes('sucesso') ? 'var(--green-bg)' : 'var(--red-bg)', color: msg.includes('sucesso') ? 'var(--green)' : 'var(--red)', fontSize: 13 }}>
              {msg}
            </div>
          )}
        </div>

        {/* ── Medal + Stats ───────────────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

          {/* Medal card */}
          <div className="card" style={{ borderColor: medal.cor, boxShadow: `0 0 20px ${medal.cor}22` }}>
            <h3 style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: 16 }}>
              Medalha &amp; Conversão
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div style={{ fontSize: 64, lineHeight: 1 }}>{medal.emoji}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 26, fontWeight: 700, color: medal.cor, fontFamily: 'JetBrains Mono, monospace' }}>
                  {stats.taxa_conversao ?? 0}%
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: medal.cor, marginBottom: 4 }}>{medal.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {stats.total_vendas} venda{stats.total_vendas !== 1 ? 's' : ''} em {stats.total_apresentacoes} apresentaç{stats.total_apresentacoes !== 1 ? 'ões' : 'ão'}
                </div>
                <ProgressBar taxa={stats.taxa_conversao ?? 0} cor={medal.cor} />
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {MEDAL_THRESHOLDS.slice().reverse().map(m => (
                <div key={m.nivel} style={{
                  padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600,
                  background: (stats.taxa_conversao ?? 0) >= m.min ? `${m.cor}22` : 'var(--surface)',
                  color: (stats.taxa_conversao ?? 0) >= m.min ? m.cor : 'var(--text-dim)',
                  border: `1px solid ${(stats.taxa_conversao ?? 0) >= m.min ? m.cor : 'var(--border)'}`,
                  opacity: (stats.taxa_conversao ?? 0) >= m.min ? 1 : 0.5,
                }}>
                  {m.emoji} {m.label}
                </div>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="card">
            <h3 style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: 16 }}>
              Estatísticas
            </h3>
            <div className="stat-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              {[
                ['Apresentações', stats.total_apresentacoes, 'var(--purple)', '◎'],
                ['Vendas',        stats.total_vendas,        'var(--green)',  '✓'],
                ['Retiradas',     stats.total_retiradas,     'var(--yellow)', '↗'],
                [`#${stats.posicao_ranking} de ${stats.total_consultores}`, null, 'var(--blue)', '⊙'],
              ].map(([label, val, color, icon]) => (
                <div className="stat-card" key={label} style={{ '--stat-color': color }}>
                  <div className="stat-icon">{icon}</div>
                  <div className="stat-label">{label}</div>
                  {val !== null && <div className="stat-value">{val}</div>}
                  {val === null && <div className="stat-value" style={{ fontSize: 18 }}>Ranking</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Minha Posição no Ranking ───────────────────────────────────── */}
        <div className="card">
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>🏆 Minha Posição no Ranking</h3>
          {(() => {
            const eu = ranking.find(r => r.id === perfil.id);
            if (!eu) return <div className="empty-state"><p>Nenhum dado de ranking disponível ainda</p></div>;
            const m   = eu.medalha || getMedalInfo(eu.taxa_conversao);
            const ini = eu.nome?.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 10,
                  background: `${m.cor}14`, border: `1.5px solid ${m.cor}`,
                }}>
                  <div style={{ width: 36, textAlign: 'center', fontFamily: 'JetBrains Mono', fontWeight: 700, color: m.cor, fontSize: 20 }}>
                    {eu.posicao === 1 ? '🥇' : eu.posicao === 2 ? '🥈' : eu.posicao === 3 ? '🥉' : `#${eu.posicao}`}
                  </div>
                  {eu.foto_perfil_url ? (
                    <img src={imgUrl(eu.foto_perfil_url)} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${m.cor}` }} />
                  ) : (
                    <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,var(--accent),var(--accent-bright))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: '#fff', border: `2px solid ${m.cor}`, flexShrink: 0 }}>
                      {ini}
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text)' }}>{eu.nome}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 2 }}>
                      {eu.total_apresentacoes} apresent. · {eu.total_vendas} venda{eu.total_vendas !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: m.cor, fontSize: 22 }}>{eu.taxa_conversao}%</div>
                    <div style={{ fontSize: 12, color: m.cor }}>{m.emoji} {m.label}</div>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                  Posição <strong style={{ color: 'var(--text)' }}>{eu.posicao}º</strong> de <strong style={{ color: 'var(--text)' }}>{stats.total_consultores}</strong> consultores
                </div>
              </div>
            );
          })()}
        </div>

      </div>
    </>
  );
}
