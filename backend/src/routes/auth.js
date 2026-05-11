const router = require('express').Router();
const {
  login, listarUsuarios, criarUsuario, atualizarSenha,
  microsoftLogin, editarUsuario, toggleAtivo, alterarSenhaPrimeiroAcesso,
} = require('../controllers/authController');
const { authMiddleware, adminOnly }                        = require('../middleware/auth');
const { loginLimiter, microsoftLimiter, primeiroAcessoLimiter } = require('../middleware/rateLimiter');

// Rotas públicas com rate limit
router.post('/login',     loginLimiter,     login);
router.post('/microsoft', microsoftLimiter, microsoftLogin);

// Primeiro acesso — autenticado + rate limit
router.post('/alterar-senha-primeiro-acesso', primeiroAcessoLimiter, authMiddleware, alterarSenhaPrimeiroAcesso);

// Gestão de usuários — admin only
router.get('/usuarios',             authMiddleware, adminOnly, listarUsuarios);
router.post('/usuarios',            authMiddleware, adminOnly, criarUsuario);
router.put('/usuarios/:id',         authMiddleware, adminOnly, editarUsuario);
router.patch('/usuarios/:id/ativo', authMiddleware, adminOnly, toggleAtivo);

// Senha própria
router.put('/senha', authMiddleware, atualizarSenha);

// Me
router.get('/me', authMiddleware, (req, res) => res.json(req.user));

module.exports = router;
