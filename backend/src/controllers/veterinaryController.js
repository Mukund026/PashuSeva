
const Animal = require('../models/Animal');
const VeterinaryRecord = require('../models/VeterinaryRecord');
const Vaccination = require('../models/Vaccination');
const DiseaseRecord = require('../models/DiseaseRecord');
const PregnancyRecord = require('../models/PregnancyRecord');
const WeightRecord = require('../models/WeightRecord');
const Notification = require('../models/Notification');

const { loadAnimalOr404 } = require('../middleware/ownership');
const { logAudit } = require('../services/auditService');

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value !== 0;
  }

  const normalized = String(value).trim().toLowerCase();

  if (['true', '1', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'no'].includes(normalized)) return false;

  return fallback;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseOptionalDate(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    const err = new Error(`Invalid ${fieldName}`);
    err.statusCode = 400;
    throw err;
  }

  return date;
}

// A veterinarian must have explicit, current access granted by the herder.
async function resolveAnimalForVet(animalId, vetId) {
  const animal = await loadAnimalOr404(animalId);

  if (!animal) {
    const err = new Error('Animal not found');
    err.statusCode = 404;
    throw err;
  }

  const hasAccess = (animal.accessibleVeterinarians || []).some(
    (id) => String(id) === String(vetId)
  );

  if (!hasAccess) {
    const err = new Error(
      'You do not have permission to access this animal. Ask the herder to grant access.'
    );
    err.statusCode = 403;
    throw err;
  }

  return animal;
}

// --------------------------------------------------
// Create veterinary record
// --------------------------------------------------

