const db = require('../database/db');
const { deleteUpload } = require('../middleware/upload');
const { enviarNotificacaoRetirada } = require('../services/notificacaoRetiradaService'); // ← NOVO

// ─── Helpers ──────────────────────────────────────────────────────────────────
function registrarHistorico(amostra_id, usuario_id, tipo, descricao, dados_extras = null) {
  db.prepare(`INSERT INTO historico (amostra_id,usuario_id,tipo,descricao,dados_extras) VALUES (?,?,?,?,?)`)
    .run(amostra_id, usuario_id, tipo, descricao, dados_extras);
}

function getFileUrl(files, field, subdir) {
  const f = files?.[field]?.[0];
  return f ? `/uploads/${subdir}/${f.filename}` : null;
}

function calcStatus(disp, em_uso, com_cli, perdida) {
  if (disp > 0) return 'disponivel';
  if (em_uso > 0) return 'em_uso';
  if (com_cli > 0) return 'com_cliente';
  if (perdida > 0) return 'perdida';
  return 'descartada';
}

// ─── LISTAR ───────────────────────────────────────────────────────────────────
const listar = (req, res) => {
  const { status, categoria, search, apenas_minhas } = req.query;
  let q = `
    SELECT a.*,
      (SELECT COUNT(*) FROM movimentacoes m WHERE m.amostra_id=a.id AND m.tipo='retirada') as total_retiradas,
      (SELECT COUNT(*) FROM apresentacoes p WHERE p.amostra_id=a.id) as total_apresentacoes
    FROM amostras a WHERE 1=1
  `;
  const p = [];
  if (status)    { q += ' AND a.status=?'; p.push(status); }
  if (categoria) { q += ' AND a.categoria=?'; p.push(categoria); }
  if (search)    { q += ' AND (a.produto_nome LIKE ? OR a.codigo_interno LIKE ? OR a.marca LIKE ?)'; p.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  // Filtra apenas amostras que o usuário atual movimentou (para histórico do consultor)
  if (apenas_minhas === '1') {
    q += ` AND (EXISTS (SELECT 1 FROM movimentacoes mv WHERE mv.amostra_id=a.id AND mv.usuario_id=?)
              OR EXISTS (SELECT 1 FROM apresentacoes ap WHERE ap.amostra_id=a.id AND ap.usuario_id=?))`;
    p.push(req.user.id, req.user.id);
  }
  q += ' ORDER BY a.created_at DESC';
  res.json(db.prepare(q).all(...p));
};

// ─── BUSCAR POR ID ────────────────────────────────────────────────────────────
const buscarPorId = (req, res) => {
  const a = db.prepare(`
    SELECT a.*,
      (SELECT COUNT(*) FROM apresentacoes p WHERE p.amostra_id=a.id) as total_apresentacoes,
      (SELECT COUNT(*) FROM apresentacoes p WHERE p.amostra_id=a.id AND p.resultado='venda') as total_vendas
    FROM amostras a WHERE a.id=?
  `).get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Amostra não encontrada' });
  res.json(a);
};

// ─── CRIAR ────────────────────────────────────────────────────────────────────
const criar = (req, res) => {
  const { codigo_interno, produto_nome, descricao, marca, categoria, quantidade } = req.body;
  if (!codigo_interno?.trim()) return res.status(400).json({ error: 'Campo obrigatório: codigo_interno' });
  if (!produto_nome?.trim())   return res.status(400).json({ error: 'Campo obrigatório: produto_nome' });

  const qtd = parseInt(quantidade) || 1;
  const foto_url          = getFileUrl(req.files, 'foto', 'amostras');
  const ficha_tecnica_url = getFileUrl(req.files, 'ficha_tecnica', 'fichas');

  try {
    const r = db.prepare(`
      INSERT INTO amostras
        (codigo_interno,produto_nome,descricao,marca,categoria,
         quantidade,quantidade_total,quantidade_disponivel,
         foto_url,ficha_tecnica_url)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `).run(codigo_interno.trim(), produto_nome.trim(),
           descricao||null, marca||null, categoria||null,
           qtd, qtd, qtd,
           foto_url, ficha_tecnica_url);

    const nova = db.prepare('SELECT * FROM amostras WHERE id=?').get(r.lastInsertRowid);
    registrarHistorico(nova.id, req.user.id, 'criacao', `Cadastrada por ${req.user.nome}`);
    console.log(`[amostras] ✅ Criada: ${nova.codigo_interno}`);
    res.status(201).json(nova);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Código interno já existe' });
    console.error('[amostras] criar:', e.message);
    res.status(500).json({ error: 'Erro ao criar amostra' });
  }
};

// ─── ATUALIZAR ────────────────────────────────────────────────────────────────
const atualizar = (req, res) => {
  const { produto_nome, descricao, marca, categoria, quantidade, status } = req.body;
  const amostra = db.prepare('SELECT * FROM amostras WHERE id=?').get(req.params.id);
  if (!amostra) return res.status(404).json({ error: 'Amostra não encontrada' });

  const statusValidos = ['disponivel','em_uso','com_cliente','perdida','descartada'];
  if (status && !statusValidos.includes(status)) return res.status(400).json({ error: 'Status inválido' });

  let foto_url          = amostra.foto_url;
  let ficha_tecnica_url = amostra.ficha_tecnica_url;
  if (req.files?.foto?.[0])         { deleteUpload(amostra.foto_url);          foto_url          = getFileUrl(req.files,'foto','amostras'); }
  if (req.files?.ficha_tecnica?.[0]){ deleteUpload(amostra.ficha_tecnica_url); ficha_tecnica_url = getFileUrl(req.files,'ficha_tecnica','fichas'); }

  let newQtdTotal = amostra.quantidade_total;
  let newQtdDisp  = amostra.quantidade_disponivel;
  if (quantidade) {
    const qtd = parseInt(quantidade) || amostra.quantidade;
    const diff = qtd - amostra.quantidade_total;
    newQtdTotal = qtd;
    newQtdDisp  = Math.max(0, amostra.quantidade_disponivel + diff);
  }

  db.prepare(`
    UPDATE amostras SET
      produto_nome=COALESCE(?,produto_nome), descricao=COALESCE(?,descricao),
      marca=COALESCE(?,marca), categoria=COALESCE(?,categoria),
      quantidade=?, quantidade_total=?, quantidade_disponivel=?,
      status=COALESCE(?,status),
      foto_url=?, ficha_tecnica_url=?,
      updated_at=datetime('now','localtime')
    WHERE id=?
  `).run(
    produto_nome||null, descricao||null, marca||null, categoria||null,
    newQtdTotal, newQtdTotal, newQtdDisp,
    status||null, foto_url, ficha_tecnica_url,
    req.params.id
  );

  if (status && status !== amostra.status) {
    registrarHistorico(amostra.id, req.user.id, 'atualizacao_status',
      `Status: ${amostra.status} → ${status}`);
  }
  res.json(db.prepare('SELECT * FROM amostras WHERE id=?').get(req.params.id));
};

// ─── REMOVER ─────────────────────────────────────────────────────────────────
const remover = (req, res) => {
  if (req.user.perfil !== 'admin') return res.status(403).json({ error: 'Apenas admins podem excluir amostras' });

  const a = db.prepare('SELECT * FROM amostras WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Amostra não encontrada' });

  const modo = req.query.modo || 'descartar';

  if (modo === 'permanente') {
    const movs = db.prepare('SELECT COUNT(*) as c FROM movimentacoes WHERE amostra_id=?').get(a.id);
    if (movs.c > 0) {
      return res.status(400).json({
        error: `Não é possível excluir permanentemente: esta amostra possui ${movs.c} movimentação(ões) registrada(s). Use "Descartar" para manter o histórico.`
      });
    }
    db.prepare('DELETE FROM historico WHERE amostra_id=?').run(a.id);
    db.prepare('DELETE FROM amostras WHERE id=?').run(a.id);
    console.log(`[remover] 🗑 Amostra #${a.id} (${a.codigo_interno}) excluída permanentemente por ${req.user.nome}`);
    return res.json({ message: `Amostra "${a.produto_nome}" excluída permanentemente.` });
  }

  if (a.status === 'descartada') {
    return res.status(400).json({ error: 'Amostra já está descartada' });
  }
  const movAberta = db.prepare(`SELECT COUNT(*) as c FROM movimentacoes WHERE amostra_id=? AND data_devolucao IS NULL`).get(a.id);
  if (movAberta.c > 0) {
    return res.status(400).json({
      error: `Não é possível descartar: há ${movAberta.c} movimentação(ões) em aberto para esta amostra. Aguarde a devolução.`
    });
  }
  db.prepare(`UPDATE amostras SET status='descartada', updated_at=datetime('now','localtime') WHERE id=?`).run(a.id);
  registrarHistorico(a.id, req.user.id, 'descarte', `Descartada por ${req.user.nome}`);
  console.log(`[remover] ✅ Amostra #${a.id} (${a.codigo_interno}) descartada por ${req.user.nome}`);
  res.json({ message: `Amostra "${a.produto_nome}" descartada com sucesso.` });
};

