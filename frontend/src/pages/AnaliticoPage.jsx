import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import Topbar from '../components/Topbar';

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api','') || '';
const today = () => new Date().toISOString().split('T')[0];

const RESULTADO_COLORS = {
  venda:'var(--green)', interessado:'var(--blue)', negociacao:'var(--purple)',
  proposta:'var(--yellow)', sem_interesse:'var(--red)',
};

const TABS = [
  { key:'retiradas',label:'Retiradas' },
  { key:'estoque', label:'Estoque' },
  { key:'apresentacoes',label:'Apresentações' },
  { key:'amostras',label:'Por Amostra' },
  { key:'consultores', label:'Por Consultor' },
  { key:'motivos', label:'Motivos Não Venda' },
];

function ExportBar({ params }) {
  const [exporting, setExporting] = useState('');

  const doExport = async (tipo) => {
    setExporting(tipo);
    try {
      const url = `/api/relatorios/${tipo}${params ? '?'+new URLSearchParams(params).toString() : ''}`;
      const r = await fetch(url, { headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` } });
      if (!r.ok) throw new Error('Erro ao exportar');
      const blob = await r.blob();
      const ext  = tipo === 'excel' ? 'xlsx' : 'pdf';
      const link = document.createElement('a');
      link.href  = URL.createObjectURL(blob);
      link.download = `amostras-relatorio-${new Date().toISOString().slice(0,10)}.${ext}`;
      link.click();
    } catch (err) { alert(err.message); }
    finally { setExporting(''); }
  };

  return (
    <div style={{ display:'flex', gap:8, alignItems:'center' }}>
      <span style={{ fontSize:12, color:'var(--text-dim)' }}>Exportar:</span>
      <button className="btn btn-outline btn-sm" onClick={() => doExport('excel')} disabled={!!exporting}>
        {exporting==='excel' ? <><span className="spinner" style={{ width:12,height:12 }} /> Gerando...</> : '📊 Excel'}
      </button>
      <button className="btn btn-outline btn-sm" onClick={() => doExport('pdf')} disabled={!!exporting}>
        {exporting==='pdf'   ? <><span className="spinner" style={{ width:12,height:12 }} /> Gerando...</> : '📄 PDF'}
      </button>
    </div>
  );
}

// ── Mini KPI card
function KPI({ label, value, sub, color }) {
  return (
    <div style={{
      background:'var(--card)', border:'1px solid var(--border)', borderRadius:10,
      padding:'14px 18px', borderTop:`2px solid ${color||'var(--accent-bright)'}`,
    }}>
      <div style={{ fontSize:10, fontWeight:700, textTransform:'uppercase', letterSpacing:'.07em', color:'var(--text-dim)', marginBottom:6 }}>{label}</div>
      <div style={{ fontSize:24, fontWeight:700, fontFamily:'JetBrains Mono,monospace', color: color||'var(--text)' }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text-dim)', marginTop:4 }}>{sub}</div>}
    </div>
  );
}

export default function AnaliticoPage() {
  const [tab, setTab]           = useState('retiradas');
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [filters, setFilters]   = useState({ resultado:'', consultor_id:'', de:'', ate:'' });
  const [consultores, setConsultores] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.resultado)    params.resultado    = filters.resultado;
      if (filters.consultor_id) params.consultor_id = filters.consultor_id;
      if (filters.de)           params.de           = filters.de;
      if (filters.ate)          params.ate          = filters.ate;
      const [anal, usrs] = await Promise.all([
        api.get('/relatorios/analytics', { params }),
        api.get('/auth/usuarios'),
      ]);
      setData(anal.data);
      setConsultores(usrs.data.filter(u => u.perfil === 'consultor' || u.perfil === 'executivo'));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return (
    <>
      <Topbar title="Analítico" />
      <div className="loading-center"><div className="spinner" /><span>Carregando dados...</span></div>
    </>
  );

  const d = data || {};
  const retiradas = d.retiradas_ativas || [];
  const estoque   = d.estoque || [];
  const apres     = d.apresentacoes || [];
  const anaAmostras = d.analise_amostras || [];
  const anaCons   = d.analise_consultores || [];
  const motivos   = d.motivos_nao_venda || [];

  const totalVendas = apres.filter(p => p.resultado==='venda'||p.desfecho_status==='venda').length;
  const taxa = apres.length > 0 ? ((totalVendas/apres.length)*100).toFixed(1) : '0';
  const emAtraso = retiradas.filter(r => r.atrasada).length;

  return (
    <>
      <Topbar title="Analítico — Relatórios Gerenciais">
        <ExportBar params={filters} />
      </Topbar>

      <div className="page-body">
        {/* KPIs globais */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:12, marginBottom:24 }}>
          <KPI label="Retiradas Ativas"   value={retiradas.length}         color="var(--yellow)" />
          <KPI label="Em Atraso"          value={emAtraso}                 color={emAtraso>0?'var(--red)':'var(--green)'} />
          <KPI label="Apresentações"      value={apres.length}             color="var(--blue)" />
          <KPI label="Vendas Fechadas"    value={totalVendas}              color="var(--green)" />
          <KPI label="Taxa de Conversão"  value={`${taxa}%`}              color="var(--green)" sub={`${totalVendas}/${apres.length}`} />
          <KPI label="Negoc. Pendentes"   value={motivos.reduce((s,m)=>s+m.total,0)}  color="var(--purple)" sub="aguard. desfecho" />
        </div>

        {/* Filtros globais */}
        <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:20, padding:'14px 18px', background:'var(--card)', border:'1px solid var(--border)', borderRadius:10 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'var(--text-dim)', textTransform:'uppercase', letterSpacing:'.07em', width:'100%', display: 'flex', justifyContent:'center',alignItems:'center' }}>Filtros de Apresentações</div>
          <select style={{ width:'auto', minWidth:140 }} value={filters.resultado}
            onChange={e => setFilters(f => ({ ...f, resultado:e.target.value }))}>
            <option value="">Todos os resultados</option>
            <option value="venda">Venda</option>
            <option value="interessado">Interessado</option>
            <option value="negociacao">Negociação</option>
            <option value="proposta">Proposta</option>
            <option value="sem_interesse">Sem Interesse</option>
          </select>
          <select style={{ width:'auto', minWidth:160 }} value={filters.consultor_id}
            onChange={e => setFilters(f => ({ ...f, consultor_id:e.target.value }))}>
            <option value="">Todos os consultores</option>
            {consultores.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <div style={{ display:'flex', gap:6, alignItems:'center' }}>
            <span style={{ fontSize:11, color:'var(--text-dim)' }}>De:</span>
            <input type="date" style={{ width:'auto' }} value={filters.de}
              onChange={e => setFilters(f => ({ ...f, de:e.target.value }))} />
          </div>
          <div style={{ display:'flex', gap:6, alignItems:'center' }}>
            <span style={{ fontSize:11, color:'var(--text-dim)' }}>Até:</span>
            <input type="date" style={{ width:'auto' }} value={filters.ate}
              onChange={e => setFilters(f => ({ ...f, ate:e.target.value }))} />
          </div>
          <button className="btn btn-ghost btn-sm"
            onClick={() => setFilters({ resultado:'', consultor_id:'', de:'', ate:'' })}>Limpar</button>
          <button className="btn btn-primary btn-sm" onClick={load} disabled={loading}>
            {loading ? <span className="spinner" style={{ width:14,height:14 }} /> : 'Atualizar'}
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', gap:3, flexWrap:'wrap', marginBottom:24, background:'var(--surface)', padding:4, borderRadius:8, border:'1px solid var(--border)', width:'fit-content' }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              style={{
                padding:'7px 14px', borderRadius:6, border:'none', cursor:'pointer',
                fontFamily:'inherit', fontSize:12, fontWeight:600, transition:'all .15s',
                background: tab===t.key ? 'linear-gradient(135deg,var(--accent-hover),var(--accent-bright))' : 'transparent',
                color: tab===t.key ? '#fff' : 'var(--text-muted)',
                boxShadow: tab===t.key ? '0 2px 8px rgba(36,120,197,.35)' : 'none',
              }}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* ── RETIRADAS ATIVAS ──────────────────────────────────────────────── */}
        {tab === 'retiradas' && (
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <span className="section-title">Retiradas em Aberto ({retiradas.length})</span>
              {emAtraso > 0 && <span style={{ fontSize:12, color:'var(--red)', fontWeight:700 }}>⚠ {emAtraso} em atraso</span>}
            </div>
            <div className="table-wrap">
              {retiradas.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">↗</div><h3>Nenhuma retirada ativa</h3></div>
              ) : (
                <table>
                  <thead>
                    <tr><th>Consultor</th><th>Produto</th><th>Código</th><th>Qtd</th><th>Retirada</th><th>Previsão Devol.</th><th>Dias</th><th>Apresentações</th></tr>
                  </thead>
                  <tbody>
                    {retiradas.map(r => {
                      const dias = r.previsao_devolucao
                        ? Math.ceil((new Date(r.previsao_devolucao) - new Date()) / 86400000)
                        : null;
                      return (
                        <tr key={r.mov_id}>
                          <td><strong>{r.consultor_nome}</strong></td>
                          <td>{r.produto_nome}</td>
                          <td className="mono">{r.codigo_interno}</td>
                          <td className="mono">{r.quantidade}</td>
                          <td className="mono">{r.data_retirada}</td>
                          <td className="mono" style={{ color: r.atrasada?'var(--red)':dias!==null&&dias<=3?'var(--yellow)':'var(--text-muted)' }}>
                            {r.previsao_devolucao||'—'}{r.atrasada?' ⚠':''}
                          </td>
                          <td style={{ color: dias!==null&&dias<0?'var(--red)':dias!==null&&dias<=3?'var(--yellow)':'var(--text-muted)', fontWeight:600, fontSize:12 }}>
                            {dias === null ? '—' : dias < 0 ? `${Math.abs(dias)}d atraso` : `${dias}d`}
                          </td>
                          <td>
                            {r.total_apresentacoes > 0
                              ? <span style={{ color:'var(--green)', fontWeight:700, fontSize:12 }}>✓ {r.total_apresentacoes}</span>
                              : <span style={{ color:'var(--yellow)', fontSize:12 }}>Pendente</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── ESTOQUE ───────────────────────────────────────────────────────── */}
        {tab === 'estoque' && (
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
              <span className="section-title">Estoque Detalhado ({estoque.length} produtos)</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Código</th><th>Produto</th><th>Categoria</th><th>Total</th><th>Disponível</th><th>Em Uso</th><th>C/ Cliente</th><th>Perdidas</th><th>Status</th><th>Taxa Conv.</th></tr>
                </thead>
                <tbody>
                  {estoque.map((a, i) => {
                    const taxa = a.total_apresentacoes>0 ? ((a.total_vendas/a.total_apresentacoes)*100).toFixed(0)+'%' : '—';
                    return (
                      <tr key={i}>
                        <td className="mono">{a.codigo_interno}</td>
                        <td><strong>{a.produto_nome}</strong></td>
                        <td>{a.categoria||'—'}</td>
                        <td className="mono" style={{ fontWeight:700 }}>{a.quantidade_total}</td>
                        <td><span style={{ color:'var(--green)', fontWeight:700 }}>{a.quantidade_disponivel}</span></td>
                        <td><span style={{ color:'var(--yellow)', fontWeight:600 }}>{a.quantidade_em_uso}</span></td>
                        <td><span style={{ color:'var(--blue)', fontWeight:600 }}>{a.quantidade_com_cliente}</span></td>
                        <td><span style={{ color: a.quantidade_perdida>0?'var(--red)':'var(--text-dim)' }}>{a.quantidade_perdida}</span></td>
                        <td><StatusBadge status={a.status} /></td>
                        <td style={{ color: parseInt(taxa)>=50?'var(--green)':parseInt(taxa)>=25?'var(--yellow)':'var(--red)', fontWeight:700, fontSize:12 }}>{taxa}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── APRESENTAÇÕES ─────────────────────────────────────────────────── */}
        {tab === 'apresentacoes' && (
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
              <span className="section-title">Todas as Apresentações ({apres.length})</span>
            </div>
            <div className="table-wrap">
              {apres.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">◎</div><h3>Nenhuma apresentação</h3></div>
              ) : (
                <table>
                  <thead>
                    <tr><th>Data</th><th>Consultor</th><th>Produto</th><th>Cliente / Empresa</th><th>Forma</th><th>Resultado</th><th>Desfecho</th><th>Chance</th><th>Próximo Passo</th></tr>
                  </thead>
                  <tbody>
                    {apres.map((p, i) => (
                      <tr key={i}>
                        <td className="mono">{p.data_apresentacao}</td>
                        <td><strong>{p.consultor_nome}</strong></td>
                        <td>{p.produto_nome}<div className="mono" style={{ fontSize:10 }}>{p.codigo_interno}</div></td>
                        <td>
                          <div style={{ fontWeight:500 }}>{p.cliente_nome}</div>
                          {p.empresa && <div style={{ fontSize:11, color:'var(--text-dim)' }}>{p.empresa}</div>}
                        </td>
                        <td style={{ fontSize:11 }}>{p.forma_apresentacao}</td>
                        <td><StatusBadge status={p.resultado} /></td>
                        <td>
                          {p.desfecho_status === 'venda'
                            ? <span style={{ color:'var(--green)', fontSize:11, fontWeight:700 }}>✅ Venda</span>
                            : p.desfecho_status === 'sem_venda'
                              ? <div>
                                  <span style={{ color:'var(--red)', fontSize:11, fontWeight:700 }}>❌ Não fechou</span>
                                  {p.desfecho_motivo && <div style={{ fontSize:10, color:'var(--text-dim)', marginTop:2 }}>{p.desfecho_motivo}</div>}
                                </div>
                              : <span style={{ color:'var(--text-dim)', fontSize:11 }}>—</span>}
                        </td>
                        <td>
                          <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                            <div className="progress-bar" style={{ width:40, height:4 }}>
                              <div className="progress-fill" style={{ width:`${p.chance_fechamento}%`, background: RESULTADO_COLORS[p.resultado]||'var(--accent-bright)' }} />
                            </div>
                            <span style={{ fontSize:11 }}>{p.chance_fechamento}%</span>
                          </div>
                        </td>
                        <td style={{ fontSize:11, color:'var(--text-muted)' }}>{p.proximo_passo||'—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── POR AMOSTRA ───────────────────────────────────────────────────── */}
        {tab === 'amostras' && (
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
              <span className="section-title">Performance por Amostra</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Código</th><th>Produto</th><th>Categoria</th><th>Apresentações</th><th>Vendas</th><th>Rejeições</th><th>Em Negoc.</th><th>Taxa Conv.</th><th>Média Chance</th></tr>
                </thead>
                <tbody>
                  {anaAmostras.map((a, i) => (
                    <tr key={i}>
                      <td className="mono">{a.codigo_interno}</td>
                      <td><strong>{a.produto_nome}</strong></td>
                      <td>{a.categoria||'—'}</td>
                      <td className="mono" style={{ fontWeight:700 }}>{a.total_apresentacoes}</td>
                      <td><span style={{ color:'var(--green)', fontWeight:700 }}>{a.total_vendas}</span></td>
                      <td><span style={{ color:a.total_rejeicoes>0?'var(--red)':'var(--text-dim)' }}>{a.total_rejeicoes}</span></td>
                      <td><span style={{ color:'var(--purple)' }}>{a.em_negociacao}</span></td>
                      <td>
                        <span style={{
                          fontWeight:700, fontSize:13,
                          color: a.taxa_conversao>=50?'var(--green)':a.taxa_conversao>=25?'var(--yellow)':'var(--red)'
                        }}>{a.taxa_conversao}%</span>
                      </td>
                      <td className="mono">{a.media_chance||0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── POR CONSULTOR ─────────────────────────────────────────────────── */}
        {tab === 'consultores' && (
          <div className="card" style={{ padding:0 }}>
            <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
              <span className="section-title">Performance por Consultor</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Consultor</th><th>Retiradas</th><th>Apresentações</th><th>Vendas</th><th>Em Negoc.</th><th>Taxa Conv.</th><th>Média Chance</th></tr>
                </thead>
                <tbody>
                  {anaCons.map((c, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{c.nome}</strong>
                        <div style={{ fontSize:11, color:'var(--text-dim)' }}>{c.email}</div>
                      </td>
                      <td className="mono">{c.total_retiradas}</td>
                      <td className="mono">{c.total_apresentacoes}</td>
                      <td><span style={{ color:'var(--green)', fontWeight:700 }}>{c.total_vendas}</span></td>
                      <td><span style={{ color:'var(--purple)' }}>{c.em_negociacao}</span></td>
                      <td>
                        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                          <div className="progress-bar" style={{ width:60, height:5 }}>
                            <div className="progress-fill" style={{
                              width:`${c.taxa_conversao}%`,
                              background: c.taxa_conversao>=50?'var(--green)':c.taxa_conversao>=25?'var(--yellow)':'var(--red)'
                            }} />
                          </div>
                          <span style={{ fontWeight:700, fontSize:13,
                            color: c.taxa_conversao>=50?'var(--green)':c.taxa_conversao>=25?'var(--yellow)':'var(--red)'
                          }}>{c.taxa_conversao}%</span>
                        </div>
                      </td>
                      <td className="mono">{c.media_chance||0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── MOTIVOS NÃO VENDA ─────────────────────────────────────────────── */}
        {tab === 'motivos' && (
          <div>
            {motivos.length === 0 ? (
              <div className="card">
                <div className="empty-state">
                  <div className="empty-state-icon">❌</div>
                  <h3>Nenhum desfecho de não-venda registrado</h3>
                  <p>Os motivos aparecerão aqui conforme os consultores registrarem desfechos</p>
                </div>
              </div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                <div className="alert alert-info">
                  💡 <strong>Análise estratégica:</strong> estes são os principais motivos pelos quais as negociações não estão convertendo em vendas.
                </div>
                {motivos.map((m, i) => {
                  const maxTotal = motivos[0]?.total || 1;
                  const pct = Math.round((m.total / motivos.reduce((s,x)=>s+x.total,0)) * 100);
                  const bar = Math.round((m.total / maxTotal) * 100);
                  const produtos = [...new Set((m.produtos||'').split(' | '))].filter(Boolean);
                  return (
                    <div key={i} className="card" style={{ borderLeft:`3px solid var(--red)` }}>
                      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                        <div>
                          <div style={{ fontWeight:700, fontSize:14, color:'var(--text)' }}>{m.desfecho_motivo}</div>
                          <div style={{ fontSize:12, color:'var(--text-dim)', marginTop:2 }}>
                            Produtos afetados: {produtos.slice(0,4).join(', ')}{produtos.length>4?` +${produtos.length-4} outros`:''}
                          </div>
                        </div>
                        <div style={{ textAlign:'right' }}>
                          <div style={{ fontSize:22, fontWeight:700, color:'var(--red)', fontFamily:'JetBrains Mono,monospace' }}>{m.total}</div>
                          <div style={{ fontSize:11, color:'var(--text-dim)' }}>{pct}% dos casos</div>
                        </div>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width:`${bar}%`, background:'var(--red)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