async function createVeterinaryRecord(req, res, next) {
  try {
    const {
      animalId,
      visitDate,
      recordType = 'checkup',
      examinationNotes = '',
      urgentAttentionRequired = false,
      followUpDate = null,
      weightKg
    } = req.body;

    if (!animalId) {
      return res.status(400).json({
        success: false,
        message: 'animalId is required'
      });
    }

    const animal = await resolveAnimalForVet(animalId, req.user.id);

    const parsedVisitDate = parseOptionalDate(visitDate, 'visitDate');
    const parsedFollowUpDate = parseOptionalDate(followUpDate, 'followUpDate');
    const urgent = parseBoolean(urgentAttentionRequired);

    const record = await VeterinaryRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      visitDate: parsedVisitDate || new Date(),
      recordType,
      examinationNotes: String(examinationNotes).trim(),
      urgentAttentionRequired: urgent,
      followUpDate: parsedFollowUpDate
    });

    const parsedWeight = Number(weightKg);

    if (
      weightKg !== undefined &&
      weightKg !== null &&
      weightKg !== '' &&
      Number.isFinite(parsedWeight) &&
      parsedWeight > 0
    ) {
      await WeightRecord.create({
        animalId: animal._id,
        weightKg: parsedWeight,
        recordedBy: req.user.id,
        recordedByRole: 'veterinarian',
        notes: 'Recorded during veterinary visit'
      });
    }

    if (urgent) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: 'urgent_health',
        title: `Urgent attention: ${animal.animalCode}`,
        message: `Dr. ${req.user.fullName} flagged ${animal.animalCode} for urgent veterinary attention.`,
        dueDate: parsedFollowUpDate
      });
    } else if (parsedFollowUpDate) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: 'followup',
        title: `Follow-up scheduled: ${animal.animalCode}`,
        message: `Follow-up visit scheduled for ${parsedFollowUpDate.toLocaleDateString()}.`,
        dueDate: parsedFollowUpDate
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'VETERINARY_RECORD_CREATED',
      resourceType: 'VeterinaryRecord',
      resourceId: record._id,
      changes: {
        animalId: animal._id,
        recordType,
        urgentAttentionRequired: urgent
      },
      req
    });

    return res.status(201).json({
      success: true,
      record
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Get complete veterinary history for an animal
// --------------------------------------------------

async function getVeterinaryRecordsForAnimal(req, res, next) {
  try {
    const animal = req.animal;

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found'
      });
    }

    const [
      veterinaryRecords,
      vaccinations,
      diseases,
      pregnancies,
      weightHistory
    ] = await Promise.all([
      VeterinaryRecord.find({ animalId: animal._id })
        .populate('veterinarianId', 'fullName')
        .sort({ visitDate: -1 }),

      Vaccination.find({ animalId: animal._id })
        .populate('veterinarianId', 'fullName')
        .sort({ vaccinationDate: -1 }),

      DiseaseRecord.find({ animalId: animal._id })
        .populate('veterinarianId', 'fullName')
        .sort({ createdAt: -1 }),

      PregnancyRecord.find({ animalId: animal._id })
        .populate('veterinarianId', 'fullName')
        .sort({ examinationDate: -1 }),

      WeightRecord.find({ animalId: animal._id })
        .sort({ recordedAt: -1 })
    ]);

    return res.json({
      success: true,
      animalId: animal._id,
      animalCode: animal.animalCode,
      veterinaryRecords,
      vaccinations,
      diseases,
      pregnancies,
      weightHistory
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Create vaccination
// --------------------------------------------------

async function createVaccination(req, res, next) {
  try {
    const {
      animalId,
      vaccineName,
      vaccinationDate,
      dosage,
      batchNumber = '',
      nextVaccinationDate = null,
      notes = ''
    } = req.body;

    if (
      !animalId ||
      !String(vaccineName || '').trim() ||
      !String(dosage || '').trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'animalId, vaccineName, and dosage are required'
      });
    }

    const animal = await resolveAnimalForVet(animalId, req.user.id);

    const parsedVaccinationDate = parseOptionalDate(
      vaccinationDate,
      'vaccinationDate'
    );

    const parsedNextDate = parseOptionalDate(
      nextVaccinationDate,
      'nextVaccinationDate'
    );

    if (
      parsedVaccinationDate &&
      parsedNextDate &&
      parsedNextDate < parsedVaccinationDate
    ) {
      return res.status(400).json({
        success: false,
        message: 'Next vaccination date cannot be before vaccination date'
      });
    }

    const vaccination = await Vaccination.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      vaccineName: String(vaccineName).trim(),
      vaccinationDate: parsedVaccinationDate || new Date(),
      dosage: String(dosage).trim(),
      batchNumber: String(batchNumber).trim(),
      nextVaccinationDate: parsedNextDate,
      notes: String(notes).trim()
    });

    await VeterinaryRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      visitDate: vaccination.vaccinationDate,
      recordType: 'vaccination',
      examinationNotes: `Administered ${vaccination.vaccineName} (${vaccination.dosage})`,
      followUpDate: vaccination.nextVaccinationDate
    });

    if (vaccination.nextVaccinationDate) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: 'vaccination_due',
        title: `Vaccination reminder: ${animal.animalCode}`,
        message: `Next ${vaccination.vaccineName} dose due on ${vaccination.nextVaccinationDate.toLocaleDateString()}.`,
        dueDate: vaccination.nextVaccinationDate
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'VACCINATION_RECORDED',
      resourceType: 'Vaccination',
      resourceId: vaccination._id,
      changes: {
        animalId: animal._id,
        vaccineName: vaccination.vaccineName
      },
      req
    });

    return res.status(201).json({
      success: true,
      vaccination
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Create disease record
// --------------------------------------------------

async function createDiseaseRecord(req, res, next) {
  try {
    const {
      animalId,
      symptoms = [],
      examinationResults = '',
      diagnosis,
      treatment = '',
      prescribedMedication = '',
      treatmentStartDate,
      treatmentEndDate = null,
      followUpDate = null,
      status = 'sick',
      isRecurring = false,
      urgentAttentionRequired = false,
      notes = ''
    } = req.body;

    if (!animalId || !String(diagnosis || '').trim()) {
      return res.status(400).json({
        success: false,
        message: 'animalId and diagnosis are required'
      });
    }

    const animal = await resolveAnimalForVet(animalId, req.user.id);

    const parsedSymptoms = Array.isArray(symptoms)
      ? symptoms.map((s) => String(s).trim()).filter(Boolean)
      : String(symptoms || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const parsedStartDate = parseOptionalDate(
      treatmentStartDate,
      'treatmentStartDate'
    );

    const parsedEndDate = parseOptionalDate(
      treatmentEndDate,
      'treatmentEndDate'
    );

    const parsedFollowUpDate = parseOptionalDate(
      followUpDate,
      'followUpDate'
    );

    const validStatus = ['sick', 'under_treatment', 'recovered'].includes(status)
      ? status
      : 'sick';

    if (
      parsedEndDate &&
      parsedStartDate &&
      parsedEndDate < parsedStartDate
    ) {
      return res.status(400).json({
        success: false,
        message: 'Treatment end date cannot be before treatment start date'
      });
    }

    const diagnosisText = String(diagnosis).trim();

    const priorSameDiagnosis = await DiseaseRecord.exists({
      animalId: animal._id,
      diagnosis: new RegExp(`^${escapeRegex(diagnosisText)}$`, 'i')
    });

    const urgent = parseBoolean(urgentAttentionRequired);

    const disease = await DiseaseRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      symptoms: parsedSymptoms,
      examinationResults: String(examinationResults).trim(),
      diagnosis: diagnosisText,
      treatment: String(treatment).trim(),
      prescribedMedication: String(prescribedMedication).trim(),
      treatmentStartDate: parsedStartDate || new Date(),
      treatmentEndDate: parsedEndDate,
      followUpDate: parsedFollowUpDate,
      status: validStatus,
      isRecurring: parseBoolean(isRecurring) || Boolean(priorSameDiagnosis),
      urgentAttentionRequired: urgent,
      recoveryDate: validStatus === 'recovered' ? new Date() : null,
      notes: String(notes).trim()
    });

    await VeterinaryRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      visitDate: disease.treatmentStartDate,
      recordType: disease.urgentAttentionRequired ? 'emergency' : 'disease',
      examinationNotes: `Diagnosis: ${disease.diagnosis}. Treatment: ${disease.treatment || '-'}`,
      urgentAttentionRequired: disease.urgentAttentionRequired,
      followUpDate: disease.followUpDate
    });

    if (disease.urgentAttentionRequired) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: 'urgent_health',
        title: `Urgent Attention Required: ${animal.animalCode}`,
        message: `${disease.diagnosis} requires immediate veterinary attention.`,
        dueDate: disease.followUpDate
      });
    } else if (disease.followUpDate) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: 'followup',
        title: `Follow-up Scheduled: ${animal.animalCode}`,
        message: `Follow-up for ${disease.diagnosis} on ${disease.followUpDate.toLocaleDateString()}.`,
        dueDate: disease.followUpDate
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'DISEASE_RECORDED',
      resourceType: 'DiseaseRecord',
      resourceId: disease._id,
      changes: {
        animalId: animal._id,
        diagnosis: disease.diagnosis,
        status: disease.status
      },
      req
    });

    return res.status(201).json({
      success: true,
      disease
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Update disease status
// --------------------------------------------------

async function updateDiseaseStatus(req, res, next) {
  try {
    const { diseaseId } = req.params;

    const {
      status,
      urgentAttentionRequired,
      isRecurring,
      treatmentEndDate,
      notes
    } = req.body;

    const disease = await DiseaseRecord.findById(diseaseId);

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease record not found'
      });
    }

    // The veterinarian must still have access to the animal.
    await resolveAnimalForVet(disease.animalId, req.user.id);

    // Only the veterinarian who created the disease record can update it.
    if (String(disease.veterinarianId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'You can only update disease records created by you'
      });
    }

    const previousStatus = disease.status;

    if (status && ['sick', 'under_treatment', 'recovered'].includes(status)) {
      disease.status = status;

      if (status === 'recovered') {
        disease.recoveryDate = new Date();
        disease.urgentAttentionRequired = false;

        if (!disease.treatmentEndDate) {
          disease.treatmentEndDate = new Date();
        }
      } else {
        disease.recoveryDate = null;
      }
    }

    if (
      urgentAttentionRequired !== undefined &&
      disease.status !== 'recovered'
    ) {
      disease.urgentAttentionRequired = parseBoolean(
        urgentAttentionRequired
      );
    }

    if (isRecurring !== undefined) {
      disease.isRecurring = parseBoolean(isRecurring);
    }

    const parsedEndDate = parseOptionalDate(
      treatmentEndDate,
      'treatmentEndDate'
    );

    if (parsedEndDate) {
      disease.treatmentEndDate = parsedEndDate;
    }

    if (notes !== undefined) {
      disease.notes = String(notes).trim();
    }

    await disease.save();

    // Create a recovery event only when the status actually changes.
    if (
      previousStatus !== 'recovered' &&
      disease.status === 'recovered'
    ) {
      await VeterinaryRecord.create({
        animalId: disease.animalId,
        veterinarianId: req.user.id,
        createdBy: req.user.id,
        visitDate: new Date(),
        recordType: 'recovery',
        examinationNotes: `Marked recovered from ${disease.diagnosis}`
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'DISEASE_STATUS_UPDATED',
      resourceType: 'DiseaseRecord',
      resourceId: disease._id,
      changes: {
        previousStatus,
        status: disease.status,
        urgentAttentionRequired: disease.urgentAttentionRequired
      },
      req
    });

    return res.json({
      success: true,
      disease
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Create pregnancy record
// --------------------------------------------------

async function createPregnancyRecord(req, res, next) {
  try {
    const {
      animalId,
      status = 'suspected',
      examinationDate,
      estimatedConceptionDate = null,
      estimatedDeliveryDate = null,
      observations = '',
      outcomeNotes = '',
      deliveryDate = null,
      offspringCount = null
    } = req.body;

    if (!animalId) {
      return res.status(400).json({
        success: false,
        message: 'animalId is required'
      });
    }

    const animal = await resolveAnimalForVet(animalId, req.user.id);

    if (animal.gender !== 'female') {
      return res.status(400).json({
        success: false,
        message: 'Pregnancy records can only be added for female animals'
      });
    }

    const validStatus = [
      'suspected',
      'confirmed',
      'delivered',
      'terminated'
    ].includes(status)
      ? status
      : 'suspected';

    const parsedExaminationDate = parseOptionalDate(
      examinationDate,
      'examinationDate'
    );

    const conception = parseOptionalDate(
      estimatedConceptionDate,
      'estimatedConceptionDate'
    );

    let deliveryEst = parseOptionalDate(
      estimatedDeliveryDate,
      'estimatedDeliveryDate'
    );

    const parsedDeliveryDate = parseOptionalDate(
      deliveryDate,
      'deliveryDate'
    );

    if (!deliveryEst && conception) {
      // Approximate sheep/goat gestation period: 150 days.
      deliveryEst = new Date(
        conception.getTime() + 150 * 24 * 60 * 60 * 1000
      );
    }

    const parsedOffspringCount =
      offspringCount !== null && offspringCount !== ''
        ? Number(offspringCount)
        : null;

    if (
      parsedOffspringCount !== null &&
      (!Number.isInteger(parsedOffspringCount) || parsedOffspringCount < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: 'offspringCount must be a non-negative whole number'
      });
    }

    const pregnancy = await PregnancyRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      status: validStatus,
      examinationDate: parsedExaminationDate || new Date(),
      estimatedConceptionDate: conception,
      estimatedDeliveryDate: deliveryEst,
      observations: String(observations).trim(),
      outcomeNotes: String(outcomeNotes).trim(),
      deliveryDate: parsedDeliveryDate,
      offspringCount: parsedOffspringCount
    });

    await VeterinaryRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      visitDate: pregnancy.examinationDate,
      recordType: 'pregnancy',
      examinationNotes: `Pregnancy status: ${pregnancy.status}${
        pregnancy.observations ? ` — ${pregnancy.observations}` : ''
      }`
    });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'PREGNANCY_RECORDED',
      resourceType: 'PregnancyRecord',
      resourceId: pregnancy._id,
      changes: {
        animalId: animal._id,
        status: pregnancy.status
      },
      req
    });

    return res.status(201).json({
      success: true,
      pregnancy
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Create follow-up
// --------------------------------------------------

async function createFollowUp(req, res, next) {
  try {
    const {
      animalId,
      visitDate,
      examinationNotes = '',
      followUpDate = null,
      urgentAttentionRequired = false,
      completePrior = true
    } = req.body;

    if (!animalId) {
      return res.status(400).json({
        success: false,
        message: 'animalId is required'
      });
    }

    const animal = await resolveAnimalForVet(animalId, req.user.id);

    const parsedVisitDate = parseOptionalDate(visitDate, 'visitDate');
    const parsedFollowUpDate = parseOptionalDate(
      followUpDate,
      'followUpDate'
    );

    const urgent = parseBoolean(urgentAttentionRequired);
    const shouldCompletePrior = parseBoolean(completePrior, true);

    if (shouldCompletePrior) {
      // Complete only this veterinarian's previous follow-ups.
      await VeterinaryRecord.updateMany(
        {
          animalId: animal._id,
          veterinarianId: req.user.id,
          followUpCompleted: false
        },
        {
          $set: { followUpCompleted: true }
        }
      );
    }

    const record = await VeterinaryRecord.create({
      animalId: animal._id,
      veterinarianId: req.user.id,
      createdBy: req.user.id,
      visitDate: parsedVisitDate || new Date(),
      recordType: 'followup',
      examinationNotes: String(examinationNotes).trim(),
      urgentAttentionRequired: urgent,
      followUpDate: parsedFollowUpDate,
      followUpCompleted: !parsedFollowUpDate
    });

    if (urgent || parsedFollowUpDate) {
      await Notification.create({
        recipientId: animal.ownerId,
        animalId: animal._id,
        type: urgent ? 'urgent_health' : 'followup',
        title: urgent
          ? `Urgent attention: ${animal.animalCode}`
          : `Follow-up scheduled: ${animal.animalCode}`,
        message: urgent
          ? `Dr. ${req.user.fullName} flagged ${animal.animalCode} for urgent attention.`
          : `Follow-up visit scheduled for ${parsedFollowUpDate.toLocaleDateString()}.`,
        dueDate: parsedFollowUpDate
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'FOLLOWUP_RECORDED',
      resourceType: 'VeterinaryRecord',
      resourceId: record._id,
      changes: {
        animalId: animal._id,
        followUpDate: parsedFollowUpDate,
        urgentAttentionRequired: urgent
      },
      req
    });

    return res.status(201).json({
      success: true,
      record
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Veterinarian analytics
// --------------------------------------------------

async function getDetailedVetAnalytics(req, res, next) {
  try {
    const vetId = req.user.id;
    const { species, village, disease, from, to } = req.query;

    // Only include active animals currently shared with this veterinarian.
    const animalFilter = {
      accessibleVeterinarians: vetId,
      lifecycleStatus: 'active'
    };

    if (species && ['sheep', 'goat'].includes(species)) {
      animalFilter.species = species;
    }

    let animals = await Animal.find(animalFilter)
      .populate('ownerId', 'fullName village district')
      .lean();

    if (village && String(village).trim()) {
      const villageSearch = String(village).trim().toLowerCase();

      animals = animals.filter((animal) =>
        (animal.ownerId?.village || '')
          .toLowerCase()
          .includes(villageSearch)
      );
    }

    const filteredAnimalIds = animals.map((animal) => animal._id);

    const diseaseQuery = {
      animalId: { $in: filteredAnimalIds },
      veterinarianId: vetId
    };

    if (disease && String(disease).trim()) {
      diseaseQuery.diagnosis = new RegExp(
        escapeRegex(String(disease).trim()),
        'i'
      );
    }

    const fromDate = parseOptionalDate(from, 'from');
    const toDate = parseOptionalDate(to, 'to');

    if (fromDate && toDate && fromDate > toDate) {
      return res.status(400).json({
        success: false,
        message: 'The from date cannot be after the to date'
      });
    }

    if (fromDate || toDate) {
      diseaseQuery.createdAt = {};

      if (fromDate) {
        diseaseQuery.createdAt.$gte = fromDate;
      }

      if (toDate) {
        diseaseQuery.createdAt.$lte = toDate;
      }
    }

    const [diseases, vaccinations, pregnancies] = await Promise.all([
      DiseaseRecord.find(diseaseQuery).lean(),

      Vaccination.find({
        animalId: { $in: filteredAnimalIds },
        veterinarianId: vetId
      }).lean(),

      PregnancyRecord.find({
        animalId: { $in: filteredAnimalIds },
        veterinarianId: vetId
      }).lean()
    ]);

    const frequencyMap = new Map();

    let recoveredCount = 0;
    let recurringCount = 0;

    for (const diseaseRecord of diseases) {
      frequencyMap.set(
        diseaseRecord.diagnosis,
        (frequencyMap.get(diseaseRecord.diagnosis) || 0) + 1
      );

      if (diseaseRecord.status === 'recovered') {
        recoveredCount += 1;
      }

      if (diseaseRecord.isRecurring) {
        recurringCount += 1;
      }
    }

    const diseaseFrequency = Array.from(frequencyMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const vaccinatedAnimalSet = new Set(
      vaccinations.map((vaccination) => String(vaccination.animalId))
    );

    const vaccinationCoveragePct =
      filteredAnimalIds.length > 0
        ? Math.round(
            (vaccinatedAnimalSet.size / filteredAnimalIds.length) * 100
          )
        : 0;

    const pregnancyStats = {
      suspected: pregnancies.filter((p) => p.status === 'suspected').length,
      confirmed: pregnancies.filter((p) => p.status === 'confirmed').length,
      delivered: pregnancies.filter((p) => p.status === 'delivered').length
    };

    const recoveryRatePct =
      diseases.length > 0
        ? Math.round((recoveredCount / diseases.length) * 100)
        : 100;

    return res.json({
      success: true,
      analytics: {
        totalAnimals: filteredAnimalIds.length,
        diseaseFrequency,
        recurringCount,
        vaccinationCoveragePct,
        vaccinatedAnimals: vaccinatedAnimalSet.size,
        pregnancyStats,
        recoveryStats: {
          totalCases: diseases.length,
          recovered: recoveredCount,
          recoveryRatePct
        }
      }
    });
  } catch (err) {
    return next(err);
  }
}

// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  createVeterinaryRecord,
  getVeterinaryRecordsForAnimal,
  createVaccination,
  createDiseaseRecord,
  updateDiseaseStatus,
  createPregnancyRecord,
  createFollowUp,
  getDetailedVetAnalytics
};