// ─── RETIRAR ──────────────────────────────────────────────────────────────────
// ⚠ MODIFICADO: dispara notificação por e-mail após salvar com sucesso.
// O envio é feito em bloco separado (try/catch isolado) — nunca quebra o fluxo.
const retirar = async (req, res) => {
  const { amostra_id, quantidade, data_retirada, previsao_devolucao, observacao } = req.body;

  const erros = [];
  if (!amostra_id)    erros.push('amostra_id');
  if (!data_retirada) erros.push('data_retirada');
  if (erros.length)   return res.status(400).json({ error: `Campos obrigatórios ausentes: ${erros.join(', ')}` });

  const id = parseInt(amostra_id);
  if (isNaN(id)) return res.status(400).json({ error: 'amostra_id inválido' });

  const a = db.prepare('SELECT * FROM amostras WHERE id=?').get(id);
  if (!a) return res.status(404).json({ error: 'Amostra não encontrada' });

  if (a.status === 'descartada') {
    return res.status(400).json({ error: 'Amostra descartada não pode ser retirada' });
  }

  const qtd = parseInt(quantidade) || 1;
  if (qtd < 1) return res.status(400).json({ error: 'Quantidade deve ser maior que zero' });
  if (qtd > a.quantidade_disponivel) {
    return res.status(400).json({
      error: `Quantidade indisponível para retirada. Disponível: ${a.quantidade_disponivel}, solicitado: ${qtd}`
    });
  }

  // ── Atualiza quantidades ───────────────────────────────────────────────────
  const novaDisp  = a.quantidade_disponivel - qtd;
  const novoEmUso = a.quantidade_em_uso + qtd;
  const novoStatus = calcStatus(novaDisp, novoEmUso, a.quantidade_com_cliente, a.quantidade_perdida);

  const mov = db.prepare(`
    INSERT INTO movimentacoes
      (amostra_id, usuario_id, tipo, quantidade, data_retirada, previsao_devolucao, observacao)
    VALUES (?, ?, 'retirada', ?, ?, ?, ?)
  `).run(id, req.user.id, qtd, data_retirada, previsao_devolucao || null, observacao || null);

  const movId = mov.lastInsertRowid;

  db.prepare(`
    UPDATE amostras SET
      quantidade_disponivel=?, quantidade_em_uso=?, status=?,
      updated_at=datetime('now','localtime')
    WHERE id=?
  `).run(novaDisp, novoEmUso, novoStatus, id);

  registrarHistorico(id, req.user.id, 'retirada',
    `Retirada por ${req.user.nome}. Qtd: ${qtd}. Disponível restante: ${novaDisp}`,
    JSON.stringify({ movimentacao_id: movId })
  );

  console.log(`[retirada] ✅ Amostra #${id} (${qtd}un) por ${req.user.nome} — disp: ${novaDisp} em_uso: ${novoEmUso}`);

  // ── Responde ao cliente IMEDIATAMENTE (não aguarda o e-mail) ───────────────
  res.status(201).json({
    message: `Amostra retirada com sucesso! Quantidade disponível restante: ${novaDisp}`,
    movimentacao_id: movId,
    quantidade_disponivel: novaDisp,
    quantidade_em_uso: novoEmUso,
  });

  // ── Dispara notificação de forma assíncrona e isolada ─────────────────────
  // Bloco completamente separado: qualquer falha aqui NÃO afeta a resposta já enviada.
  try {
    // Busca e-mail do consultor (req.user pode não ter o email, dependendo do payload JWT)
    const usuarioDb = db.prepare('SELECT email FROM usuarios WHERE id=?').get(req.user.id);
    const consultor_email = usuarioDb?.email || req.user.email || '';

    await enviarNotificacaoRetirada({
      consultor_nome:     req.user.nome,
      consultor_email,
      produto_nome:       a.produto_nome,
      codigo_interno:     a.codigo_interno,
      quantidade:         qtd,
      data_retirada,
      previsao_devolucao: previsao_devolucao || null,
      observacao:         observacao || null,
      movimentacao_id:    movId,
    });

    // Registra que a notificação foi enviada (evita duplicatas em eventual retry)
    db.prepare(`
      UPDATE movimentacoes
      SET notificacao_retirada_enviada    = 1,
          notificacao_retirada_enviada_em = datetime('now','localtime')
      WHERE id = ?
    `).run(movId);

  } catch (emailErr) {
    // Nunca propaga — apenas loga
    console.error(`[retirada] ❌ Falha na notificação de retirada (mov. #${movId}):`, emailErr.message);
  }
};

