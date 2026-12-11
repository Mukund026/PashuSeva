const VeterinarianProfile = require('../models/VeterinarianProfile');
const VeterinaryDirectory = require('../models/VeterinaryDirectory');
const { SUPPORTED_LANGUAGES } = require('../models/User');
const { logAudit } = require('../services/auditService');

function escapeRx(val) {
  return String(val || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function buildDirectoryFilter(query) {
  const {
    village,
    taluka,
    district,
    state,
    pinCode,
    q,
    practiceType,
    facilityType,
    specialization,
    emergencyAvailable
  } = query;

  const filter = { isVerified: true, isActive: true };

  if (taluka && String(taluka).trim()) filter.taluka = new RegExp(escapeRx(taluka), 'i');
  if (district && String(district).trim()) filter.district = new RegExp(escapeRx(district), 'i');
  if (state && String(state).trim()) filter.state = new RegExp(escapeRx(state), 'i');
  if (pinCode && String(pinCode).trim()) filter.pinCode = String(pinCode).trim();
  if (practiceType && ['government', 'private'].includes(practiceType)) filter.practiceType = practiceType;
  if (facilityType && ['hospital', 'clinic', 'individual'].includes(facilityType)) filter.facilityType = facilityType;
  if (specialization && String(specialization).trim()) {
    filter.specialization = new RegExp(escapeRx(specialization), 'i');
  }
  if (emergencyAvailable === 'true' || emergencyAvailable === true) {
    filter.emergencyAvailable = true;
  }
  if (q && String(q).trim()) {
    const rx = new RegExp(escapeRx(q), 'i');
    filter.$or = [{ fullName: rx }, { clinicName: rx }, { specialization: rx }, { village: rx }, { district: rx }];
  }

  return filter;
}

async function searchVeterinarians(req, res, next) {
  try {
    const requestedVillage = String(req.query.village || '').trim();
    const requestedDistrict = String(req.query.district || '').trim();

    const baseFilter = buildDirectoryFilter(req.query);
    if (requestedVillage) {
      baseFilter.village = new RegExp(escapeRx(requestedVillage), 'i');
    }

    let entries = await VeterinaryDirectory.find(baseFilter).sort({ createdAt: -1 }).lean();
    let fallbackUsed = false;

    // If searched village has no verified vets, fall back to same district verified vets
    if (entries.length === 0 && requestedVillage) {
      fallbackUsed = true;
      const districtFilter = buildDirectoryFilter({ ...req.query, village: '' });
      if (!districtFilter.district && req.user?.district) {
        districtFilter.district = new RegExp(escapeRx(req.user.district), 'i');
      }
      entries = await VeterinaryDirectory.find(districtFilter).sort({ createdAt: -1 }).lean();
    }

    const userVillage = (requestedVillage || req.user?.village || '').toLowerCase();
    const userDistrict = (requestedDistrict || req.user?.district || '').toLowerCase();

    // Prioritize same village -> same district -> others
    entries.sort((a, b) => {
      const aV = (a.village || '').toLowerCase() === userVillage && userVillage ? 2 : 0;
      const bV = (b.village || '').toLowerCase() === userVillage && userVillage ? 2 : 0;
      const aD = (a.district || '').toLowerCase() === userDistrict && userDistrict ? 1 : 0;
      const bD = (b.district || '').toLowerCase() === userDistrict && userDistrict ? 1 : 0;
      return bV + bD - (aV + aD);
    });

    return res.json({
      success: true,
      fallbackUsed,
      veterinarians: entries
    });
  } catch (err) {
    return next(err);
  }
}

async function getNearbyVeterinarians(req, res, next) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const maxKm = Math.min(250, Math.max(1, Number(req.query.maxDistanceKm || 50)));

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng query parameters are required' });
    }

    const entries = await VeterinaryDirectory.find({ isVerified: true, isActive: true }).lean();
    const withDistance = entries
      .filter((e) => Array.isArray(e.location?.coordinates) && (e.location.coordinates[0] !== 0 || e.location.coordinates[1] !== 0))
      .map((e) => ({
        ...e,
        distanceKm: haversineKm(lat, lng, e.location.coordinates[1], e.location.coordinates[0])
      }))
      .filter((e) => e.distanceKm <= maxKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return res.json({ success: true, veterinarians: withDistance });
  } catch (err) {
    return next(err);
  }
}

