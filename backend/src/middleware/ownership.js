
const Animal = require('../models/Animal');

// --------------------------------------------------
// Normalize animal identifiers
// Supports MongoDB ID, QR token, QR URL and animal code
// --------------------------------------------------

function normalizeAnimalLookup(value) {
  let lookup = String(value || '').trim();

  if (!lookup) return '';

  // Remove query strings and URL fragments.
  lookup = lookup.split(/[?#]/)[0];

  // Extract token from QR profile URLs.
  if (lookup.includes('/animal/')) {
    lookup = lookup.split('/animal/').pop();
  } else if (lookup.includes('/sheep/')) {
    lookup = lookup.split('/sheep/').pop();
  }

  // Support legacy QR prefix.
  lookup = lookup.replace(/^SHEEP:/i, '');

  // Remove trailing slash.
  return lookup.replace(/\/+$/, '').trim();
}


// --------------------------------------------------
// Find animal using ID, QR token or animal code
// --------------------------------------------------

async function loadAnimalOr404(idOrQr) {
  const lookup = normalizeAnimalLookup(idOrQr);

  if (!lookup) return null;

  let animal = null;

  // First try MongoDB ObjectId.
  if (/^[0-9a-fA-F]{24}$/.test(lookup)) {
    animal = await Animal.findById(lookup);
  }

  // Then try QR token or animal code.
  if (!animal) {
    animal = await Animal.findOne({
      $or: [
        { qrToken: lookup },
        { animalCode: lookup.toUpperCase() }
      ]
    });
  }

  return animal;
}


// --------------------------------------------------
// Resolve identifier from route parameters
// --------------------------------------------------

function getAnimalLookupFromRequest(req) {
  return (
    req.params.id ||
    req.params.animalId ||
    req.params.qrId ||
    ''
  );
}


// --------------------------------------------------
// Ensure logged-in herder owns the animal
// --------------------------------------------------

async function ensureHerderOwnsAnimal(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (req.user.role !== 'herder') {
      return res.status(403).json({
        success: false,
        message: 'Only the owning herder can modify animal registration data'
      });
    }

    const lookup = getAnimalLookupFromRequest(req);
    const animal = await loadAnimalOr404(lookup);

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const ownerId = animal.ownerId?._id || animal.ownerId;

    if (String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not own this animal'
      });
    }

    req.animal = animal;

    return next();
  } catch (err) {
    return next(err);
  }
}


// --------------------------------------------------
// Ensure logged-in user can view the animal
// --------------------------------------------------

async function ensureCanViewAnimal(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const lookup = getAnimalLookupFromRequest(req);
    const animal = await loadAnimalOr404(lookup);

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const userId = String(req.user.id);
    const ownerId = String(
      animal.ownerId?._id || animal.ownerId
    );

    // ----------------------------------------------
    // Admin: can view all animals
    // ----------------------------------------------

    if (req.user.role === 'admin') {
      req.animal = animal;
      return next();
    }

    // ----------------------------------------------
    // Herder: can view only owned animals
    // ----------------------------------------------

    if (req.user.role === 'herder') {
      if (ownerId !== userId) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to view this animal'
        });
      }

      req.animal = animal;
      return next();
    }

    // ----------------------------------------------
    // Veterinarian: explicit access required
    // ----------------------------------------------

    if (req.user.role === 'veterinarian') {
      const accessibleVeterinarians =
        animal.accessibleVeterinarians || [];

      const hasAccess = accessibleVeterinarians.some(
        (veterinarianId) =>
          String(
            veterinarianId?._id || veterinarianId
          ) === userId
      );

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Ask the owning herder to share this animal with you.'
        });
      }

      req.animal = animal;
      return next();
    }

    // ----------------------------------------------
    // Any other role: denied
    // ----------------------------------------------

    return res.status(403).json({
      success: false,
      message: 'You do not have permission to view this animal'
    });

  } catch (err) {
    return next(err);
  }
}


// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  normalizeAnimalLookup,
  loadAnimalOr404,
  ensureHerderOwnsAnimal,
  ensureCanViewAnimal
};
