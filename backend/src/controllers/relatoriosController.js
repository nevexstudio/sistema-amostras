const db = require('../database/db');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getRetiradasAtivas() {
  return db.prepare(`
    SELECT m.id as mov_id, m.data_retirada, m.previsao_devolucao, m.quantidade, m.observacao,
      a.codigo_interno, a.produto_nome, a.marca, a.categoria,
      u.nome as consultor_nome, u.email as consultor_email,
      (SELECT COUNT(*) FROM apresentacoes ap WHERE ap.movimentacao_id = m.id) as total_apresentacoes,
      CASE WHEN m.previsao_devolucao < date('now') THEN 1 ELSE 0 END as atrasada
    FROM movimentacoes m
    JOIN amostras a ON m.amostra_id = a.id
    JOIN usuarios u ON m.usuario_id = u.id
    WHERE m.data_devolucao IS NULL
    ORDER BY m.previsao_devolucao ASC, m.data_retirada ASC
  `).all();
}

function getEstoque() {
  return db.prepare(`
    SELECT a.codigo_interno, a.produto_nome, a.marca, a.categoria, a.status,
      a.quantidade_total, a.quantidade_disponivel, a.quantidade_em_uso,
      a.quantidade_com_cliente, a.quantidade_perdida,
      (SELECT COUNT(*) FROM apresentacoes p WHERE p.amostra_id = a.id) as total_apresentacoes,
      (SELECT COUNT(*) FROM apresentacoes p WHERE p.amostra_id = a.id
        AND (p.resultado='venda' OR p.desfecho_status='venda')) as total_vendas
    FROM amostras a WHERE a.status != 'descartada'
    ORDER BY a.categoria, a.produto_nome
  `).all();
}

function getApresentacoes(filtros = {}) {
  let q = `
    SELECT p.id, p.data_apresentacao, p.forma_apresentacao, p.resultado,
      p.chance_fechamento, p.feedback, p.proximo_passo,
      p.desfecho_status, p.desfecho_motivo, p.desfecho_data, p.desfecho_observacao,
      p.cliente_nome, p.empresa, p.cnpj,
      a.codigo_interno, a.produto_nome, a.marca, a.categoria,
      u.nome as consultor_nome, u.email as consultor_email
    FROM apresentacoes p
    JOIN amostras a ON p.amostra_id = a.id
    JOIN usuarios u ON p.usuario_id = u.id
    WHERE 1=1
  `;
  const params = [];
  if (filtros.resultado) { q += ' AND p.resultado=?'; params.push(filtros.resultado); }
  if (filtros.consultor_id) { q += ' AND p.usuario_id=?'; params.push(filtros.consultor_id); }
  if (filtros.amostra_id) { q += ' AND p.amostra_id=?'; params.push(filtros.amostra_id); }
  if (filtros.de) { q += ' AND p.data_apresentacao>=?'; params.push(filtros.de); }
  if (filtros.ate) { q += ' AND p.data_apresentacao<=?'; params.push(filtros.ate); }
  q += ' ORDER BY p.data_apresentacao DESC';
  return db.prepare(q).all(...params);
}

function getAnaliseMotivos() {
  return db.prepare(`
    SELECT
      p.desfecho_motivo,
      COUNT(*) as total,
      GROUP_CONCAT(a.produto_nome, ' | ') as produtos,
      GROUP_CONCAT(p.empresa, ' | ') as empresas
    FROM apresentacoes p
    JOIN amostras a ON p.amostra_id = a.id
    WHERE p.desfecho_status = 'sem_venda' AND p.desfecho_motivo IS NOT NULL
    GROUP BY p.desfecho_motivo
    ORDER BY total DESC
  `).all();
}

