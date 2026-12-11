
const crypto = require('crypto');
const QRCode = require('qrcode');

const Animal = require('../models/Animal');
const Herd = require('../models/Herd');
const WeightRecord = require('../models/WeightRecord');
const VeterinaryRecord = require('../models/VeterinaryRecord');
const Vaccination = require('../models/Vaccination');
const DiseaseRecord = require('../models/DiseaseRecord');
const PregnancyRecord = require('../models/PregnancyRecord');

const {
  ANIMAL_SPECIES,
  ANIMAL_GENDERS,
  ACQUISITION_TYPES,
  LIFECYCLE_STATUSES
} = require('../models/Animal');

const {
  validateAndResolveParents
} = require('../services/lineageService');

const {
  computeAnimalsClinicalState
} = require('../services/healthSummaryService');

const {
  calculateAnimalAge
} = require('../utils/ageCalculator');

const {
  logAudit
} = require('../services/auditService');


function buildQrProfilePath(qrToken) {
  return `/animal/${qrToken}`;
}


async function generateUniqueAnimalCode(species) {
  const prefix = species === 'goat' ? 'GOT' : 'SHP';

  for (let i = 0; i < 8; i += 1) {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const candidate = `${prefix}-${suffix}`;

    if (!(await Animal.exists({ animalCode: candidate }))) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique animal code');
}


function extractQrLookupToken(raw) {
  let text = String(raw || '').trim();

  if (!text) return '';

  if (text.includes('/animal/')) {
    text = text.split('/animal/').pop().split(/[?#]/)[0];
  } else if (text.includes('/sheep/')) {
    text = text.split('/sheep/').pop().split(/[?#]/)[0];
  }

  return text.replace(/^SHEEP:/i, '').trim();
}


function normalizeBreed(value) {
  if (Array.isArray(value)) {
    if (value.length !== 1) return '';
    return String(value[0] || '').trim();
  }

  return String(value || '').trim();
}


function normalizeColours(value) {
  const values = Array.isArray(value)
    ? value
    : value
      ? [value]
      : [];

  return [
    ...new Set(
      values
        .map((item) => String(item).trim())
        .filter(Boolean)
    )
  ];
}


function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }

  if (typeof value === 'boolean') return value;

  if (typeof value === 'number') {
    return value === 1;
  }

  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();

    if (['true', '1', 'yes'].includes(normalized)) return true;
    if (['false', '0', 'no'].includes(normalized)) return false;
  }

  return defaultValue;
}


function parseOptionalDate(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return { value: null, error: null };
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return {
      value: null,
      error: `${fieldName} is invalid`
    };
  }

  return { value: parsed, error: null };
}


function validateEstimatedBirth(monthValue, yearValue) {
  const month =
    monthValue === undefined || monthValue === null || monthValue === ''
      ? null
      : Number(monthValue);

  const year =
    yearValue === undefined || yearValue === null || yearValue === ''
      ? null
      : Number(yearValue);

  if (
    month !== null &&
    (!Number.isInteger(month) || month < 1 || month > 12)
  ) {
    return {
      error: 'Estimated birth month must be between 1 and 12'
    };
  }

  if (
    year !== null &&
    (
      !Number.isInteger(year) ||
      year < 1990 ||
      year > new Date().getFullYear()
    )
  ) {
    return {
      error: 'Estimated birth year is out of valid range'
    };
  }

  return { month, year, error: null };
}


function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


function isVeterinarianAllowedToView(animal, user) {
  if (user.role === 'admin') return true;

  if (user.role === 'herder') {
    return String(animal.ownerId?._id || animal.ownerId) === String(user.id);
  }

  if (user.role === 'veterinarian') {
    return (animal.accessibleVeterinarians || []).some(
      (id) => String(id) === String(user.id)
    );
  }

  return false;
}


async function registerAnimal(req, res, next) {
  try {
    const {
      species,
      name = '',
      breed,
      gender,
      dateOfBirth,
      estimatedBirthMonth,
      estimatedBirthYear,
      motherId,
      fatherId,
      weightKg,
      colour,
      identifyingMarks = '',
      photoUrl = '',
      acquisitionType = 'born_in_herd',
      herdId,
      registrationDate,
      clientRecordId
    } = req.body;

    const motherUnknown = parseBoolean(req.body.motherUnknown);
    const fatherUnknown = parseBoolean(req.body.fatherUnknown);
    const allowCrossbreed = parseBoolean(req.body.allowCrossbreed);

    if (!ANIMAL_SPECIES.includes(species)) {
      return res.status(400).json({
        success: false,
        message: 'Species must be sheep or goat'
      });
    }

    if (!ANIMAL_GENDERS.includes(gender)) {
      return res.status(400).json({
        success: false,
        message: 'Gender must be male or female'
      });
    }

    const selectedBreed = normalizeBreed(breed);
    const selectedColours = normalizeColours(colour);

    if (!selectedBreed || selectedColours.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Breed and at least one colour are required'
      });
    }

    if (!ACQUISITION_TYPES.includes(acquisitionType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid acquisition type'
      });
    }

    const { value: parsedDob, error: dobError } =
      parseOptionalDate(dateOfBirth, 'Date of birth');

    if (dobError || (parsedDob && parsedDob > new Date())) {
      return res.status(400).json({
        success: false,
        message: dobError || 'Date of birth cannot be in the future'
      });
    }

    const estimated = validateEstimatedBirth(
      estimatedBirthMonth,
      estimatedBirthYear
    );

    if (estimated.error) {
      return res.status(400).json({
        success: false,
        message: estimated.error
      });
    }

    const { value: parsedRegistrationDate, error: registrationError } =
      parseOptionalDate(registrationDate, 'Registration date');

    if (registrationError) {
      return res.status(400).json({
        success: false,
        message: registrationError
      });
    }

    if (parsedRegistrationDate && parsedRegistrationDate > new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Registration date cannot be in the future'
      });
    }

    if (clientRecordId) {
      const existingSync = await Animal.findOne({
        ownerId: req.user.id,
        clientRecordId
      });

      if (existingSync) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          animal: {
            ...existingSync.toObject(),
            ageInfo: calculateAnimalAge(existingSync)
          }
        });
      }
    }

    let targetHerd = null;

    if (herdId) {
      targetHerd = await Herd.findOne({
        _id: herdId,
        herderId: req.user.id
      });
    } else {
      targetHerd = await Herd.findOne({
        herderId: req.user.id,
        isActive: true
      }).sort({ createdAt: 1 });
    }

    if (!targetHerd) {
      return res.status(400).json({
        success: false,
        message: 'Valid herd not found for herder'
      });
    }

    const numericWeight =
      weightKg === undefined || weightKg === '' || weightKg === null
        ? 2
        : Number(weightKg);

    if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Weight must be greater than 0 kg'
      });
    }

    const parents = await validateAndResolveParents({
      childSpecies: species,
      ownerId: req.user.id,
      childBirthDate: parsedDob,
      childEstimatedBirthMonth: estimated.month,
      childEstimatedBirthYear: estimated.year,
      motherRef: motherId,
      fatherRef: fatherId,
      motherUnknown,
      fatherUnknown,
      allowCrossbreed
    });

    const animalCode = await generateUniqueAnimalCode(species);
    const qrToken = crypto.randomUUID();
    const qrPayloadPath = buildQrProfilePath(qrToken);

    const qrCodeDataUrl = await QRCode.toDataURL(
      qrPayloadPath,
      { width: 300, margin: 2 }
    );

    const animal = await Animal.create({
      animalCode,
      qrToken,
      qrCodeDataUrl,
      herdId: targetHerd._id,
      ownerId: req.user.id,
      createdBy: req.user.id,

      species,
      name: String(name).trim(),
      breed: selectedBreed,
      gender,

      dateOfBirth: parsedDob,
      estimatedBirthMonth: estimated.month,
      estimatedBirthYear: estimated.year,

      motherId: parents.motherId,
      fatherId: parents.fatherId,

      motherUnknown: motherUnknown || !parents.motherId,
      fatherUnknown: fatherUnknown || !parents.fatherId,

      weightKg: numericWeight,
      colour: selectedColours,

      identifyingMarks: String(identifyingMarks).trim(),
      photoUrl: String(photoUrl).trim(),

      acquisitionType,
      registrationDate: parsedRegistrationDate || new Date(),

      clientRecordId: clientRecordId || undefined
    });

    await WeightRecord.create({
      animalId: animal._id,
      weightKg: numericWeight,
      recordedBy: req.user.id,
      recordedByRole: 'herder',
      notes: 'Initial registration weight'
    });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ANIMAL_REGISTERED',
      resourceType: 'Animal',
      resourceId: animal._id,
      changes: {
        animalCode,
        species,
        breed: selectedBreed,
        gender,
        colour: selectedColours
      },
      req
    });

    return res.status(201).json({
      success: true,
      animal: {
        ...animal.toObject(),
        ageInfo: calculateAnimalAge(animal),
        qrPayloadPath
      }
    });
  } catch (err) {
    return next(err);
  }
}


