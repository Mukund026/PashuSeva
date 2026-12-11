
const mongoose = require('mongoose');

const Animal = require('../models/Animal');
const VeterinarianDirectory = require('../models/VeterinaryDirectory');
const VeterinarianProfile = require('../models/VeterinarianProfile');
const User = require('../models/User');

const { logAudit } = require('../services/auditService');

const {
  registerAnimal,
  listAnimals
} = require('./animalController');

// ============================================
// ADD SHEEP
// Reuse the existing animal registration logic
// ============================================
async function addSheep(req, res, next) {
  try {
    if (
      req.body.species !== undefined &&
      req.body.species !== 'sheep'
    ) {
      return res.status(400).json({
        success: false,
        message: 'This endpoint only supports sheep registration'
      });
    }

    req.body = {
      ...req.body,
      species: 'sheep'
    };

    return registerAnimal(req, res, next);
  } catch (err) {
    return next(err);
  }
}

// ============================================
// GRANT VETERINARIAN ACCESS
// ============================================
async function grantAccess(req, res, next) {
  try {
    const herderId = req.user.id;

    const {
      animalCode,
      veterinarianDirectoryId
    } = req.body;

    // 1. Validate request
    if (
      typeof animalCode !== 'string' ||
      !animalCode.trim() ||
      !mongoose.isValidObjectId(veterinarianDirectoryId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid animal code and veterinarian selection are required'
      });
    }

    // 2. Verify animal belongs to logged-in herder
    const animal = await Animal.findOne({
      animalCode: animalCode.trim().toUpperCase(),
      ownerId: herderId
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found or you do not own it'
      });
    }

    // 3. Verify directory listing
    const directoryEntry = await VeterinarianDirectory.findOne({
      _id: veterinarianDirectoryId,
      isVerified: true,
      isActive: true
    });

    if (!directoryEntry?.veterinarianProfileId) {
      return res.status(404).json({
        success: false,
        message: 'Verified veterinarian listing not found'
      });
    }

    // 4. Resolve veterinarian profile
    const profile = await VeterinarianProfile.findOne({
      _id: directoryEntry.veterinarianProfileId,
      verificationStatus: 'verified'
    });

    if (!profile?.userId) {
      return res.status(404).json({
        success: false,
        message: 'Verified veterinarian profile not found'
      });
    }

    // 5. Resolve actual veterinarian account
    const vet = await User.findOne({
      _id: profile.userId,
      role: 'veterinarian',
      isActive: true
    }).select('_id fullName');

    if (!vet) {
      return res.status(404).json({
        success: false,
        message: 'Active veterinarian account not found'
      });
    }

    // 6. Grant access without duplicates
    const updateResult = await Animal.updateOne(
      {
        _id: animal._id,
        ownerId: herderId
      },
      {
        $addToSet: {
          accessibleVeterinarians: vet._id
        }
      }
    );

    const matchedCount =
      updateResult.matchedCount ??
      updateResult.n ??
      0;

    if (matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found or you do not own it'
      });
    }

    // 7. Record permission change
    await logAudit({
      actorId: herderId,
      actorRole: req.user.role,
      action: 'ANIMAL_ACCESS_GRANTED',
      resourceType: 'Animal',
      resourceId: animal._id,
      changes: {
        veterinarianId: vet._id,
        veterinarianName: vet.fullName
      },
      req
    });

    return res.status(200).json({
      success: true,
      message: `Access granted to ${vet.fullName}`,
      animalCode: animal.animalCode
    });

  } catch (err) {
    return next(err);
  }
}

// ============================================
// GET MY SHEEP
// Reuse existing animal listing functionality
// ============================================
async function getMySheep(req, res, next) {
  const sheepRequest = Object.create(req);

  sheepRequest.query = {
    ...req.query,
    species: 'sheep'
  };

  return listAnimals(sheepRequest, res, next);
}

// ============================================
// EXPORT CONTROLLERS
// ============================================
module.exports = {
  addSheep,
  grantAccess,
  getMySheep
};
