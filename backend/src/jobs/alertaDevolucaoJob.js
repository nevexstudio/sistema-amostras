// src/jobs/alertaDevolucaoJob.js
const cron = require('node-cron');
const db   = require('../database/db');
const { enviarAlertaDevolucao } = require('../services/emailService');

const DOZE_HORAS_MS = 12 * 60 * 60 * 1000;

// ─── Verifica se previsao_devolucao está dentro das próximas 12h ──────────────
function isProximoVencimento(previsaoStr) {
  if (!previsaoStr) return false;

  // Suporta "YYYY-MM-DD" e "YYYY-MM-DD HH:MM:SS"
  // Se for apenas data, trata como fim do dia (23:59:59) para dar prazo generoso
  const dtStr = (previsaoStr.includes('T') || previsaoStr.includes(' '))
    ? previsaoStr.replace(' ', 'T')
    : `${previsaoStr}T23:59:59`;

  const dtDevolucao = new Date(dtStr);
  if (isNaN(dtDevolucao.getTime())) {
    console.warn(`[alertaJob] ⚠ Data inválida: "${previsaoStr}"`);
    return false;
  }

  const agora = new Date();
  const msRestantes = dtDevolucao.getTime() - agora.getTime();

  // Dentro do intervalo: não vencido e faltam até 12h
  return msRestantes >= 0 && msRestantes <= DOZE_HORAS_MS;
}

// ─── Lógica principal ─────────────────────────────────────────────────────────
async function verificarAlertas() {
  console.log(`[alertaJob] 🔍 Verificando prazos em ${new Date().toLocaleString('pt-BR')}...`);

  try {
    // Busca movimentações em aberto, com previsao, ainda não alertadas
    const movimentacoes = db.prepare(`
      SELECT
        m.id, m.amostra_id, m.usuario_id, m.quantidade,
        m.data_retirada, m.previsao_devolucao,
        u.nome  AS consultor_nome,
        u.email AS consultor_email,
        a.produto_nome,
        a.codigo_interno
      FROM movimentacoes m
      JOIN usuarios u ON m.usuario_id  = u.id
      JOIN amostras a ON m.amostra_id  = a.id
      WHERE m.data_devolucao    IS NULL       -- não devolvida
        AND m.alerta_12h_enviado = 0          -- alerta ainda não enviado
        AND m.previsao_devolucao IS NOT NULL  -- tem previsão
    `).all();

    if (movimentacoes.length === 0) {
      console.log('[alertaJob] ✅ Nenhuma movimentação pendente para alertar.');
      return;
    }

    // Filtra apenas as que vencem nas próximas 12h (feito em JS para precisão de timezone)
    const paraAlertar = movimentacoes.filter(m => isProximoVencimento(m.previsao_devolucao));

    if (paraAlertar.length === 0) {
      console.log(`[alertaJob] ✅ ${movimentacoes.length} movimentação(ões) abertas, nenhuma vence em 12h.`);
      return;
    }

    console.log(`[alertaJob] 📬 ${paraAlertar.length} movimentação(ões) vencem em até 12h. Enviando alertas...`);

    for (const mov of paraAlertar) {
      let enviado = false;

      try {
        enviado = await enviarAlertaDevolucao({
          consultor_nome:     mov.consultor_nome,
          consultor_email:    mov.consultor_email,
          produto_nome:       mov.produto_nome,
          codigo_interno:     mov.codigo_interno,
          quantidade:         mov.quantidade,
          previsao_devolucao: mov.previsao_devolucao,
        });
      } catch (emailErr) {
        console.error(`[alertaJob] ❌ Erro ao enviar e-mail para movimentação #${mov.id}:`, emailErr.message);
      }

      // Marca como processada MESMO se o e-mail falhou
      // Isso evita spam infinito em caso de SMTP offline
      db.prepare(`
        UPDATE movimentacoes
        SET alerta_12h_enviado    = 1,
            alerta_12h_enviado_em = datetime('now','localtime')
        WHERE id = ?
      `).run(mov.id);

      console.log(
        `[alertaJob] ${enviado ? '✅' : '⚠ (sem e-mail)'} Mov. #${mov.id} ` +
        `| ${mov.produto_nome} | ${mov.consultor_nome} | Vence: ${mov.previsao_devolucao}`
      );
    }

    console.log(`[alertaJob] ✅ Ciclo concluído. ${paraAlertar.length} alerta(s) processado(s).`);

  } catch (err) {
    // Nunca deixar o job quebrar o servidor
    console.error('[alertaJob] ❌ Erro crítico no job de alertas:', err.message, err.stack);
  }
}

// ─── Inicia o job cron ────────────────────────────────────────────────────────
function iniciarJob() {
  // A cada 10 minutos
  cron.schedule('*/10 * * * *', verificarAlertas, {
    scheduled: true,
    timezone: 'America/Sao_Paulo',
  });

  console.log('[alertaJob] ✅ Job de alertas de devolução iniciado (a cada 10 minutos)');

  // Roda imediatamente ao iniciar o servidor (sem await — não bloqueia boot)
  verificarAlertas().catch(err =>
    console.error('[alertaJob] ❌ Erro na verificação inicial:', err.message)
  );
}

module.exports = { iniciarJob, verificarAlertas, isProximoVencimento };