async function listAnimals(req, res, next) {
  try {
    const {
      species,
      search,
      status,
      page = 1,
      limit = 50
    } = req.query;

    const numericLimit = Math.min(
      100,
      Math.max(1, Number(limit) || 50)
    );

    const numericPage = Math.max(1, Number(page) || 1);

    const filter = {};

    if (req.user.role === 'herder') {
      filter.ownerId = req.user.id;
    } else if (req.user.role === 'veterinarian') {
      filter.accessibleVeterinarians = req.user.id;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view animals'
      });
    }

    if (species && ANIMAL_SPECIES.includes(species)) {
      filter.species = species;
    }

    if (status && LIFECYCLE_STATUSES.includes(status)) {
      filter.lifecycleStatus = status;
    }

    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');

      filter.$or = [
        { animalCode: rx },
        { name: rx },
        { breed: rx }
      ];
    }

    const [animals, total] = await Promise.all([
      Animal.find(filter)
        .populate('ownerId', 'fullName phone village district')
        .populate('herdId', 'herdCode name')
        .sort({ createdAt: -1 })
        .skip((numericPage - 1) * numericLimit)
        .limit(numericLimit),

      Animal.countDocuments(filter)
    ]);

    const { enrichedAnimals } =
      await computeAnimalsClinicalState(animals);

    return res.json({
      success: true,
      animals: enrichedAnimals,
      pagination: {
        page: numericPage,
        limit: numericLimit,
        total,
        totalPages: Math.ceil(total / numericLimit)
      }
    });
  } catch (err) {
    return next(err);
  }
}


