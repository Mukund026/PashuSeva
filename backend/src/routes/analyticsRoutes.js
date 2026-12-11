const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const {
  getHerderAnalytics,
  getVetAnalytics,
  getHerdHealthReport,
  getHerderAlerts
} = require('../controllers/analyticsController');

router.get('/herder', requireAuth, requireRole(['herder']), getHerderAnalytics);
router.get('/herd-health', requireAuth, requireRole(['herder']), getHerdHealthReport);
router.get('/alerts', requireAuth, requireRole(['herder']), getHerderAlerts);
router.get('/vet', requireAuth, requireRole(['veterinarian']), getVetAnalytics);

module.exports = router;