function getAnaliseAmostras() {
  return db.prepare(`
    SELECT a.codigo_interno, a.produto_nome, a.marca, a.categoria,
      COUNT(p.id) as total_apresentacoes,
      SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1 ELSE 0 END) as total_vendas,
      SUM(CASE WHEN p.resultado='sem_interesse' OR p.desfecho_status='sem_venda' THEN 1 ELSE 0 END) as total_rejeicoes,
      SUM(CASE WHEN p.resultado='negociacao' AND p.desfecho_status IS NULL THEN 1 ELSE 0 END) as em_negociacao,
      ROUND(AVG(p.chance_fechamento),1) as media_chance,
      CASE WHEN COUNT(p.id)>0
        THEN ROUND(SUM(CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN 1.0 ELSE 0 END)/COUNT(p.id)*100,1)
        ELSE 0 END as taxa_conversao
    FROM amostras a
    LEFT JOIN apresentacoes p ON p.amostra_id = a.id
    WHERE a.status != 'descartada'
    GROUP BY a.id
    ORDER BY total_apresentacoes DESC
  `).all();
}

function getAnaliseConsultores() {
  return db.prepare(`
    SELECT u.id, u.nome, u.email,
      COUNT(DISTINCT m.id) as total_retiradas,
      COUNT(DISTINCT p.id) as total_apresentacoes,
      COUNT(DISTINCT CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN p.id END) as total_vendas,
      COUNT(DISTINCT CASE WHEN p.resultado='negociacao' AND p.desfecho_status IS NULL THEN p.id END) as em_negociacao,
      ROUND(AVG(p.chance_fechamento),1) as media_chance,
      CASE WHEN COUNT(DISTINCT p.id)>0
        THEN ROUND(COUNT(DISTINCT CASE WHEN p.resultado='venda' OR p.desfecho_status='venda' THEN p.id END)*100.0/COUNT(DISTINCT p.id),1)
        ELSE 0 END as taxa_conversao
    FROM usuarios u
    LEFT JOIN movimentacoes m ON u.id = m.usuario_id
    LEFT JOIN apresentacoes p ON u.id = p.usuario_id
    WHERE u.perfil IN ('consultor','executivo') AND u.ativo = 1
    GROUP BY u.id ORDER BY total_apresentacoes DESC
  `).all();
}

// ─── JSON analytics endpoint ─────────────────────────────────────────────────
const getAnalytics = (req, res) => {
  try {
    res.json({
      retiradas_ativas: getRetiradasAtivas(),
      estoque: getEstoque(),
      apresentacoes: getApresentacoes(req.query),
      analise_amostras: getAnaliseAmostras(),
      analise_consultores: getAnaliseConsultores(),
      motivos_nao_venda: getAnaliseMotivos(),
    });
  } catch (e) {
    console.error('[analytics]', e.message);
    res.status(500).json({ error: 'Erro ao gerar analytics' });
  }
};