async function getAnimalProfile(req, res, next) {
  try {
    if (!req.animal?._id) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const animalDoc = await Animal.findById(req.animal._id)
      .populate(
        'ownerId',
        'fullName phone village district state'
      )
      .populate(
        'herdId',
        'herdCode name village district'
      )
      .populate(
        'motherId',
        'animalCode name species breed gender photoUrl dateOfBirth estimatedBirthMonth estimatedBirthYear'
      )
      .populate(
        'fatherId',
        'animalCode name species breed gender photoUrl dateOfBirth estimatedBirthMonth estimatedBirthYear'
      );

    if (!animalDoc) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const { enrichedAnimals } =
      await computeAnimalsClinicalState([animalDoc]);

    const animal = enrichedAnimals[0];

    const [
      vaccinations,
      diseases,
      pregnancies,
      vetRecords,
      weightHistory
    ] = await Promise.all([
      Vaccination.find({ animalId: animalDoc._id })
        .populate('veterinarianId', 'fullName')
        .sort({ vaccinationDate: -1 }),

      DiseaseRecord.find({ animalId: animalDoc._id })
        .populate('veterinarianId', 'fullName')
        .sort({ createdAt: -1 }),

      PregnancyRecord.find({ animalId: animalDoc._id })
        .populate('veterinarianId', 'fullName')
        .sort({ examinationDate: -1 }),

      VeterinaryRecord.find({ animalId: animalDoc._id })
        .populate('veterinarianId', 'fullName')
        .sort({ visitDate: -1 }),

      WeightRecord.find({ animalId: animalDoc._id })
        .sort({ recordedAt: -1 })
    ]);

    return res.json({
      success: true,
      animal,
      permissions: {
        canEditRegistration:
          req.user.role === 'herder' &&
          String(animalDoc.ownerId?._id || animalDoc.ownerId) ===
            String(req.user.id),

        canAddVeterinaryRecords:
          req.user.role === 'veterinarian' &&
          isVeterinarianAllowedToView(animalDoc, req.user)
      },
      clinical: {
        vaccinations,
        diseases,
        pregnancies,
        veterinaryRecords: vetRecords,
        weightHistory
      }
    });
  } catch (err) {
    return next(err);
  }
}


