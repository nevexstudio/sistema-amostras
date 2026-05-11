const router = require('express').Router();
const { getDashboard } = require('../controllers/dashboardController');
const { authMiddleware, adminOnly } = require('../middleware/auth');

router.get('/', authMiddleware, adminOnly, getDashboard);

module.exports = router;
