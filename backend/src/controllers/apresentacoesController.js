const db = require('../database/db');

// ─── CRIAR ────────────────────────────────────────────────────────────────────
const criar = (req, res) => {
  const {
    movimentacao_id, cliente_nome, empresa, cnpj, filial,
    data_apresentacao, forma_apresentacao, feedback,
    resultado, chance_fechamento, proximo_passo
  } = req.body;

  if (!movimentacao_id || !cliente_nome || !data_apresentacao || !forma_apresentacao || !resultado) {
    return res.status(400).json({ error: 'Campos obrigatórios: movimentacao_id, cliente_nome, data_apresentacao, forma_apresentacao, resultado' });
  }

  const movId = parseInt(movimentacao_id);
  const mov = db.prepare('SELECT * FROM movimentacoes WHERE id=?').get(movId);
  if (!mov) return res.status(404).json({ error: 'Movimentação não encontrada' });
  if (mov.data_devolucao) return res.status(400).json({ error: 'Movimentação já encerrada (amostra devolvida)' });

  if (req.user.perfil !== 'admin' && mov.usuario_id !== req.user.id) {
    return res.status(403).json({ error: 'Você só pode registrar apresentações de suas próprias movimentações' });
  }

  const r = db.prepare(`
    INSERT INTO apresentacoes
      (movimentacao_id,amostra_id,usuario_id,cliente_nome,empresa,cnpj,filial,
       data_apresentacao,forma_apresentacao,feedback,resultado,chance_fechamento,proximo_passo)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(movId, mov.amostra_id, req.user.id,
    cliente_nome, empresa||null, cnpj||null, filial||null,
    data_apresentacao, forma_apresentacao, feedback||null,
    resultado, parseInt(chance_fechamento)||0, proximo_passo||null
  );

  db.prepare(`INSERT INTO historico (amostra_id,usuario_id,tipo,descricao,dados_extras) VALUES (?,?,'apresentacao',?,?)`)
    .run(mov.amostra_id, req.user.id,
      `Apresentado para ${cliente_nome} (${empresa||'—'}). Resultado: ${resultado}`,
      JSON.stringify({ apresentacao_id: r.lastInsertRowid, resultado, chance_fechamento })
    );

  console.log(`[apresentacao] ✅ #${r.lastInsertRowid} para ${cliente_nome} — ${resultado}`);
  res.status(201).json({ id: r.lastInsertRowid, message: 'Apresentação registrada com sucesso' });
};

// ─── REGISTRAR DESFECHO ───────────────────────────────────────────────────────
const registrarDesfecho = (req, res) => {
  const { id } = req.params;
  const { desfecho_status, desfecho_motivo, desfecho_data, desfecho_observacao } = req.body;

  if (!desfecho_status) return res.status(400).json({ error: 'Campo obrigatório: desfecho_status (venda|sem_venda)' });
  if (!['venda','sem_venda'].includes(desfecho_status)) return res.status(400).json({ error: 'desfecho_status deve ser "venda" ou "sem_venda"' });
  if (!desfecho_data) return res.status(400).json({ error: 'Campo obrigatório: desfecho_data' });
  if (desfecho_status === 'sem_venda' && !desfecho_motivo?.trim()) {
    return res.status(400).json({ error: 'Informe o motivo quando não houve venda' });
  }

  const apres = db.prepare('SELECT * FROM apresentacoes WHERE id=?').get(parseInt(id));
  if (!apres) return res.status(404).json({ error: 'Apresentação não encontrada' });

  // Só pode registrar desfecho para apresentações em negociação
  if (apres.resultado !== 'negociacao') {
    return res.status(400).json({ error: `Desfecho só pode ser registrado para apresentações com resultado "negociacao". Resultado atual: "${apres.resultado}"` });
  }

  if (req.user.perfil !== 'admin' && apres.usuario_id !== req.user.id) {
    return res.status(403).json({ error: 'Você só pode registrar desfechos de suas próprias apresentações' });
  }

  db.prepare(`
    UPDATE apresentacoes SET
      desfecho_status=?, desfecho_motivo=?, desfecho_data=?, desfecho_observacao=?,
      updated_at=datetime('now','localtime')
    WHERE id=?
  `).run(desfecho_status, desfecho_motivo||null, desfecho_data, desfecho_observacao||null, parseInt(id));

  // Registrar no histórico
  db.prepare(`INSERT INTO historico (amostra_id,usuario_id,tipo,descricao,dados_extras) VALUES (?,?,'desfecho',?,?)`)
    .run(apres.amostra_id, req.user.id,
      `Desfecho da negociação: ${desfecho_status === 'venda' ? '✅ Venda fechada' : `❌ Sem venda — ${desfecho_motivo}`}`,
      JSON.stringify({ apresentacao_id: parseInt(id), desfecho_status, desfecho_motivo })
    );

  console.log(`[desfecho] ✅ Apresentação #${id} → ${desfecho_status}`);
  res.json({ message: 'Desfecho registrado com sucesso', desfecho_status });
};

// ─── LISTAR ───────────────────────────────────────────────────────────────────
const listar = (req, res) => {
  const { resultado, usuario_id } = req.query;
  let q = `
    SELECT p.*, u.nome as consultor_nome, a.produto_nome, a.codigo_interno
    FROM apresentacoes p
    JOIN usuarios u ON p.usuario_id=u.id
    JOIN amostras a ON p.amostra_id=a.id
    WHERE 1=1
  `;
  const params = [];
  if (req.user.perfil !== 'admin') { q += ' AND p.usuario_id=?'; params.push(req.user.id); }
  else if (usuario_id)             { q += ' AND p.usuario_id=?'; params.push(usuario_id); }
  if (resultado) { q += ' AND p.resultado=?'; params.push(resultado); }
  q += ' ORDER BY p.data_apresentacao DESC';
  res.json(db.prepare(q).all(...params));
};

// ─── MOVIMENTAÇÕES ATIVAS (para retirada/devolução) ───────────────────────────
const minhasMovimentacoes = (req, res) => {
  const userId = req.user.perfil === 'admin' ? (req.query.usuario_id||null) : req.user.id;
  let q = `
    SELECT m.*,
      a.produto_nome, a.codigo_interno, a.status as amostra_status, a.foto_url,
      u.nome as usuario_nome,
      (SELECT COUNT(*) FROM apresentacoes ap WHERE ap.movimentacao_id=m.id) as tem_apresentacao
    FROM movimentacoes m
    JOIN amostras a ON m.amostra_id=a.id
    JOIN usuarios u ON m.usuario_id=u.id
    WHERE m.data_devolucao IS NULL
  `;
  const params = [];
  if (userId) { q += ' AND m.usuario_id=?'; params.push(userId); }
  q += ' ORDER BY m.data_retirada DESC';
  res.json(db.prepare(q).all(...params));
};

module.exports = { criar, registrarDesfecho, listar, minhasMovimentacoes };