async function updateAnimalRegistration(req, res, next) {
  try {
    const animal = req.animal;

    if (!animal || String(animal.ownerId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to update this animal'
      });
    }

    if (req.body.breed !== undefined) {
      const updatedBreed = normalizeBreed(req.body.breed);

      if (!updatedBreed) {
        return res.status(400).json({
          success: false,
          message: 'Please select exactly one breed'
        });
      }

      req.body.breed = updatedBreed;
    }

    if (req.body.colour !== undefined) {
      const updatedColours = normalizeColours(req.body.colour);

      if (updatedColours.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one colour'
        });
      }

      req.body.colour = updatedColours;
    }

    if (req.body.gender !== undefined && !ANIMAL_GENDERS.includes(req.body.gender)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid gender'
      });
    }

    if (
      req.body.acquisitionType !== undefined &&
      !ACQUISITION_TYPES.includes(req.body.acquisitionType)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid acquisition type'
      });
    }

    if (
      req.body.lifecycleStatus !== undefined &&
      !LIFECYCLE_STATUSES.includes(req.body.lifecycleStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lifecycle status'
      });
    }

    if (req.body.weightKg !== undefined) {
      const updatedWeight = Number(req.body.weightKg);

      if (!Number.isFinite(updatedWeight) || updatedWeight <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Weight must be greater than 0 kg'
        });
      }
    }

    const { value: updatedDob, error: dobError } =
      parseOptionalDate(req.body.dateOfBirth, 'Date of birth');

    if (dobError || (updatedDob && updatedDob > new Date())) {
      return res.status(400).json({
        success: false,
        message: dobError || 'Date of birth cannot be in the future'
      });
    }

    const estimated = validateEstimatedBirth(
      req.body.estimatedBirthMonth !== undefined
        ? req.body.estimatedBirthMonth
        : animal.estimatedBirthMonth,
      req.body.estimatedBirthYear !== undefined
        ? req.body.estimatedBirthYear
        : animal.estimatedBirthYear
    );

    if (estimated.error) {
      return res.status(400).json({
        success: false,
        message: estimated.error
      });
    }

    if (
      req.body.expectedVersion !== undefined &&
      Number(req.body.expectedVersion) !== animal.version
    ) {
      return res.status(409).json({
        success: false,
        message: 'Conflict detected: animal record was modified on server',
        serverVersion: animal.version,
        serverAnimal: animal
      });
    }

    const allowedFields = [
      'name',
      'breed',
      'gender',
      'dateOfBirth',
      'estimatedBirthMonth',
      'estimatedBirthYear',
      'weightKg',
      'colour',
      'identifyingMarks',
      'photoUrl',
      'acquisitionType',
      'lifecycleStatus'
    ];

    const changes = {};

    for (const key of allowedFields) {
      if (req.body[key] === undefined) continue;

      const newValue = key === 'weightKg'
        ? Number(req.body[key])
        : key === 'dateOfBirth'
          ? updatedDob
          : key === 'estimatedBirthMonth'
            ? estimated.month
            : key === 'estimatedBirthYear'
              ? estimated.year
              : req.body[key];

      changes[key] = {
        from: animal[key],
        to: newValue
      };

      animal[key] = newValue;
    }

    if (
      req.body.motherId !== undefined ||
      req.body.fatherId !== undefined ||
      req.body.motherUnknown !== undefined ||
      req.body.fatherUnknown !== undefined ||
      req.body.dateOfBirth !== undefined ||
      req.body.estimatedBirthMonth !== undefined ||
      req.body.estimatedBirthYear !== undefined
    ) {
      const effectiveMotherUnknown = parseBoolean(
        req.body.motherUnknown,
        req.body.motherId !== undefined
          ? !req.body.motherId
          : animal.motherUnknown
      );

      const effectiveFatherUnknown = parseBoolean(
        req.body.fatherUnknown,
        req.body.fatherId !== undefined
          ? !req.body.fatherId
          : animal.fatherUnknown
      );

      const parents = await validateAndResolveParents({
        childId: animal._id,
        childSpecies: animal.species,

        childBirthDate: animal.dateOfBirth,
        childEstimatedBirthMonth: animal.estimatedBirthMonth,
        childEstimatedBirthYear: animal.estimatedBirthYear,

        ownerId: req.user.id,

        motherRef:
          req.body.motherId !== undefined
            ? req.body.motherId
            : animal.motherId,

        fatherRef:
          req.body.fatherId !== undefined
            ? req.body.fatherId
            : animal.fatherId,

        motherUnknown: effectiveMotherUnknown,
        fatherUnknown: effectiveFatherUnknown,

        allowCrossbreed: parseBoolean(req.body.allowCrossbreed)
      });

      if (String(animal.motherId || '') !== String(parents.motherId || '')) {
        changes.motherId = {
          from: animal.motherId,
          to: parents.motherId
        };
      }

      if (String(animal.fatherId || '') !== String(parents.fatherId || '')) {
        changes.fatherId = {
          from: animal.fatherId,
          to: parents.fatherId
        };
      }

      animal.motherId = parents.motherId;
      animal.fatherId = parents.fatherId;
      animal.motherUnknown = effectiveMotherUnknown || !parents.motherId;
      animal.fatherUnknown = effectiveFatherUnknown || !parents.fatherId;
    }

    if (Object.keys(changes).length > 0) {
      animal.registrationHistory.push({
        changedBy: req.user.id,
        changedAt: new Date(),
        changes,
        reason: String(req.body.reason || 'Herder update').trim()
      });

      animal.version += 1;
    }

    await animal.save();

    if (req.body.weightKg !== undefined) {
      await WeightRecord.create({
        animalId: animal._id,
        weightKg: Number(req.body.weightKg),
        recordedBy: req.user.id,
        recordedByRole: 'herder',
        notes: 'Weight updated by herder'
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ANIMAL_REGISTRATION_UPDATED',
      resourceType: 'Animal',
      resourceId: animal._id,
      changes,
      req
    });

    return res.json({
      success: true,
      animal: {
        ...animal.toObject(),
        ageInfo: calculateAnimalAge(animal)
      }
    });
  } catch (err) {
    return next(err);
  }
}


