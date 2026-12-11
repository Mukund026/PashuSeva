const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const {
  searchVeterinarians,
  getNearbyVeterinarians,
  getVeterinarianById,
  upsertMyVetProfile
} = require('../controllers/vetDirectoryController');

router.get('/', requireAuth, searchVeterinarians);
router.get('/search', requireAuth, searchVeterinarians);
router.get('/nearby', requireAuth, getNearbyVeterinarians);

router.post('/profile', requireAuth, requireRole(['veterinarian']), upsertMyVetProfile);
router.patch('/profile', requireAuth, requireRole(['veterinarian']), upsertMyVetProfile);

router.get('/:id', requireAuth, getVeterinarianById);

module.exports = router;
