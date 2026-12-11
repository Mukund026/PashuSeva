const Animal = require('../models/Animal');
const VeterinaryRecord = require('../models/VeterinaryRecord');
const Vaccination = require('../models/Vaccination');
const DiseaseRecord = require('../models/DiseaseRecord');
const PregnancyRecord = require('../models/PregnancyRecord');
const { computeAnimalsClinicalState } = require('../services/healthSummaryService');
const { buildSpokenSummaries } = require('../services/spokenReportService');

async function getHerderAnalytics(req, res, next) {
  try {
    const animals = await Animal.find({ ownerId: req.user.id, lifecycleStatus: 'active' }).sort({ createdAt: -1 });
    const { counts, alerts } = await computeAnimalsClinicalState(animals);

    return res.json({
      success: true,
      stats: {
        totalSheep: counts.totalSheep,
        totalGoats: counts.totalGoats,
        totalAnimals: counts.totalAnimals,
        healthyAnimals: counts.healthyAnimals,
        sickAnimals: counts.sickAnimals,
        immediateAttention: counts.urgentAttentionAnimals,
        pregnantAnimals: counts.pregnantAnimals,
        upcomingVaccination: counts.upcomingVaccinationAnimals,
        overdueVaccination: counts.overdueVaccinationAnimals,
        newlyRegistered: counts.newlyRegisteredAnimals,
        youngAnimals: counts.youngAnimals,
        underTreatment: counts.underTreatmentAnimals,
        followUpsPending: counts.followUpsPending
      },
      alertCounts: {
        green: alerts.green.length,
        yellow: alerts.yellow.length,
        orange: alerts.orange.length,
        red: alerts.red.length
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function getVetAnalytics(req, res, next) {
  try {
    const vetId = req.user.id;
    const [treatedIds, vaccIds, diseaseIds, pregIds] = await Promise.all([
      VeterinaryRecord.distinct('animalId', { veterinarianId: vetId }),
      Vaccination.distinct('animalId', { veterinarianId: vetId }),
      DiseaseRecord.distinct('animalId', { veterinarianId: vetId }),
      PregnancyRecord.distinct('animalId', { veterinarianId: vetId })
    ]);

    const seenIds = [...new Set([...treatedIds, ...vaccIds, ...diseaseIds, ...pregIds].map(String))];

    const animals = await Animal.find({
      $or: [{ accessibleVeterinarians: vetId }, { _id: { $in: seenIds } }],
      lifecycleStatus: 'active'
    }).sort({ createdAt: -1 });

    const { counts } = await computeAnimalsClinicalState(animals);

    return res.json({
      success: true,
      stats: {
        totalAnimalsUnderCare: counts.totalAnimals,
        healthyAnimals: counts.healthyAnimals,
        sickAnimals: counts.sickAnimals,
        underTreatment: counts.underTreatmentAnimals,
        urgentAttention: counts.urgentAttentionAnimals,
        pregnantAnimals: counts.pregnantAnimals,
        recurringDiseaseCases: counts.recurringDiseaseCases,
        vaccinationsDue: counts.upcomingVaccinationAnimals + counts.overdueVaccinationAnimals,
        followUpsPending: counts.followUpsPending
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function getHerdHealthReport(req, res, next) {
  try {
    const lang = ['en', 'hi', 'mr', 'kn'].includes(req.query.lang)
      ? req.query.lang
      : req.user.preferredLanguage || 'en';
    const animals = await Animal.find({ ownerId: req.user.id, lifecycleStatus: 'active' }).sort({ createdAt: -1 });
    const { counts, alerts } = await computeAnimalsClinicalState(animals);
    const summaries = buildSpokenSummaries(counts);

    return res.json({
      success: true,
      generatedAt: new Date().toISOString(),
      language: lang,
      spokenText: summaries[lang] || summaries.en,
      summaries,
      counts,
      alerts
    });
  } catch (err) {
    return next(err);
  }
}

async function getHerderAlerts(req, res, next) {
  try {
    const animals = await Animal.find({ ownerId: req.user.id, lifecycleStatus: 'active' }).sort({ createdAt: -1 });
    const { alerts, counts } = await computeAnimalsClinicalState(animals);
    return res.json({ success: true, alerts, counts });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getHerderAnalytics, getVetAnalytics, getHerdHealthReport, getHerderAlerts };