async function getAnimalQr(req, res, next) {
  try {
    const animal = req.animal;

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const qrPayloadPath = buildQrProfilePath(animal.qrToken);

    const dataUrl = animal.qrCodeDataUrl ||
      await QRCode.toDataURL(qrPayloadPath, {
        width: 300,
        margin: 2
      });

    return res.json({
      success: true,
      animalCode: animal.animalCode,
      qrToken: animal.qrToken,
      qrPayloadPath,
      dataUrl
    });
  } catch (err) {
    return next(err);
  }
}


async function searchParentAnimals(req, res, next) {
  try {
    const {
      q = '',
      role,
      species,
      excludeId
    } = req.query;

    const filter = {
      ownerId: req.user.id,
      lifecycleStatus: 'active'
    };

    if (role === 'mother') filter.gender = 'female';
    if (role === 'father') filter.gender = 'male';

    if (species && ANIMAL_SPECIES.includes(species)) {
      filter.species = species;
    }

    if (excludeId && /^[0-9a-fA-F]{24}$/.test(excludeId)) {
      filter._id = { $ne: excludeId };
    }

    if (String(q).trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');

      filter.$or = [
        { animalCode: rx },
        { name: rx },
        { breed: rx }
      ];
    }

    const matches = await Animal.find(filter)
      .select(
        'animalCode qrToken name species breed gender dateOfBirth estimatedBirthMonth estimatedBirthYear photoUrl colour'
      )
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.json({
      success: true,
      animals: matches.map((animal) => ({
        ...animal,
        ageInfo: calculateAnimalAge(animal)
      }))
    });
  } catch (err) {
    return next(err);
  }
}


