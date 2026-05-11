const router = require('express').Router();
const { getPerfil, atualizarPerfil, getRanking } = require('../controllers/perfilController');
const { authMiddleware } = require('../middleware/auth');
const { handleProfileUpload } = require('../middleware/upload');

router.get('/',        authMiddleware, getPerfil);
router.put('/',        authMiddleware, handleProfileUpload, atualizarPerfil);
router.get('/ranking', authMiddleware, getRanking);

module.exports = router;