// ─── DEVOLVER ────────────────────────────────────────────────────────────────
const devolver = (req, res) => {
  const { movimentacao_id, data_devolucao, condicao, destino, observacao } = req.body;

  const erros = [];
  if (!movimentacao_id) erros.push('movimentacao_id');
  if (!data_devolucao)  erros.push('data_devolucao');
  if (!condicao)        erros.push('condicao');
  if (!destino)         erros.push('destino');
  if (erros.length) return res.status(400).json({ error: `Campos obrigatórios: ${erros.join(', ')}` });

  const movId = parseInt(movimentacao_id);
  const mov = db.prepare('SELECT * FROM movimentacoes WHERE id=?').get(movId);
  if (!mov) return res.status(404).json({ error: 'Movimentação não encontrada' });
  if (mov.data_devolucao) return res.status(400).json({ error: 'Esta movimentação já foi devolvida' });

  if (req.user.perfil !== 'admin' && mov.usuario_id !== req.user.id) {
    return res.status(403).json({ error: 'Você só pode devolver suas próprias amostras' });
  }

  const apres = db.prepare('SELECT id FROM apresentacoes WHERE movimentacao_id=? LIMIT 1').get(movId);
  if (!apres) {
    return res.status(400).json({
      error: 'Antes de devolver esta amostra, registre a apresentação ao cliente.',
      code: 'APRESENTACAO_REQUIRED'
    });
  }

  const a = db.prepare('SELECT * FROM amostras WHERE id=?').get(mov.amostra_id);
  const qtd = mov.quantidade;

  let novoDisp    = a.quantidade_disponivel;
  let novoEmUso   = Math.max(0, a.quantidade_em_uso - qtd);
  let novoComCli  = a.quantidade_com_cliente;
  let novoPerdida = a.quantidade_perdida;

  if (destino === 'estoque') {
    novoDisp = a.quantidade_disponivel + qtd;
  } else if (destino === 'cliente') {
    novoComCli = a.quantidade_com_cliente + qtd;
  } else if (destino === 'perdida') {
    novoPerdida = a.quantidade_perdida + qtd;
  } else {
    return res.status(400).json({ error: `Destino inválido: ${destino}` });
  }

  const novoStatus = calcStatus(novoDisp, novoEmUso, novoComCli, novoPerdida);

  db.prepare(`UPDATE movimentacoes SET data_devolucao=?,condicao=?,destino=?,observacao=? WHERE id=?`)
    .run(data_devolucao, condicao, destino, observacao||null, movId);

  db.prepare(`
    UPDATE amostras SET
      quantidade_disponivel=?, quantidade_em_uso=?,
      quantidade_com_cliente=?, quantidade_perdida=?,
      status=?, updated_at=datetime('now','localtime')
    WHERE id=?
  `).run(novoDisp, novoEmUso, novoComCli, novoPerdida, novoStatus, a.id);

  registrarHistorico(a.id, req.user.id, 'devolucao',
    `Devolvida por ${req.user.nome}. Condição: ${condicao}. Destino: ${destino}`,
    JSON.stringify({ movimentacao_id: movId })
  );

  console.log(`[devolucao] ✅ Amostra #${a.id} (${qtd}un) → ${destino} | disp:${novoDisp} em_uso:${novoEmUso}`);
  res.json({
    message: 'Devolução registrada com sucesso',
    novo_status: novoStatus,
    quantidade_disponivel: novoDisp,
  });
};

