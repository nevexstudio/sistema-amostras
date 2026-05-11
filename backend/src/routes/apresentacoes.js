const router = require('express').Router();
const ctrl = require('../controllers/apresentacoesController');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/',                       ctrl.listar);
router.post('/',                      ctrl.criar);
router.put('/:id/desfecho',           ctrl.registrarDesfecho);
router.get('/movimentacoes-ativas',   ctrl.minhasMovimentacoes);

module.exports = router;
