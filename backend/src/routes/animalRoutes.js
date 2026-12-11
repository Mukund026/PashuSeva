
const router = require('express').Router();

const {
  requireAuth,
  requireRole
} = require('../middleware/authMiddleware');

const {
  ensureHerderOwnsAnimal,
  ensureCanViewAnimal
} = require('../middleware/ownership');

const {
  registerAnimal,
  listAnimals,
  getAnimalProfile,
  updateAnimalRegistration,
  getAnimalQr,
  searchParentAnimals,
  scanQrAnimal,
  getAnimalFamilyTree,
  extractQrLookupToken
} = require('../controllers/animalController');

router.use(requireAuth);

// Search parent animals.
// Keep this before /:id routes.
router.get(
  '/search-parent',
  requireRole(['herder']),
  searchParentAnimals
);

// Scan QR code.
// Normalize the QR token before checking permissions.
router.get(
  '/scan/:qrId',
  (req, res, next) => {
    req.params.qrId = extractQrLookupToken(req.params.qrId);
    next();
  },
  ensureCanViewAnimal,
  scanQrAnimal
);

// Register an animal.
router.post(
  '/',
  requireRole(['herder']),
  registerAnimal
);

// List animals according to the user's role and permissions.
router.get(
  '/',
  requireRole(['herder', 'veterinarian', 'admin']),
  listAnimals
);

// View animal profile.
router.get(
  '/:id',
  ensureCanViewAnimal,
  getAnimalProfile
);

// Update animal registration.
// Only the owning herder can update it.
router.patch(
  '/:id',
  ensureHerderOwnsAnimal,
  updateAnimalRegistration
);

// Get animal QR code.
router.get(
  '/:id/qr',
  ensureCanViewAnimal,
  getAnimalQr
);

// Get animal family tree.
router.get(
  '/:id/family-tree',
  ensureCanViewAnimal,
  getAnimalFamilyTree
);

module.exports = router;
