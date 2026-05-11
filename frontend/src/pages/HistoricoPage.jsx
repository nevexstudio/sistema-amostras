import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import Topbar from '../components/Topbar';
import { useAuth } from '../context/AuthContext';

const TIPO_ICONS = {
  retirada: { icon: '↗', color: 'var(--yellow)' },
  devolucao: { icon: '↙', color: 'var(--blue)' },
  apresentacao: { icon: '◎', color: 'var(--purple)' },
  criacao: { icon: '✦', color: 'var(--green)' },
  atualizacao_status: { icon: '⟳', color: 'var(--text-muted)' },
  descarte: { icon: '✕', color: 'var(--red)' },
};

export default function HistoricoPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [amostras, setAmostras] = useState([]);
  const [selectedId, setSelectedId] = useState(id || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Consultores veem apenas as amostras em que têm movimentações/apresentações
    const url = isAdmin ? '/amostras' : '/amostras?apenas_minhas=1';
    api.get(url).then(r => setAmostras(r.data));
  }, [isAdmin]);

  useEffect(() => {
    if (selectedId) {
      setLoading(true);
      api.get(`/amostras/${selectedId}/historico`).then(r => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
    }
  }, [selectedId]);

  useEffect(() => {
    if (id && id !== selectedId) setSelectedId(id);
  }, [id]);

  const handleSelect = (val) => {
    setSelectedId(val);
    if (val) navigate(`/historico/${val}`, { replace: true });
    else navigate('/historico', { replace: true });
  };

  return (
    <>
      <Topbar title={isAdmin ? 'Histórico de Amostra' : 'Meu Histórico'}>
        <select
          value={selectedId}
          onChange={e => handleSelect(e.target.value)}
          style={{ minWidth: 260, fontSize: 13 }}
        >
          <option value="">Selecionar amostra...</option>
          {amostras.map(a => <option key={a.id} value={a.id}>[{a.codigo_interno}] {a.produto_nome}</option>)}
        </select>
      </Topbar>

      <div className="page-body">
        {!selectedId && amostras.length === 0 && !isAdmin && (
          <div className="empty-state" style={{ paddingTop: 80 }}>
            <div className="empty-state-icon">⊙</div>
            <h3>Nenhuma movimentação ainda</h3>
            <p>Seu histórico aparecerá aqui após você retirar ou registrar apresentações</p>
          </div>
        )}
        {!selectedId && (amostras.length > 0 || isAdmin) && (
          <div className="empty-state" style={{ paddingTop: 80 }}>
            <div className="empty-state-icon">⊙</div>
            <h3>Selecione uma amostra</h3>
            <p>Escolha uma amostra acima para ver {isAdmin ? 'o histórico completo' : 'o seu histórico'}</p>
          </div>
        )}

        {loading && <div className="loading-center"><div className="spinner" /><span>Carregando histórico...</span></div>}

        {!loading && data && (
          <>
            {/* Amostra Info */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                    <h2 style={{ fontSize: 18, fontWeight: 700 }}>{data.amostra.produto_nome}</h2>
                    <StatusBadge status={data.amostra.status} />
                  </div>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <div className="info-row" style={{ flexDirection: 'column', gap: 0, padding: 0, border: 'none' }}>
                      <span className="info-key">Código</span>
                      <span className="info-val mono">{data.amostra.codigo_interno}</span>
                    </div>
                    {data.amostra.marca && <div style={{ flexDirection: 'column', display: 'flex' }}><span className="info-key">Marca</span><span className="info-val">{data.amostra.marca}</span></div>}
                    {data.amostra.categoria && <div style={{ flexDirection: 'column', display: 'flex' }}><span className="info-key">Categoria</span><span className="info-val">{data.amostra.categoria}</span></div>}
                    <div style={{ flexDirection: 'column', display: 'flex' }}><span className="info-key">Quantidade</span><span className="info-val mono">{data.amostra.quantidade}</span></div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  {[
                    ['Retiradas', data.movimentacoes.length, 'var(--yellow)'],
                    ['Apresentações', data.apresentacoes.length, 'var(--purple)'],
                    ['Vendas', data.apresentacoes.filter(p => p.resultado === 'venda').length, 'var(--green)'],
                  ].map(([label, val, color]) => (
                    <div key={label} style={{ textAlign: 'center', background: 'var(--surface)', padding: '12px 16px', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 22, fontWeight: 700, color, fontFamily: 'JetBrains Mono, monospace' }}>{val}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid-2">
              {/* Timeline */}
              <div className="card">
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Linha do Tempo ({data.logs.length})
                </h3>
                {data.logs.length === 0 ? (
                  <div className="empty-state"><p>Sem eventos registrados</p></div>
                ) : (
                  <div className="timeline">
                    {data.logs.map(log => {
                      const t = TIPO_ICONS[log.tipo] || { icon: '•', color: 'var(--text-muted)' };
                      return (
                        <div className="timeline-item" key={log.id}>
                          <div className="timeline-dot" style={{ borderColor: t.color, color: t.color }}>{t.icon}</div>
                          <div className="timeline-content">
                            <div className="timeline-title">{log.descricao}</div>
                            <div className="timeline-meta">
                              {log.usuario_nome && <><strong>{log.usuario_nome}</strong> • </>}
                              {log.created_at?.substring(0, 16)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* Movimentações */}
                <div className="card">
                  <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 14, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Movimentações
                  </h3>
                  {data.movimentacoes.length === 0 ? (
                    <div className="empty-state"><p>Nenhuma movimentação</p></div>
                  ) : data.movimentacoes.map(m => (
                    <div key={m.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{m.usuario_nome}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.data_retirada}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span>Qtd: {m.quantidade}</span>
                        {m.data_devolucao && <><span>•</span><span style={{ color: 'var(--green)' }}>Devolvido: {m.data_devolucao} ({m.condicao})</span></>}
                        {!m.data_devolucao && <span style={{ color: 'var(--yellow)' }}>Em aberto</span>}
                        {m.total_apresentacoes > 0 && <><span>•</span><span>{m.total_apresentacoes} apres.</span></>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Apresentações */}
                <div className="card">
                  <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 14, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Apresentações
                  </h3>
                  {data.apresentacoes.length === 0 ? (
                    <div className="empty-state"><p>Nenhuma apresentação</p></div>
                  ) : data.apresentacoes.map(p => (
                    <div key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <div>
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{p.cliente_nome}</span>
                          {p.empresa && <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 6 }}>({p.empresa})</span>}
                        </div>
                        <StatusBadge status={p.resultado} />
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                        <span>{p.consultor_nome}</span>
                        <span>•</span>
                        <span>{p.data_apresentacao}</span>
                        <span>•</span>
                        <span>{p.forma_apresentacao}</span>
                        <span>•</span>
                        <span style={{ color: 'var(--amber)' }}>{p.chance_fechamento}% chance</span>
                      </div>
                      {p.proximo_passo && <div style={{ fontSize: 12, color: 'var(--amber)', marginTop: 4 }}>→ {p.proximo_passo}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
