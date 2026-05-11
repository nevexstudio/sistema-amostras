// src/services/notificacaoRetiradaService.js
//
// Envia e-mail automático para destinatários internos (time de estoque/logística)
// sempre que uma nova retirada de amostra for registrada.
//
// Configuração via .env:
//   ALERTA_RETIRADA_EMAILS=estoque@empresa.com,logistica@empresa.com,gerencia@empresa.com

const nodemailer = require('nodemailer');

// ─── Lê e valida destinatários do .env ───────────────────────────────────────
function getDestinatarios() {
  const raw = process.env.ALERTA_RETIRADA_EMAILS || '';
  return raw
    .split(',')
    .map(e => e.trim())
    .filter(e => e.length > 0 && e.includes('@'));
}

// ─── Verifica se o SMTP está configurado ─────────────────────────────────────
function isSmtpConfigurado() {
  return !!(
    process.env.EMAIL_HOST &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASS
  );
}

// ─── Cria transporter (reutiliza configuração idêntica ao emailService.js) ───
function criarTransporter() {
  return nodemailer.createTransport({
    host:   process.env.EMAIL_HOST,
    port:   parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: { rejectUnauthorized: false },
  });
}

// ─── Formata data para exibição em pt-BR ─────────────────────────────────────
function formatarData(dataStr) {
  if (!dataStr) return '—';
  const d = new Date(dataStr.includes('T') ? dataStr : dataStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return dataStr;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

// ─── Função principal ─────────────────────────────────────────────────────────
/**
 * Envia e-mail de notificação de nova retirada para o time interno.
 *
 * @param {Object} dados
 * @param {string} dados.consultor_nome
 * @param {string} dados.consultor_email
 * @param {string} dados.produto_nome
 * @param {string} dados.codigo_interno
 * @param {number} dados.quantidade
 * @param {string} dados.data_retirada
 * @param {string|null} dados.previsao_devolucao
 * @param {string|null} dados.observacao
 * @param {number} dados.movimentacao_id   — para log identificável
 * @returns {Promise<boolean>} true se pelo menos um e-mail foi aceito pelo SMTP
 */
async function enviarNotificacaoRetirada(dados) {
  const {
    consultor_nome,
    consultor_email,
    produto_nome,
    codigo_interno,
    quantidade,
    data_retirada,
    previsao_devolucao,
    observacao,
    movimentacao_id,
  } = dados;

  // ── Validações de pré-envio ────────────────────────────────────────────────
  if (!isSmtpConfigurado()) {
    console.warn(
      '[notificacaoRetirada] ⚠ SMTP não configurado. ' +
      'Configure EMAIL_HOST / EMAIL_USER / EMAIL_PASS no .env para ativar notificações de retirada.'
    );
    return false;
  }

  const destinatarios = getDestinatarios();
  if (destinatarios.length === 0) {
    console.warn(
      '[notificacaoRetirada] ⚠ Nenhum destinatário configurado. ' +
      'Defina ALERTA_RETIRADA_EMAILS no .env (ex: estoque@empresa.com,gerencia@empresa.com).'
    );
    return false;
  }

  // ── Monta conteúdo ─────────────────────────────────────────────────────────
  const dataFmt     = formatarData(data_retirada);
  const prevFmt     = formatarData(previsao_devolucao);
  const obsTexto    = observacao?.trim() || '(nenhuma)';
  const from        = process.env.EMAIL_FROM || `"Controle de Amostras" <${process.env.EMAIL_USER}>`;
  const movIdLabel  = movimentacao_id ? ` #${movimentacao_id}` : '';

  // Corpo texto puro
  const textBody = `
Uma nova retirada de amostra foi registrada no sistema.

Consultor: ${consultor_nome}
Email: ${consultor_email}

Produto: ${produto_nome}
Código: ${codigo_interno}
Quantidade: ${quantidade}

Data retirada: ${dataFmt}
Previsão devolução: ${prevFmt}

Observação:
${obsTexto}

Ação necessária:
Separar a amostra para entrega.

---
Movimentação${movIdLabel} — Sistema de Controle de Amostras Comerciais
  `.trim();

  // Corpo HTML
  const htmlBody = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
        style="max-width:600px;width:100%;border-radius:10px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.10);">

        <!-- Header -->
        <tr>
          <td style="background:#1a1a2e;padding:24px 32px;">
            <p style="margin:0;color:#a78bfa;font-size:12px;letter-spacing:1px;text-transform:uppercase;">
              Sistema de Controle de Amostras Comerciais
            </p>
            <h1 style="margin:8px 0 0;color:#ffffff;font-size:20px;">Nova Retirada de Amostra</h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="background:#ffffff;padding:28px 32px;">
            <p style="margin:0 0 20px;font-size:14px;color:#555;">
              Uma nova retirada foi registrada no sistema. Verifique os dados abaixo e separe a amostra para entrega.
            </p>

            <!-- Consultor -->
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#9ca3af;font-weight:700;">
              Consultor responsável
            </p>
            <table width="100%" cellpadding="0" cellspacing="0"
              style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:20px;">
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;width:40%;background:#f9fafb;border-bottom:1px solid #e5e7eb;">Nome</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:#111;border-bottom:1px solid #e5e7eb;">${consultor_nome}</td>
              </tr>
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;background:#f9fafb;">E-mail</td>
                <td style="padding:11px 16px;font-size:14px;color:#111;">
                  <a href="mailto:${consultor_email}" style="color:#2563eb;text-decoration:none;">${consultor_email}</a>
                </td>
              </tr>
            </table>

            <!-- Produto -->
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#9ca3af;font-weight:700;">
              Dados da amostra
            </p>
            <table width="100%" cellpadding="0" cellspacing="0"
              style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:20px;">
              <tr style="background:#f9fafb;">
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;width:40%;border-bottom:1px solid #e5e7eb;">Produto</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:#111;border-bottom:1px solid #e5e7eb;">${produto_nome}</td>
              </tr>
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Código</td>
                <td style="padding:11px 16px;font-size:14px;font-family:monospace;color:#111;border-bottom:1px solid #e5e7eb;">${codigo_interno}</td>
              </tr>
              <tr style="background:#f9fafb;">
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Quantidade</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:#111;border-bottom:1px solid #e5e7eb;">${quantidade} unidade(s)</td>
              </tr>
              <tr>
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Data da retirada</td>
                <td style="padding:11px 16px;font-size:14px;color:#111;border-bottom:1px solid #e5e7eb;">${dataFmt}</td>
              </tr>
              <tr style="background:#f9fafb;">
                <td style="padding:11px 16px;font-size:12px;color:#6b7280;">Previsão de devolução</td>
                <td style="padding:11px 16px;font-size:14px;font-weight:700;color:${previsao_devolucao ? '#111' : '#9ca3af'};">${prevFmt}</td>
              </tr>
            </table>

            <!-- Observação -->
            ${obsTexto !== '(nenhuma)' ? `
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#9ca3af;font-weight:700;">
              Observação
            </p>
            <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-size:13px;color:#374151;line-height:1.5;">
              ${obsTexto}
            </div>` : ''}

            <!-- CTA -->
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px 16px;">
              <p style="margin:0;font-size:13px;color:#1e40af;font-weight:700;">
                ✅ Ação necessária: separar a amostra para entrega ao consultor.
              </p>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:11px;color:#9ca3af;">
              Movimentação${movIdLabel} — Sistema de Controle de Amostras Comerciais.<br>
              Esta é uma mensagem automática. Não responda a este e-mail.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
  `.trim();

  // ── Envia ──────────────────────────────────────────────────────────────────
  const transporter = criarTransporter();

  try {
    const info = await transporter.sendMail({
      from,
      to: destinatarios.join(', '), // Nodemailer aceita múltiplos separados por vírgula
      subject: '📦 Nova retirada de amostra',
      text: textBody,
      html: htmlBody,
    });
    console.log(
      `[notificacaoRetirada] ✅ E-mail enviado para ${destinatarios.length} destinatário(s): ` +
      `${destinatarios.join(', ')} | msgId: ${info.messageId}`
    );
    return true;
  } catch (err) {
    console.error(
      `[notificacaoRetirada] ❌ Falha ao enviar e-mail para ${destinatarios.join(', ')}:`,
      err.message
    );
    return false;
  }
}

module.exports = { enviarNotificacaoRetirada, getDestinatarios };