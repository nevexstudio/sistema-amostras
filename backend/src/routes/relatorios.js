const router = require('express').Router();
const { getAnalytics, exportExcel, exportPDF } = require('../controllers/relatoriosController');
const { authMiddleware, adminOnly } = require('../middleware/auth');

router.use(authMiddleware, adminOnly);

router.get('/analytics', getAnalytics);
router.get('/excel', exportExcel);
router.get('/pdf', exportPDF);

module.exports = router;