// ─── EXCEL EXPORT ─────────────────────────────────────────────────────────────
const exportExcel = async (req, res) => {
  try {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Sistema de Amostras';
    wb.created = new Date();

    const HEADER_FILL = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF0D2440' } };
    const HEADER_FONT = { bold:true, color:{ argb:'FFFFFFFF' }, size:10 };
    const BORDER = { style:'thin', color:{ argb:'FFD0D7E1' } };
    const BORDERS = { top:BORDER, left:BORDER, bottom:BORDER, right:BORDER };

    function styleSheet(ws, headers) {
      ws.getRow(1).eachCell(cell => {
        cell.fill = HEADER_FILL;
        cell.font = HEADER_FONT;
        cell.alignment = { vertical:'middle', horizontal:'center', wrapText:true };
        cell.border = BORDERS;
      });
      ws.getRow(1).height = 30;
      ws.columns = headers;
    }

    function addRows(ws, rows) {
      rows.forEach((row, i) => {
        const r = ws.addRow(row);
        r.eachCell(cell => {
          cell.border = BORDERS;
          cell.alignment = { vertical:'middle', wrapText:true };
          if (i % 2 === 1) cell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFF0F4F8' } };
        });
      });
    }

    // ── Aba 1: Estoque
    const ws1 = wb.addWorksheet('📦 Estoque');
    styleSheet(ws1, [
      { key:'codigo',     header:'Código',     width:14 },
      { key:'produto',    header:'Produto',     width:30 },
      { key:'marca',      header:'Marca',       width:18 },
      { key:'categoria',  header:'Categoria',   width:16 },
      { key:'status',     header:'Status',      width:14 },
      { key:'total',      header:'Total',       width:8  },
      { key:'disponivel', header:'Disponível',  width:12 },
      { key:'em_uso',     header:'Em Uso',      width:10 },
      { key:'com_cliente',header:'C/ Cliente',  width:12 },
      { key:'perdida',    header:'Perdida',     width:10 },
      { key:'apres',      header:'Apresentações',width:14 },
      { key:'vendas',     header:'Vendas',       width:10 },
      { key:'taxa',       header:'Taxa Conv.%',  width:12 },
    ]);
    const estoque = getEstoque();
    addRows(ws1, estoque.map(a => ({
      codigo: a.codigo_interno, produto: a.produto_nome, marca: a.marca||'',
      categoria: a.categoria||'', status: a.status,
      total: a.quantidade_total, disponivel: a.quantidade_disponivel,
      em_uso: a.quantidade_em_uso, com_cliente: a.quantidade_com_cliente, perdida: a.quantidade_perdida,
      apres: a.total_apresentacoes, vendas: a.total_vendas,
      taxa: a.total_apresentacoes > 0 ? `${((a.total_vendas/a.total_apresentacoes)*100).toFixed(1)}%` : '0%',
    })));

    // ── Aba 2: Retiradas em Aberto
    const ws2 = wb.addWorksheet('↗ Retiradas Ativas');
    styleSheet(ws2, [
      { key:'consultor',   header:'Consultor',      width:22 },
      { key:'produto',     header:'Produto',        width:28 },
      { key:'codigo',      header:'Código',         width:14 },
      { key:'quantidade',  header:'Qtd.',           width:8  },
      { key:'retirada',    header:'Data Retirada',  width:16 },
      { key:'previsao',    header:'Previsão Devol.', width:16 },
      { key:'atrasada',    header:'Atrasada?',       width:12 },
      { key:'apres',       header:'Apresentações',   width:14 },
    ]);
    addRows(ws2, getRetiradasAtivas().map(r => ({
      consultor: r.consultor_nome, produto: r.produto_nome, codigo: r.codigo_interno,
      quantidade: r.quantidade, retirada: r.data_retirada,
      previsao: r.previsao_devolucao||'—',
      atrasada: r.atrasada ? 'SIM ⚠' : 'Não',
      apres: r.total_apresentacoes,
    })));

    // ── Aba 3: Todas as Apresentações
    const ws3 = wb.addWorksheet('◎ Apresentações');
    styleSheet(ws3, [
      { key:'data',       header:'Data',            width:13 },
      { key:'consultor',  header:'Consultor',        width:22 },
      { key:'produto',    header:'Produto',          width:26 },
      { key:'cliente',    header:'Cliente',          width:22 },
      { key:'empresa',    header:'Empresa',          width:20 },
      { key:'forma',      header:'Forma',            width:13 },
      { key:'resultado',  header:'Resultado',        width:14 },
      { key:'desfecho',   header:'Desfecho',         width:14 },
      { key:'motivo',     header:'Motivo Não Venda', width:26 },
      { key:'chance',     header:'Chance%',          width:10 },
      { key:'proximo',    header:'Próximo Passo',    width:26 },
      { key:'feedback',   header:'Feedback',         width:30 },
    ]);
    addRows(ws3, getApresentacoes(req.query).map(p => ({
      data: p.data_apresentacao, consultor: p.consultor_nome, produto: p.produto_nome,
      cliente: p.cliente_nome, empresa: p.empresa||'', forma: p.forma_apresentacao,
      resultado: p.resultado,
      desfecho: p.desfecho_status === 'venda' ? 'VENDA ✅' : p.desfecho_status === 'sem_venda' ? 'SEM VENDA ❌' : '—',
      motivo: p.desfecho_motivo||'', chance: `${p.chance_fechamento}%`,
      proximo: p.proximo_passo||'', feedback: p.feedback||'',
    })));

    // ── Aba 4: Análise por Amostra
    const ws4 = wb.addWorksheet('📊 Análise Amostras');
    styleSheet(ws4, [
      { key:'codigo',      header:'Código',         width:14 },
      { key:'produto',     header:'Produto',         width:28 },
      { key:'categoria',   header:'Categoria',       width:16 },
      { key:'apres',       header:'Apresentações',   width:14 },
      { key:'vendas',      header:'Vendas',          width:10 },
      { key:'rejeicoes',   header:'Rejeições',       width:12 },
      { key:'negociacao',  header:'Em Negoc.',       width:12 },
      { key:'taxa',        header:'Taxa Conv.%',     width:12 },
      { key:'chance',      header:'Média Chance%',   width:14 },
    ]);
    addRows(ws4, getAnaliseAmostras().map(a => ({
      codigo: a.codigo_interno, produto: a.produto_nome, categoria: a.categoria||'',
      apres: a.total_apresentacoes, vendas: a.total_vendas, rejeicoes: a.total_rejeicoes,
      negociacao: a.em_negociacao, taxa: `${a.taxa_conversao}%`, chance: `${a.media_chance||0}%`,
    })));

    // ── Aba 5: Análise por Consultor
    const ws5 = wb.addWorksheet('👤 Consultores');
    styleSheet(ws5, [
      { key:'nome',       header:'Consultor',       width:22 },
      { key:'email',      header:'Email',           width:28 },
      { key:'retiradas',  header:'Retiradas',       width:12 },
      { key:'apres',      header:'Apresentações',   width:14 },
      { key:'vendas',     header:'Vendas',          width:10 },
      { key:'negociacao', header:'Em Negoc.',       width:12 },
      { key:'taxa',       header:'Taxa Conv.%',     width:12 },
      { key:'chance',     header:'Média Chance%',   width:14 },
    ]);
    addRows(ws5, getAnaliseConsultores().map(c => ({
      nome: c.nome, email: c.email,
      retiradas: c.total_retiradas, apres: c.total_apresentacoes, vendas: c.total_vendas,
      negociacao: c.em_negociacao, taxa: `${c.taxa_conversao}%`, chance: `${c.media_chance||0}%`,
    })));

    // ── Aba 6: Motivos de Não Venda
    const ws6 = wb.addWorksheet('❌ Motivos Não Venda');
    styleSheet(ws6, [
      { key:'motivo',   header:'Motivo',          width:36 },
      { key:'total',    header:'Ocorrências',      width:14 },
      { key:'produtos', header:'Produtos Afetados', width:40 },
    ]);
    addRows(ws6, getAnaliseMotivos().map(m => ({
      motivo: m.desfecho_motivo, total: m.total,
      produtos: [...new Set((m.produtos||'').split(' | '))].join(', '),
    })));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="amostras-relatorio-${new Date().toISOString().slice(0,10)}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (e) {
    console.error('[export-excel]', e.message);
    res.status(500).json({ error: 'Erro ao gerar Excel' });
  }
};

