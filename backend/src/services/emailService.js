// src/services/emailService.js
const nodemailer = require('nodemailer');

// ─── Verifica se as variáveis de ambiente estão configuradas ──────────────────
const emailEnabled = !!(
  process.env.EMAIL_HOST &&
  process.env.EMAIL_USER &&
  process.env.EMAIL_PASS
);

let transporter = null;

if (emailEnabled) {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false, // TLS (STARTTLS)
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS, // Senha de app do Gmail, não a senha normal
    },
    tls: {
      rejectUnauthorized: false, // Evita erros de certificado em alguns ambientes Docker
    },
  });

  // Verificação opcional na inicialização (não bloqueia o boot)
  transporter.verify((err) => {
    if (err) {
      console.error('[emailService] ⚠ Falha ao verificar conexão SMTP:', err.message);
    } else {
      console.log('[emailService] ✅ Conexão SMTP verificada com sucesso');
    }
  });
} else {
  console.warn(
    '[emailService] ⚠ Variáveis EMAIL_HOST / EMAIL_USER / EMAIL_PASS não configuradas. ' +
    'Alertas por e-mail desativados. Configure o backend/.env para ativar.'
  );
}

// ─── Formata data para exibição em pt-BR ─────────────────────────────────────
function formatarData(dataStr) {
  if (!dataStr) return '—';
  // Suporta tanto "YYYY-MM-DD" quanto "YYYY-MM-DD HH:MM:SS"
  const d = new Date(dataStr.includes('T') ? dataStr : dataStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return dataStr;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ─── Envia alerta de devolução ────────────────────────────────────────────────
/**
 * @param {Object} params
 * @param {string} params.consultor_nome
 * @param {string} params.consultor_email
 * @param {string} params.produto_nome
 * @param {string} params.codigo_interno
 * @param {number} params.quantidade
 * @param {string} params.previsao_devolucao
 * @returns {Promise<boolean>} true se enviado com sucesso
 */
async function enviarAlertaDevolucao({
  consultor_nome,
  consultor_email,
  produto_nome,
  codigo_interno,
  quantidade,
  previsao_devolucao,
}) {
  if (!emailEnabled || !transporter) {
    console.warn(`[emailService] ⚠ E-mail não enviado (SMTP não configurado) para: ${consultor_email}`);
    return false;
  }

  if (!consultor_email) {
    console.warn('[emailService] ⚠ E-mail não enviado: consultor sem e-mail cadastrado');
    return false;
  }

  const dataFormatada = formatarData(previsao_devolucao);
  const from = process.env.EMAIL_FROM || `"Controle de Amostras" <${process.env.EMAIL_USER}>`;

  // ─── Corpo em texto puro ───────────────────────────────────────────────────
  const textBody = `
Olá, ${consultor_nome}.

A amostra abaixo está próxima do prazo de devolução:

Produto: ${produto_nome}
Código: ${codigo_interno}
Quantidade retirada: ${quantidade}
Previsão de devolução: ${dataFormatada}

Por favor, registre a apresentação e realize a devolução no sistema.

Sistema de Controle de Amostras Comerciais.
  `.trim();

  // ─── Corpo HTML ────────────────────────────────────────────────────────────
  const htmlBody = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border-radius:10px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.10);">

        <!-- Header -->
        <tr>
          <td style="background:#1a1a2e;padding:24px 32px;">
            <p style="margin:0;color:#a78bfa;font-size:12px;letter-spacing:1px;text-transform:uppercase;">Sistema de Controle de Amostras Comerciais</p>
            <h1 style="margin:8px 0 0;color:#ffffff;font-size:20px;">⏰ Aviso de Devolução</h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="background:#ffffff;padding:28px 32px;">
            <p style="margin:0 0 8px;font-size:15px;color:#111;">Olá, <strong>${consultor_nome}</strong>.</p>
            <p style="margin:0 0 24px;font-size:14px;color:#555;">
              A amostra abaixo está próxima do prazo de devolução. Por favor, acesse o sistema e realize a devolução.
            </p>

            <!-- Tabela de dados -->
            <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:24px;">
              <tr style="background:#f9fafb;">
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;width:40%;border-bottom:1px solid #e5e7eb;">Produto</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:#111;border-bottom:1px solid #e5e7eb;">${produto_nome}</td>
              </tr>
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Código</td>
                <td style="padding:11px 16px;font-size:14px;font-family:monospace;color:#111;border-bottom:1px solid #e5e7eb;">${codigo_interno}</td>
              </tr>
              <tr style="background:#f9fafb;">
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Quantidade retirada</td>
                <td style="padding:11px 16px;font-size:14px;color:#111;border-bottom:1px solid #e5e7eb;">${quantidade} unidade(s)</td>
              </tr>
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;">Previsão de devolução</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:#dc2626;">${dataFormatada}</td>
              </tr>
            </table>

            <!-- Aviso -->
            <div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;padding:14px 16px;margin-bottom:24px;">
              <p style="margin:0;font-size:13px;color:#92400e;">
                ⚠ <strong>Atenção:</strong> Registre a apresentação ao cliente e realize a devolução no sistema para manter o histórico atualizado.
              </p>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:11px;color:#9ca3af;">
              Esta é uma mensagem automática do Sistema de Controle de Amostras Comerciais.<br>
              Não responda a este e-mail.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
  `.trim();

  try {
    const info = await transporter.sendMail({
      from,
      to: consultor_email,
      subject: 'Aviso de devolução de amostra',
      text: textBody,
      html: htmlBody,
    });
    console.log(`[emailService] ✅ Alerta enviado → ${consultor_email} | msgId: ${info.messageId}`);
    return true;
  } catch (err) {
    console.error(`[emailService] ❌ Falha ao enviar para ${consultor_email}:`, err.message);
    return false;
  }
}

module.exports = { enviarAlertaDevolucao, emailEnabled };