// ─── HISTÓRICO ────────────────────────────────────────────────────────────────
const historico = (req, res) => {
  const a = db.prepare('SELECT * FROM amostras WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Amostra não encontrada' });

  const isAdmin = req.user.perfil === 'admin';
  const uid     = req.user.id;

  // Consultores veem apenas seus próprios registros desta amostra
  const logs = isAdmin
    ? db.prepare(`
        SELECT h.*, u.nome as usuario_nome
        FROM historico h LEFT JOIN usuarios u ON h.usuario_id=u.id
        WHERE h.amostra_id=? ORDER BY h.created_at DESC
      `).all(req.params.id)
    : db.prepare(`
        SELECT h.*, u.nome as usuario_nome
        FROM historico h LEFT JOIN usuarios u ON h.usuario_id=u.id
        WHERE h.amostra_id=? AND (h.usuario_id=? OR h.tipo='criacao')
        ORDER BY h.created_at DESC
      `).all(req.params.id, uid);

  const movimentacoes = isAdmin
    ? db.prepare(`
        SELECT m.*, u.nome as usuario_nome,
          (SELECT COUNT(*) FROM apresentacoes ap WHERE ap.movimentacao_id=m.id) as total_apresentacoes
        FROM movimentacoes m JOIN usuarios u ON m.usuario_id=u.id
        WHERE m.amostra_id=? ORDER BY m.created_at DESC
      `).all(req.params.id)
    : db.prepare(`
        SELECT m.*, u.nome as usuario_nome,
          (SELECT COUNT(*) FROM apresentacoes ap WHERE ap.movimentacao_id=m.id) as total_apresentacoes
        FROM movimentacoes m JOIN usuarios u ON m.usuario_id=u.id
        WHERE m.amostra_id=? AND m.usuario_id=? ORDER BY m.created_at DESC
      `).all(req.params.id, uid);

  const apresentacoes = isAdmin
    ? db.prepare(`
        SELECT p.*, u.nome as consultor_nome
        FROM apresentacoes p JOIN usuarios u ON p.usuario_id=u.id
        WHERE p.amostra_id=? ORDER BY p.data_apresentacao DESC
      `).all(req.params.id)
    : db.prepare(`
        SELECT p.*, u.nome as consultor_nome
        FROM apresentacoes p JOIN usuarios u ON p.usuario_id=u.id
        WHERE p.amostra_id=? AND p.usuario_id=? ORDER BY p.data_apresentacao DESC
      `).all(req.params.id, uid);

  res.json({ amostra: a, logs, movimentacoes, apresentacoes });
};

module.exports = { listar, buscarPorId, criar, atualizar, remover, retirar, devolver, historico };