const db = require('../database/db');

const getDashboard = (req, res) => {
  try {
    // Totais de amostras por status
    const totaisStatus = db.prepare(`
      SELECT status, COUNT(*) as total
      FROM amostras
      WHERE status != 'descartada'
      GROUP BY status
    `).all();

    const sm = {};
    totaisStatus.forEach(s => {
      sm[s.status] = s.total;
    });

    const totalAmostras = db.prepare(`
      SELECT COUNT(*) as c
      FROM amostras
      WHERE status != 'descartada'
    `).get().c;

    // Quantities summary
    const qtdSummary = db.prepare(`
      SELECT
        SUM(quantidade_total) as total_total,
        SUM(quantidade_disponivel) as total_disponivel,
        SUM(quantidade_em_uso) as total_em_uso,
        SUM(quantidade_com_cliente) as total_com_cliente,
        SUM(quantidade_perdida) as total_perdida
      FROM amostras
      WHERE status != 'descartada'
    `).get();

    // Taxa de conversão
    const totalApresentacoes = db.prepare(`
      SELECT COUNT(*) as c
      FROM apresentacoes
    `).get().c;

    const totalVendas = db.prepare(`
      SELECT COUNT(*) as c
      FROM apresentacoes
      WHERE resultado = 'venda' OR desfecho_status = 'venda'
    `).get().c;

    const taxaConversao =
      totalApresentacoes > 0
        ? ((totalVendas / totalApresentacoes) * 100).toFixed(1)
        : '0.0';

    // Negociações pendentes
    const negociacoesPendentes = db.prepare(`
      SELECT COUNT(*) as c
      FROM apresentacoes
      WHERE resultado = 'negociacao'
      AND desfecho_status IS NULL
    `).get().c;

    // Top produtos
    const topProdutos = db.prepare(`
      SELECT
        a.produto_nome,
        a.codigo_interno,
        a.categoria,
        COUNT(p.id) as total_apresentacoes,
        SUM(CASE WHEN p.resultado = 'venda' OR p.desfecho_status = 'venda' THEN 1 ELSE 0 END) as total_vendas,
        ROUND(AVG(p.chance_fechamento), 1) as media_chance
      FROM apresentacoes p
      JOIN amostras a ON p.amostra_id = a.id
      GROUP BY a.id
      ORDER BY total_apresentacoes DESC
      LIMIT 5
    `).all();

    // Ranking consultores
    const topConsultores = db.prepare(`
      SELECT
        u.nome,
        u.email,
        COUNT(DISTINCT m.id) as total_retiradas,
        COUNT(p.id) as total_apresentacoes,
        SUM(CASE WHEN p.resultado = 'venda' OR p.desfecho_status = 'venda' THEN 1 ELSE 0 END) as total_vendas,
        CASE
          WHEN COUNT(p.id) > 0 THEN
            ROUND(
              SUM(CASE WHEN p.resultado = 'venda' OR p.desfecho_status = 'venda' THEN 1.0 ELSE 0 END)
              / COUNT(p.id) * 100,
              1
            )
          ELSE 0
        END as taxa_conversao
      FROM usuarios u
      LEFT JOIN movimentacoes m ON u.id = m.usuario_id
      LEFT JOIN apresentacoes p ON u.id = p.usuario_id
      WHERE u.perfil IN ('consultor','executivo')
      AND u.ativo = 1
      GROUP BY u.id
      ORDER BY total_apresentacoes DESC, total_vendas DESC
      LIMIT 10
    `).all();

    // Resultados por tipo
    const resultadosPorTipo = db.prepare(`
      SELECT resultado, COUNT(*) as total
      FROM apresentacoes
      GROUP BY resultado
      ORDER BY total DESC
    `).all();

    // Amostras em atraso
    const emAtraso = db.prepare(`
      SELECT
        m.id,
        m.data_retirada,
        m.previsao_devolucao,
        a.produto_nome,
        a.codigo_interno,
        u.nome as consultor_nome
      FROM movimentacoes m
      JOIN amostras a ON m.amostra_id = a.id
      JOIN usuarios u ON m.usuario_id = u.id
      WHERE m.data_devolucao IS NULL
      AND m.previsao_devolucao IS NOT NULL
      AND m.previsao_devolucao < date('now')
      ORDER BY m.previsao_devolucao ASC
    `).all();

    // NOVO: movimentações vencendo em até 12h
    const todasAbertasComPrazo = db.prepare(`
      SELECT
        m.id,
        m.amostra_id,
        m.usuario_id,
        m.quantidade,
        m.previsao_devolucao,
        u.nome as consultor_nome,
        u.email as consultor_email,
        a.produto_nome,
        a.codigo_interno
      FROM movimentacoes m
      JOIN usuarios u ON m.usuario_id = u.id
      JOIN amostras a ON m.amostra_id = a.id
      WHERE m.data_devolucao IS NULL
      AND m.previsao_devolucao IS NOT NULL
      ORDER BY m.previsao_devolucao ASC
    `).all();

    const DOZE_HORAS_MS = 12 * 60 * 60 * 1000;
    const agora = new Date();

    const proximasVencimento = todasAbertasComPrazo.filter(m => {
      const dtStr =
        m.previsao_devolucao.includes('T') || m.previsao_devolucao.includes(' ')
          ? m.previsao_devolucao.replace(' ', 'T')
          : `${m.previsao_devolucao}T23:59:59`;

      const dtDev = new Date(dtStr);

      if (isNaN(dtDev.getTime())) return false;

      const ms = dtDev.getTime() - agora.getTime();

      return ms >= -60000 && ms <= DOZE_HORAS_MS;
    });

    // Últimas movimentações
    const ultimasMovimentacoes = db.prepare(`
      SELECT
        m.tipo,
        m.data_retirada,
        m.data_devolucao,
        m.created_at,
        a.produto_nome,
        a.codigo_interno,
        u.nome as usuario_nome
      FROM movimentacoes m
      JOIN amostras a ON m.amostra_id = a.id
      JOIN usuarios u ON m.usuario_id = u.id
      ORDER BY m.created_at DESC
      LIMIT 8
    `).all();

    res.json({
      resumo: {
        totalAmostras,
        disponiveis: sm['disponivel'] || 0,
        emUso: sm['em_uso'] || 0,
        comCliente: sm['com_cliente'] || 0,
        perdidas: sm['perdida'] || 0,
      },
      quantidades: {
        totalUnidades: qtdSummary.total_total || 0,
        totalDisponivel: qtdSummary.total_disponivel || 0,
        totalEmUso: qtdSummary.total_em_uso || 0,
        totalComCliente: qtdSummary.total_com_cliente || 0,
        totalPerdida: qtdSummary.total_perdida || 0,
      },
      conversao: {
        totalApresentacoes,
        totalVendas,
        taxaConversao,
        negociacoesPendentes,
      },
      topProdutos,
      topConsultores,
      resultadosPorTipo,
      emAtraso,
      proximas_vencimento: {
        total: proximasVencimento.length,
        itens: proximasVencimento,
      },
      ultimasMovimentacoes,
    });
  } catch (err) {
    console.error('[dashboard] ❌', err.message);
    res.status(500).json({
      error: 'Erro ao carregar dashboard',
      details: err.message,
    });
  }
};

module.exports = { getDashboard };