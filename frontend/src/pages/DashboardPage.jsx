import React, { useEffect, useState } from 'react';
import api from '../services/api';
import Topbar from '../components/Topbar';

const TIPO_ICONS = {
  retirada:'↗', devolucao:'↙', apresentacao:'◎', criacao:'✦',
  atualizacao_status:'⟳', descarte:'✕', desfecho:'🏁',
};
const RESULTADO_COLORS = {
  venda:'var(--green)', interessado:'var(--blue)', negociacao:'var(--purple)',
  proposta:'var(--yellow)', sem_interesse:'var(--red)',
};

function Stat({ label, value, sub, color, icon }) {
  return (
    <div className="stat-card" style={{ '--stat-color': color }}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
      {icon && <div className="stat-icon">{icon}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [err403, setErr403]   = useState(false);

  useEffect(() => {
    api.get('/dashboard')
      .then(r => setData(r.data))
      .catch(e => {
        if (e.response?.status === 403) setErr403(true);
        console.error(e);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <>
      <Topbar title="Dashboard" />
      <div className="loading-center"><div className="spinner" /><span>Carregando...</span></div>
    </>
  );

  if (err403) return (
    <>
      <Topbar title="Dashboard" />
      <div className="page-body">
        <div className="alert alert-error">
          🔒 Acesso permitido apenas para administradores.
        </div>
      </div>
    </>
  );

  if (!data) return (
    <>
      <Topbar title="Dashboard" />
      <div className="page-body"><div className="alert alert-error">Erro ao carregar dados.</div></div>
    </>
  );

  const { resumo, quantidades, conversao, topProdutos, topConsultores, resultadosPorTipo, emAtraso, ultimasMovimentacoes } = data;
  const totalResultados = resultadosPorTipo.reduce((s, r) => s + r.total, 0);

  return (
    <>
      <Topbar title="Dashboard">
        <span style={{ fontSize:12, color:'var(--text-dim)' }}>
          {new Date().toLocaleDateString('pt-BR', { weekday:'short', day:'2-digit', month:'short' })}
        </span>
      </Topbar>
      <div className="page-body">

        {/* KPIs — Amostras */}
        <div className="section">
          <div className="section-header"><span className="section-title">Resumo de Amostras</span></div>
          <div className="stat-grid">
            <Stat label="Total de Amostras" value={resumo.totalAmostras} sub="cadastros ativos" icon="⬡" />
            <Stat label="Disponíveis"  value={resumo.disponiveis}  sub={`${quantidades.totalDisponivel} unid. livres`} color="var(--green)"  icon="✓" />
            <Stat label="Em Uso"       value={resumo.emUso}        sub={`${quantidades.totalEmUso} unid. retiradas`}  color="var(--yellow)" icon="↗" />
            <Stat label="Com Cliente"  value={resumo.comCliente}   sub={`${quantidades.totalComCliente} unid.`}       color="var(--blue)"   icon="◎" />
            <Stat label="Perdidas"     value={resumo.perdidas}     sub={`${quantidades.totalPerdida} unid.`}          color="var(--red)"    icon="✕" />
            <Stat label="Conversão"    value={`${conversao.taxaConversao}%`}
              sub={`${conversao.totalVendas} vendas / ${conversao.totalApresentacoes} apres.`}
              color="var(--green)" icon="◈" />
          </div>
        </div>

        {/* Negociações pendentes */}
        {conversao.negociacoesPendentes > 0 && (
          <div className="alert alert-warn" style={{ marginBottom:20 }}>
            ⏳ <strong>{conversao.negociacoesPendentes}</strong> negociação{conversao.negociacoesPendentes > 1 ? 'ções' : ''} aguardando desfecho.
            Acesse <strong>Apresentações</strong> para registrar o resultado.
          </div>
        )}

        {/* Atraso */}
        {emAtraso.length > 0 && (
          <div style={{
            background:'rgba(248,113,113,0.08)', border:'1px solid rgba(248,113,113,0.25)',
            borderLeft:'3px solid var(--red)', borderRadius:'var(--radius)', padding:'14px 18px', marginBottom:20,
          }}>
            <div style={{ fontWeight:700, color:'var(--red)', marginBottom:10, fontSize:13 }}>
              ⚠ {emAtraso.length} amostra{emAtraso.length > 1 ? 's' : ''} com devolução em atraso
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Código</th><th>Produto</th><th>Consultor</th><th>Previsão</th></tr></thead>
                <tbody>
                  {emAtraso.map(m => (
                    <tr key={m.id}>
                      <td className="mono">{m.codigo_interno}</td>
                      <td><strong>{m.produto_nome}</strong></td>
                      <td>{m.consultor_nome}</td>
                      <td style={{ color:'var(--red)', fontWeight:600 }}>{m.previsao_devolucao}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid-2">
          <div className="card">
            <div className="section-header"><span className="section-title">Top Produtos Apresentados</span></div>
            {topProdutos.length === 0
              ? <div className="empty-state"><div className="empty-state-icon">◎</div><p>Sem apresentações</p></div>
              : topProdutos.map((p, i) => (
                <div className="rank-row" key={i}>
                  <span className="rank-num">#{i+1}</span>
                  <div style={{ flex:1 }}>
                    <div className="rank-name">{p.produto_nome}</div>
                    <div style={{ fontSize:11, color:'var(--text-dim)' }}>{p.categoria}</div>
                  </div>
                  <div className="rank-stat">
                    <div style={{ fontWeight:700, color:'var(--text)' }}>{p.total_apresentacoes} apres.</div>
                    <div style={{ color:'var(--green)', fontSize:11 }}>{p.total_vendas} vendas</div>
                  </div>
                </div>
              ))}
          </div>

          <div className="card">
            <div className="section-header"><span className="section-title">Ranking de Consultores</span></div>
            {topConsultores.filter(c => c.total_apresentacoes > 0).length === 0
              ? <div className="empty-state"><div className="empty-state-icon">◉</div><p>Sem dados</p></div>
              : topConsultores.filter(c => c.total_apresentacoes > 0).map((c, i) => (
                <div className="rank-row" key={i}>
                  <span className="rank-num">#{i+1}</span>
                  <div style={{ flex:1 }}>
                    <div className="rank-name">{c.nome}</div>
                    <div style={{ fontSize:11, color:'var(--text-dim)' }}>{c.total_apresentacoes} apres. • {c.total_vendas} vendas</div>
                  </div>
                  <div className="rank-stat">
                    <div style={{
                      fontWeight:700,
                      color: c.taxa_conversao >= 50 ? 'var(--green)' : c.taxa_conversao >= 25 ? 'var(--yellow)' : 'var(--red)'
                    }}>{c.taxa_conversao}%</div>
                    <div style={{ fontSize:11 }}>conversão</div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        <div style={{ height:20 }} />
        <div className="grid-2">
          <div className="card">
            <div className="section-header"><span className="section-title">Distribuição de Resultados</span></div>
            {resultadosPorTipo.length === 0
              ? <div className="empty-state"><p>Sem apresentações</p></div>
              : resultadosPorTipo.map(r => {
                const pct = totalResultados > 0 ? Math.round((r.total/totalResultados)*100) : 0;
                return (
                  <div key={r.resultado} style={{ marginBottom:12 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4, fontSize:13 }}>
                      <span style={{ color: RESULTADO_COLORS[r.resultado] || 'var(--text)' }}>{r.resultado}</span>
                      <span style={{ fontWeight:600, color:'var(--text)' }}>{r.total} ({pct}%)</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{
                        width:`${pct}%`,
                        background: RESULTADO_COLORS[r.resultado] || 'var(--accent-bright)'
                      }} />
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="card">
            <div className="section-header"><span className="section-title">Últimas Movimentações</span></div>
            {ultimasMovimentacoes.length === 0
              ? <div className="empty-state"><p>Sem movimentações</p></div>
              : ultimasMovimentacoes.slice(0, 6).map((m, i) => (
                <div className="timeline-item" key={i}>
                  <div className="timeline-dot"
                    style={{ color: m.tipo === 'retirada' ? 'var(--yellow)' : 'var(--blue)' }}>
                    {TIPO_ICONS[m.tipo] || '•'}
                  </div>
                  <div className="timeline-content">
                    <div className="timeline-title">{m.produto_nome}</div>
                    <div className="timeline-meta">{m.usuario_nome} • {m.tipo} • {m.created_at?.substring(0,16)}</div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}