async function scanQrAnimal(req, res, next) {
  try {
    const lookup = extractQrLookupToken(req.params.qrId);

    if (!lookup) {
      return res.status(400).json({
        success: false,
        message: 'Invalid QR code'
      });
    }

    req.params.qrId = lookup;

    // The route middleware must already have authorized and loaded req.animal.
    return getAnimalProfile(req, res, next);
  } catch (err) {
    return next(err);
  }
}


async function getAnimalFamilyTree(req, res, next) {
  try {
    const animal = req.animal;

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const selectFields =
      'animalCode qrToken name species breed gender dateOfBirth estimatedBirthMonth estimatedBirthYear colour photoUrl motherId fatherId ownerId';

    const veterinarian = req.user.role === 'veterinarian';

    const visibleFilter = veterinarian
      ? { accessibleVeterinarians: req.user.id }
      : {};

    async function findVisibleAnimal(id) {
      if (!id) return null;

      return Animal.findOne({
        _id: id,
        ...visibleFilter
      })
        .select(selectFields)
        .lean();
    }

    const [
      mother,
      father,
      offspring
    ] = await Promise.all([
      findVisibleAnimal(animal.motherId),
      findVisibleAnimal(animal.fatherId),

      Animal.find({
        ownerId: animal.ownerId,
        ...visibleFilter,
        $or: [
          { motherId: animal._id },
          { fatherId: animal._id }
        ]
      })
        .select(selectFields)
        .sort({ dateOfBirth: -1, createdAt: -1 })
        .lean()
    ]);

    let siblings = [];
    const parentOr = [];

    if (animal.motherId) {
      parentOr.push({ motherId: animal.motherId });
    }

    if (animal.fatherId) {
      parentOr.push({ fatherId: animal.fatherId });
    }

    if (parentOr.length > 0) {
      siblings = await Animal.find({
        ownerId: animal.ownerId,
        ...visibleFilter,
        _id: { $ne: animal._id },
        $or: parentOr
      })
        .select(selectFields)
        .lean();
    }

    const [
      maternalGrandmother,
      maternalGrandfather,
      paternalGrandmother,
      paternalGrandfather
    ] = await Promise.all([
      findVisibleAnimal(mother?.motherId),
      findVisibleAnimal(mother?.fatherId),
      findVisibleAnimal(father?.motherId),
      findVisibleAnimal(father?.fatherId)
    ]);

    const formatNode = (node) => node
      ? {
          ...node,
          ageInfo: calculateAnimalAge(node)
        }
      : null;

    let closeKinshipWarning = false;

    if (mother && father) {
      const motherAncestors = [
        mother.motherId,
        mother.fatherId
      ].filter(Boolean).map(String);

      const fatherAncestors = [
        father.motherId,
        father.fatherId
      ].filter(Boolean).map(String);

      const sharesAncestor = motherAncestors.some(
        (id) => fatherAncestors.includes(id)
      );

      const directParentMatch =
        String(mother.fatherId || '') === String(father._id) ||
        String(father.motherId || '') === String(mother._id);

      closeKinshipWarning = sharesAncestor || directParentMatch;
    }

    return res.json({
      success: true,
      familyTree: {
        subject: formatNode(animal.toObject ? animal.toObject() : animal),
        mother: formatNode(mother),
        father: formatNode(father),

        grandparents: {
          maternalGrandmother: formatNode(maternalGrandmother),
          maternalGrandfather: formatNode(maternalGrandfather),
          paternalGrandmother: formatNode(paternalGrandmother),
          paternalGrandfather: formatNode(paternalGrandfather)
        },

        siblings: siblings.map(formatNode),
        offspring: offspring.map(formatNode),
        closeKinshipWarning
      }
    });
  } catch (err) {
    return next(err);
  }
}


module.exports = {
  registerAnimal,
  listAnimals,
  getAnimalProfile,
  updateAnimalRegistration,
  getAnimalQr,
  searchParentAnimals,
  scanQrAnimal,
  getAnimalFamilyTree,
  extractQrLookupToken
};
