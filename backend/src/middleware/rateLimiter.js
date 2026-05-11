const rateLimit = require('express-rate-limit');

function makeAuthLimiter(routeLabel) {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    // Usa o comportamento padrão do express-rate-limit (req.ip com suporte IPv6)
    handler: (req, res, _next, options) => {
      console.warn(`[security] 🚫 Rate limit atingido | rota=${routeLabel} | ip=${req.ip} | ${new Date().toISOString()}`);
      res.status(options.statusCode).json({
        error: 'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.',
      });
    },
  });
}

const loginLimiter          = makeAuthLimiter('POST /auth/login');
const microsoftLimiter      = makeAuthLimiter('POST /auth/microsoft');
const primeiroAcessoLimiter = makeAuthLimiter('POST /auth/alterar-senha-primeiro-acesso');

module.exports = { loginLimiter, microsoftLimiter, primeiroAcessoLimiter };
