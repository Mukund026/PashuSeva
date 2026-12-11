const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { addSheep, grantAccess, getMySheep } = require('../controllers/herderController');

router.use(requireAuth, requireRole(['herder']));

router.post('/add-sheep', addSheep);
router.post('/grant-access', grantAccess);
router.get('/sheep', getMySheep);

module.exports = router;

