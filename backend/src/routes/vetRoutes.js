const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { getSharedSheep, updateSheep } = require('../controllers/vetController');

router.use(requireAuth, requireRole(['veterinarian']));

router.get('/sheep', getSharedSheep);
router.put('/update-sheep/:id', updateSheep);

module.exports = router;

