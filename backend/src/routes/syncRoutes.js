const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { processSyncBatch } = require('../controllers/syncController');

router.post('/batch', requireAuth, processSyncBatch);

module.exports = router;