async function getVeterinarianById(req, res, next) {
  try {
    const entry = await VeterinaryDirectory.findOne({ _id: req.params.id, isVerified: true, isActive: true }).lean();
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Verified veterinarian listing not found' });
    }
    return res.json({ success: true, veterinarian: entry });
  } catch (err) {
    return next(err);
  }
}

async function upsertMyVetProfile(req, res, next) {
  try {
    const existing = await VeterinarianProfile.findOne({ userId: req.user.id });
    const {
      qualification,
      registrationNumber,
      yearsExperience,
      specialization,
      clinicName,
      clinicAddress,
      village,
      taluka,
      district,
      state,
      pinCode,
      contactNumber,
      workingHours,
      consultationAvailable,
      practiceType,
      facilityType,
      languagesSpoken,
      whatsappOptIn,
      emergencyAvailable,
      latitude,
      longitude
    } = req.body;

    const updates = {};
    if (qualification !== undefined) updates.qualification = String(qualification).trim();
    if (registrationNumber !== undefined) updates.registrationNumber = String(registrationNumber).trim();
    if (yearsExperience !== undefined) updates.yearsExperience = Number(yearsExperience);
    if (specialization !== undefined) updates.specialization = String(specialization).trim();
    if (clinicName !== undefined) updates.clinicName = String(clinicName).trim();
    if (clinicAddress !== undefined) updates.clinicAddress = String(clinicAddress).trim();
    if (village !== undefined) updates.village = String(village).trim();
    if (taluka !== undefined) updates.taluka = String(taluka).trim();
    if (district !== undefined) updates.district = String(district).trim();
    if (state !== undefined) updates.state = String(state).trim();
    if (pinCode !== undefined) updates.pinCode = String(pinCode).trim();
    if (contactNumber !== undefined) updates.contactNumber = String(contactNumber).trim();
    if (workingHours !== undefined) updates.workingHours = String(workingHours).trim();
    if (consultationAvailable !== undefined) updates.consultationAvailable = Boolean(consultationAvailable);
    if (practiceType && ['government', 'private'].includes(practiceType)) updates.practiceType = practiceType;
    if (facilityType && ['hospital', 'clinic', 'individual'].includes(facilityType)) updates.facilityType = facilityType;
    if (Array.isArray(languagesSpoken)) {
      updates.languagesSpoken = languagesSpoken.filter((l) => SUPPORTED_LANGUAGES.includes(l));
    }
    if (whatsappOptIn !== undefined) updates.whatsappOptIn = Boolean(whatsappOptIn);
    if (emergencyAvailable !== undefined) updates.emergencyAvailable = Boolean(emergencyAvailable);
    if (latitude !== undefined && longitude !== undefined && !Number.isNaN(Number(latitude)) && !Number.isNaN(Number(longitude))) {
      updates.location = { type: 'Point', coordinates: [Number(longitude), Number(latitude)] };
    }

    // Never allow client to self-verify
    let profile;
    if (existing) {
      if (qualification !== undefined || registrationNumber !== undefined) {
        updates.verificationStatus = 'pending';
      }
      profile = await VeterinarianProfile.findByIdAndUpdate(existing._id, { $set: updates }, { new: true, runValidators: true });
    } else {
      profile = await VeterinarianProfile.create({
        userId: req.user.id,
        qualification: updates.qualification || 'B.V.Sc',
        clinicName: updates.clinicName || 'Veterinary Clinic',
        clinicAddress: updates.clinicAddress || req.user.village,
        village: updates.village || req.user.village,
        district: updates.district || req.user.district,
        state: updates.state || req.user.state,
        contactNumber: updates.contactNumber || req.user.phone,
        ...updates,
        verificationStatus: 'pending'
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'VET_PROFILE_UPSERTED',
      resourceType: 'VeterinarianProfile',
      resourceId: profile._id,
      changes: updates,
      req
    });

    return res.json({ success: true, profile });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  searchVeterinarians,
  getNearbyVeterinarians,
  getVeterinarianById,
  upsertMyVetProfile
};
