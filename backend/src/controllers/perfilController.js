const db   = require('../database/db');
const path = require('path');
const fs   = require('fs');

function calcMedalha(taxa) {
  if (taxa >= 75) return { nivel: 'diamante', label: 'Diamante', cor: '#00e5ff', emoji: '💎' };
  if (taxa >= 50) return { nivel: 'ouro',     label: 'Ouro',     cor: '#FFD700', emoji: '🥇' };
  if (taxa >= 25) return { nivel: 'prata',    label: 'Prata',    cor: '#C0C0C0', emoji: '🥈' };
  if (taxa > 0)   return { nivel: 'bronze',   label: 'Bronze',   cor: '#CD7F32', emoji: '🥉' };
  return           { nivel: 'iniciante', label: 'Iniciante', cor: '#6a86a0', emoji: '⭐' };
}

const getPerfil = (req, res) => {
  const u = db.prepare(
    'SELECT id,nome,email,perfil,foto_perfil_url,banner_url,created_at FROM usuarios WHERE id=?'
  ).get(req.user.id);
  if (!u) return res.status(404).json({ error: 'Usuário não encontrado' });

  const totalApres  = db.prepare('SELECT COUNT(*) as n FROM apresentacoes WHERE usuario_id=?').get(req.user.id).n;
  const totalVendas = db.prepare(`
    SELECT COUNT(*) as n FROM apresentacoes
    WHERE usuario_id=? AND (resultado='venda' OR desfecho_status='venda')
  `).get(req.user.id).n;
  const taxa = totalApres > 0 ? Math.round((totalVendas / totalApres) * 100) : 0;

  const totalRetiradas = db.prepare(
    "SELECT COUNT(*) as n FROM movimentacoes WHERE usuario_id=? AND tipo='retirada'"
  ).get(req.user.id).n;

  const rankingRows = db.prepare(`
    SELECT u.id,
      COUNT(p.id) as total_apres,
      SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1 ELSE 0 END) as total_vendas
    FROM usuarios u
    LEFT JOIN apresentacoes p ON p.usuario_id = u.id
    WHERE u.perfil IN ('consultor','executivo') AND u.ativo=1
    GROUP BY u.id
    ORDER BY
      CASE WHEN COUNT(p.id) > 0
        THEN CAST(SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1 ELSE 0 END) AS FLOAT) / COUNT(p.id)
        ELSE 0
      END DESC
  `).all();

  const posicao          = rankingRows.findIndex(r => r.id === req.user.id) + 1;
  const totalConsultores = rankingRows.length;

  res.json({
    ...u,
    stats: {
      total_apresentacoes: totalApres,
      total_vendas:        totalVendas,
      taxa_conversao:      taxa,
      total_retiradas:     totalRetiradas,
      posicao_ranking:     posicao,
      total_consultores:   totalConsultores,
    },
    medalha: calcMedalha(taxa),
  });
};

const atualizarPerfil = (req, res) => {
  const u = db.prepare('SELECT * FROM usuarios WHERE id=?').get(req.user.id);
  if (!u) return res.status(404).json({ error: 'Usuário não encontrado' });

  const novoNome = req.body.nome?.trim() || u.nome;
  let foto_perfil_url = u.foto_perfil_url;
  let banner_url      = u.banner_url;

  if (req.files?.foto_perfil?.[0]) {
    if (u.foto_perfil_url) {
      try { const abs = path.join(__dirname, '../../', u.foto_perfil_url); if (fs.existsSync(abs)) fs.unlinkSync(abs); } catch (_) {}
    }
    foto_perfil_url = `/uploads/perfis/${req.files.foto_perfil[0].filename}`;
  }

  if (req.files?.banner?.[0]) {
    if (u.banner_url) {
      try { const abs = path.join(__dirname, '../../', u.banner_url); if (fs.existsSync(abs)) fs.unlinkSync(abs); } catch (_) {}
    }
    banner_url = `/uploads/perfis/${req.files.banner[0].filename}`;
  }

  db.prepare('UPDATE usuarios SET nome=?,foto_perfil_url=?,banner_url=? WHERE id=?')
    .run(novoNome, foto_perfil_url, banner_url, req.user.id);

  res.json({ message: 'Perfil atualizado', nome: novoNome, foto_perfil_url, banner_url });
};

// Ranking geral de consultores (acessível a todos autenticados)
const getRanking = (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.nome, u.foto_perfil_url,
      COUNT(p.id) as total_apresentacoes,
      SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1 ELSE 0 END) as total_vendas
    FROM usuarios u
    LEFT JOIN apresentacoes p ON p.usuario_id = u.id
    WHERE u.perfil IN ('consultor','executivo') AND u.ativo=1
    GROUP BY u.id
    ORDER BY
      CASE WHEN COUNT(p.id) > 0
        THEN CAST(SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1 ELSE 0 END) AS FLOAT) / COUNT(p.id)
        ELSE 0
      END DESC
  `).all();

  const resultado = rows.map((r, i) => {
    const taxa = r.total_apresentacoes > 0
      ? Math.round((r.total_vendas / r.total_apresentacoes) * 100)
      : 0;
    return {
      posicao: i + 1,
      id:      r.id,
      nome:    r.nome,
      foto_perfil_url: r.foto_perfil_url,
      total_apresentacoes: r.total_apresentacoes,
      total_vendas:        r.total_vendas,
      taxa_conversao:      taxa,
      medalha:             calcMedalha(taxa),
    };
  });

  res.json(resultado);
};

module.exports = { getPerfil, atualizarPerfil, getRanking };