// ─── PDF EXPORT ───────────────────────────────────────────────────────────────
const exportPDF = (req, res) => {
  try {
    const doc = new PDFDocument({ size:'A4', margin:40, compress:true });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="amostras-relatorio-${new Date().toISOString().slice(0,10)}.pdf"`);
    doc.pipe(res);

    const W = doc.page.width - 80;
    const BLUE = '#0d2440';
    const ACCENT = '#2478c5';
    const MUTED = '#6a86a0';
    const GREEN = '#22c55e';
    const RED = '#f87171';
    const YELLOW = '#f59e0b';

    // Header
    doc.rect(0, 0, doc.page.width, 70).fill(BLUE);
    doc.fillColor('#fff').fontSize(18).font('Helvetica-Bold')
       .text('Controle de Amostras Comerciais', 40, 20);
    doc.fontSize(10).font('Helvetica').fillColor('#afc3d8')
       .text(`Relatório Gerencial — ${new Date().toLocaleDateString('pt-BR', { day:'2-digit', month:'long', year:'numeric' })}`, 40, 44);
    doc.moveDown(2);

    // ── Seção helper
    function section(title) {
      doc.addPage();
      doc.rect(0, 0, doc.page.width, 50).fill(BLUE);
      doc.fillColor('#fff').fontSize(14).font('Helvetica-Bold').text(title, 40, 17);
      doc.moveDown(1.5);
    }

    function tableHeader(headers, widths, y) {
      doc.rect(40, y, W, 20).fill(ACCENT);
      let x = 40;
      headers.forEach((h, i) => {
        doc.fillColor('#fff').fontSize(8).font('Helvetica-Bold').text(h, x+3, y+5, { width: widths[i]-6, ellipsis:true });
        x += widths[i];
      });
      return y + 20;
    }

    function tableRow(cells, widths, y, shade) {
      if (y > doc.page.height - 80) { doc.addPage(); y = 50; }
      if (shade) doc.rect(40, y, W, 18).fill('#f0f4f8');
      let x = 40;
      cells.forEach((c, i) => {
        doc.fillColor('#1a2a3a').fontSize(8).font('Helvetica').text(String(c??'—'), x+3, y+4, { width:widths[i]-6, ellipsis:true });
        x += widths[i];
      });
      doc.rect(40, y, W, 18).stroke('#e2e8f0');
      return y + 18;
    }

    // ── KPIs
    const estoque = getEstoque();
    const retiradas = getRetiradasAtivas();
    const apres = getApresentacoes();
    const vendas = apres.filter(p => p.resultado==='venda' || p.desfecho_status==='venda').length;
    const taxa = apres.length > 0 ? ((vendas/apres.length)*100).toFixed(1) : '0';

    doc.rect(40, doc.y, W, 1).fill(ACCENT);
    doc.moveDown(0.5);
    doc.fillColor(BLUE).fontSize(13).font('Helvetica-Bold').text('Resumo Executivo', 40);
    doc.moveDown(0.5);

    const kpis = [
      ['Total de Amostras', estoque.length],
      ['Apresentações', apres.length],
      ['Vendas Fechadas', vendas],
      ['Taxa de Conversão', `${taxa}%`],
      ['Retiradas Ativas', retiradas.length],
      ['Em Atraso', retiradas.filter(r=>r.atrasada).length],
    ];

    const kpiW = W / 3;
    let kpiX = 40, kpiY = doc.y;
    kpis.forEach(([label, value], i) => {
      doc.rect(kpiX + (i%3)*kpiW + 4, kpiY, kpiW - 8, 54).fill('#f0f7ff').stroke(ACCENT);
      doc.fillColor(ACCENT).fontSize(20).font('Helvetica-Bold')
         .text(String(value), kpiX + (i%3)*kpiW + 8, kpiY + 8, { width:kpiW-16, align:'center' });
      doc.fillColor(MUTED).fontSize(8).font('Helvetica')
         .text(label, kpiX + (i%3)*kpiW + 8, kpiY + 34, { width:kpiW-16, align:'center' });
      if (i === 2) { kpiY += 62; }
    });
    doc.y = kpiY + 62;

    // ── Página: Estoque
    section('📦 Estoque de Amostras');
    let y = 60;
    const estCols = [80, 130, 90, 70, 70, 55, 55, 55];
    y = tableHeader(['Código','Produto','Marca','Total','Disponível','Em Uso','C/Cliente','Perdidas'], estCols, y);
    estoque.forEach((a, i) => {
      y = tableRow([
        a.codigo_interno, a.produto_nome, a.marca||'—',
        a.quantidade_total, a.quantidade_disponivel, a.quantidade_em_uso,
        a.quantidade_com_cliente, a.quantidade_perdida,
      ], estCols, y, i%2===1);
    });

    // ── Página: Retiradas Ativas
    section('↗ Retiradas em Aberto');
    y = 60;
    const retCols = [90, 130, 70, 70, 70, 75];
    y = tableHeader(['Consultor','Produto','Retirada','Previsão','Qtd.','Status'], retCols, y);
    retiradas.forEach((r, i) => {
      y = tableRow([
        r.consultor_nome, r.produto_nome, r.data_retirada,
        r.previsao_devolucao||'—', r.quantidade,
        r.atrasada ? '⚠ ATRASADA' : r.total_apresentacoes > 0 ? 'C/ Apresentação' : 'Pendente'
      ], retCols, y, i%2===1);
    });

    // ── Página: Análise por Amostra
    section('📊 Performance por Amostra');
    y = 60;
    const amCols = [80, 130, 65, 65, 65, 65, 35];
    y = tableHeader(['Código','Produto','Apresentações','Vendas','Rejeições','Taxa%','Chance%'], amCols, y);
    getAnaliseAmostras().forEach((a, i) => {
      y = tableRow([
        a.codigo_interno, a.produto_nome, a.total_apresentacoes,
        a.total_vendas, a.total_rejeicoes, `${a.taxa_conversao}%`, `${a.media_chance||0}%`
      ], amCols, y, i%2===1);
    });

    // ── Página: Consultores
    section('👤 Performance por Consultor');
    y = 60;
    const consCols = [130, 65, 65, 65, 65, 65, 50];
    y = tableHeader(['Consultor','Retiradas','Apresentações','Vendas','Em Negoc.','Taxa Conv.%','Chance%'], consCols, y);
    getAnaliseConsultores().forEach((c, i) => {
      y = tableRow([
        c.nome, c.total_retiradas, c.total_apresentacoes,
        c.total_vendas, c.em_negociacao, `${c.taxa_conversao}%`, `${c.media_chance||0}%`
      ], consCols, y, i%2===1);
    });

    // ── Página: Motivos de Não Venda
    const motivos = getAnaliseMotivos();
    if (motivos.length > 0) {
      section('❌ Principais Motivos de Não Venda');
      y = 60;
      const motCols = [200, 60, 245];
      y = tableHeader(['Motivo','Ocorr.','Produtos Afetados'], motCols, y);
      motivos.forEach((m, i) => {
        y = tableRow([
          m.desfecho_motivo, m.total,
          [...new Set((m.produtos||'').split(' | '))].slice(0,3).join(', ')
        ], motCols, y, i%2===1);
      });
    }

    // ── Página: Apresentações Detalhadas
    section('◎ Histórico de Apresentações');
    y = 60;
    const apCols = [60, 90, 90, 90, 75, 100];
    y = tableHeader(['Data','Consultor','Produto','Cliente','Resultado','Desfecho/Motivo'], apCols, y);
    apres.slice(0, 100).forEach((p, i) => {
      const desfecho = p.desfecho_status === 'venda' ? 'Venda ✓'
        : p.desfecho_status === 'sem_venda' ? `Sem Venda: ${p.desfecho_motivo||''}`
        : '—';
      y = tableRow([
        p.data_apresentacao, p.consultor_nome, p.produto_nome,
        p.cliente_nome, p.resultado, desfecho
      ], apCols, y, i%2===1);
    });

    // Footer
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc.rect(0, doc.page.height-30, doc.page.width, 30).fill(BLUE);
      doc.fillColor('#afc3d8').fontSize(8).font('Helvetica')
         .text(`Sistema de Controle de Amostras — Gerado em ${new Date().toLocaleString('pt-BR')} — Pág. ${i+1}/${range.count}`,
               40, doc.page.height-20, { align:'center', width:W });
    }

    doc.end();
  } catch (e) {
    console.error('[export-pdf]', e.message, e.stack);
    if (!res.headersSent) res.status(500).json({ error: 'Erro ao gerar PDF' });
  }
};

module.exports = { getAnalytics, exportExcel, exportPDF };
