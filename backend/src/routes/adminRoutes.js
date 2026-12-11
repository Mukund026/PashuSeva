const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const {
  getPendingVeterinarians,
  verifyVeterinarianProfile,
  createDirectoryEntry,
  updateDirectoryEntry
} = require('../controllers/adminController');

router.use(requireAuth, requireRole(['admin']));

router.get('/veterinarians/pending', getPendingVeterinarians);
router.patch('/veterinarians/:id/verify', verifyVeterinarianProfile);
router.post('/directory', createDirectoryEntry);
router.patch('/directory/:id', updateDirectoryEntry);

module.exports = router;
