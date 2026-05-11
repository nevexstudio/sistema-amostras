const router = require('express').Router();
const ctrl = require('../controllers/amostrasController');
const { authMiddleware, adminOnly } = require('../middleware/auth');
const { handleUpload } = require('../middleware/upload');

router.use(authMiddleware);

// ⚠ Rotas específicas ANTES das rotas com parâmetro (:id)
// Caso contrário, /retirar e /devolver seriam capturadas por /:id
router.post('/retirar', ctrl.retirar);
router.post('/devolver', ctrl.devolver);

router.get('/',    ctrl.listar);
router.get('/:id/historico', ctrl.historico);
router.get('/:id', ctrl.buscarPorId);

router.post('/',    adminOnly, handleUpload, ctrl.criar);
router.put('/:id',  adminOnly, handleUpload, ctrl.atualizar);
router.delete('/:id', adminOnly, ctrl.remover);

module.exports = router;
