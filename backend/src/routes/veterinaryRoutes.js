const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { ensureCanViewAnimal } = require('../middleware/ownership');
const {
  createVeterinaryRecord,
  getVeterinaryRecordsForAnimal,
  createVaccination,
  createDiseaseRecord,
  updateDiseaseStatus,
  createPregnancyRecord,
  createFollowUp,
  getDetailedVetAnalytics
} = require('../controllers/veterinaryController');

router.use(requireAuth);

router.get('/analytics', requireRole(['veterinarian']), getDetailedVetAnalytics);
router.get('/records/:animalId', ensureCanViewAnimal, getVeterinaryRecordsForAnimal);

// Strictly veterinarian-only clinical writes
router.post('/records', requireRole(['veterinarian']), createVeterinaryRecord);
router.post('/vaccinations', requireRole(['veterinarian']), createVaccination);
router.post('/diseases', requireRole(['veterinarian']), createDiseaseRecord);
router.patch('/diseases/:diseaseId/status', requireRole(['veterinarian']), updateDiseaseStatus);
router.post('/pregnancy', requireRole(['veterinarian']), createPregnancyRecord);
router.post('/followups', requireRole(['veterinarian']), createFollowUp);

module.exports = router;
