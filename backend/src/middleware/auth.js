const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Token não fornecido' });

  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token inválido' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token expirado ou inválido' });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.perfil !== 'admin') {
    console.warn(`[security] 🚫 403 adminOnly | user=${req.user?.email} | ${req.method} ${req.path}`);
    return res.status(403).json({ error: 'Acesso restrito a administradores' });
  }
  next();
}

// Permite acesso ao próprio recurso (id no param) ou a admins
function selfOrAdmin(paramName = 'id') {
  return (req, res, next) => {
    if (req.user?.perfil === 'admin') return next();
    const resourceId = parseInt(req.params[paramName]);
    if (req.user?.id === resourceId) return next();
    console.warn(`[security] 🚫 403 selfOrAdmin | user=${req.user?.email} tentou acessar id=${resourceId} | ${req.method} ${req.path}`);
    return res.status(403).json({ error: 'Acesso negado' });
  };
}

module.exports = { authMiddleware, adminOnly, selfOrAdmin };
