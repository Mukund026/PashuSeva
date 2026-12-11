const DiseaseRecord = require('../models/DiseaseRecord');
const Vaccination = require('../models/Vaccination');
const PregnancyRecord = require('../models/PregnancyRecord');
const VeterinaryRecord = require('../models/VeterinaryRecord');
const { calculateAnimalAge } = require('../utils/ageCalculator');

async function computeAnimalsClinicalState(animals, now = new Date()) {
  if (!animals || animals.length === 0) {
    return {
      enrichedAnimals: [],
      alerts: { green: [], yellow: [], orange: [], red: [] },
      counts: {
        totalSheep: 0,
        totalGoats: 0,
        totalAnimals: 0,
        healthyAnimals: 0,
        sickAnimals: 0,
        underTreatmentAnimals: 0,
        urgentAttentionAnimals: 0,
        pregnantAnimals: 0,
        upcomingVaccinationAnimals: 0,
        overdueVaccinationAnimals: 0,
        newlyRegisteredAnimals: 0,
        youngAnimals: 0,
        recurringDiseaseCases: 0,
        followUpsPending: 0
      }
    };
  }

  const animalIds = animals.map((a) => a._id);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [diseases, vaccinations, pregnancies, vetRecords] = await Promise.all([
    DiseaseRecord.find({ animalId: { $in: animalIds } }).sort({ createdAt: -1 }).lean(),
    Vaccination.find({ animalId: { $in: animalIds } }).sort({ vaccinationDate: -1 }).lean(),
    PregnancyRecord.find({ animalId: { $in: animalIds } }).sort({ examinationDate: -1 }).lean(),
    VeterinaryRecord.find({ animalId: { $in: animalIds } }).sort({ visitDate: -1 }).lean()
  ]);

  const diseaseByAnimal = new Map();
  for (const d of diseases) {
    const key = String(d.animalId);
    if (!diseaseByAnimal.has(key)) diseaseByAnimal.set(key, []);
    diseaseByAnimal.get(key).push(d);
  }

  const vaccineByAnimal = new Map();
  for (const v of vaccinations) {
    const key = String(v.animalId);
    if (!vaccineByAnimal.has(key)) vaccineByAnimal.set(key, []);
    vaccineByAnimal.get(key).push(v);
  }

  const pregByAnimal = new Map();
  for (const p of pregnancies) {
    const key = String(p.animalId);
    if (!pregByAnimal.has(key)) pregByAnimal.set(key, []);
    pregByAnimal.get(key).push(p);
  }

  const vetByAnimal = new Map();
  for (const vr of vetRecords) {
    const key = String(vr.animalId);
    if (!vetByAnimal.has(key)) vetByAnimal.set(key, []);
    vetByAnimal.get(key).push(vr);
  }

  const alerts = { green: [], yellow: [], orange: [], red: [] };
  const counts = {
    totalSheep: 0,
    totalGoats: 0,
    totalAnimals: animals.length,
    healthyAnimals: 0,
    sickAnimals: 0,
    underTreatmentAnimals: 0,
    urgentAttentionAnimals: 0,
    pregnantAnimals: 0,
    upcomingVaccinationAnimals: 0,
    overdueVaccinationAnimals: 0,
    newlyRegisteredAnimals: 0,
    youngAnimals: 0,
    recurringDiseaseCases: 0,
    followUpsPending: 0
  };

  const enrichedAnimals = animals.map((animalDoc) => {
    const animal = typeof animalDoc.toObject === 'function' ? animalDoc.toObject() : { ...animalDoc };
    const idKey = String(animal._id);
    const ageInfo = calculateAnimalAge(animal, now);

    if (animal.species === 'sheep') counts.totalSheep += 1;
    if (animal.species === 'goat') counts.totalGoats += 1;
    if (ageInfo?.isYoung) counts.youngAnimals += 1;

    const regDate = animal.registrationDate || animal.createdAt;
    if (regDate && new Date(regDate) >= thirtyDaysAgo) {
      counts.newlyRegisteredAnimals += 1;
    }

    const animalDiseases = diseaseByAnimal.get(idKey) || [];
    const animalVaccines = vaccineByAnimal.get(idKey) || [];
    const animalPregnancies = pregByAnimal.get(idKey) || [];
    const animalVetVisits = vetByAnimal.get(idKey) || [];

    const activeDisease = animalDiseases.find((d) => d.status === 'sick' || d.status === 'under_treatment');
    const hasRecurringDisease = animalDiseases.some((d) => d.isRecurring);
    const latestVetVisit = animalVetVisits[0];
    const activePregnancy = animalPregnancies[0] && ['suspected', 'confirmed'].includes(animalPregnancies[0].status)
      ? animalPregnancies[0]
      : null;

    const latestVaccine = animalVaccines[0] || null;
    const nextDue = latestVaccine?.nextVaccinationDate ? new Date(latestVaccine.nextVaccinationDate) : null;
    const vaccinationOverdue = Boolean(nextDue && nextDue < now);
    const vaccinationUpcoming = Boolean(nextDue && nextDue >= now && nextDue <= fourteenDaysAhead);

    const pendingDiseaseFollowUp = animalDiseases.some(
      (d) => d.followUpDate && new Date(d.followUpDate) >= now && d.status !== 'recovered'
    );
    const pendingVetFollowUp = animalVetVisits.some(
      (vr) => vr.followUpDate && !vr.followUpCompleted
    );
    const hasFollowUpPending = pendingDiseaseFollowUp || pendingVetFollowUp;

    const isUrgent = Boolean(
      activeDisease?.urgentAttentionRequired ||
      latestVetVisit?.urgentAttentionRequired
    );

    if (hasRecurringDisease) counts.recurringDiseaseCases += 1;
    if (activePregnancy) counts.pregnantAnimals += 1;
    if (vaccinationUpcoming) counts.upcomingVaccinationAnimals += 1;
    if (vaccinationOverdue) counts.overdueVaccinationAnimals += 1;
    if (hasFollowUpPending) counts.followUpsPending += 1;

    let clinicalStatus = 'healthy';
    let alertCategory = 'green';
    const reasons = [];

    if (animal.lifecycleStatus === 'sold' || animal.lifecycleStatus === 'deceased') {
      clinicalStatus = animal.lifecycleStatus;
      alertCategory = 'green';
    } else if (isUrgent) {
      clinicalStatus = 'urgent_attention';
      alertCategory = 'red';
      counts.urgentAttentionAnimals += 1;
      counts.sickAnimals += 1;
      reasons.push('urgent_attention_required');
    } else if (activeDisease?.status === 'under_treatment') {
      clinicalStatus = 'under_treatment';
      alertCategory = 'orange';
      counts.underTreatmentAnimals += 1;
      counts.sickAnimals += 1;
      reasons.push('under_treatment');
    } else if (activeDisease?.status === 'sick') {
      clinicalStatus = 'sick';
      alertCategory = 'orange';
      counts.sickAnimals += 1;
      reasons.push('sick');
    } else if (hasRecurringDisease) {
      clinicalStatus = activePregnancy ? 'pregnant' : 'recovered';
      alertCategory = 'orange';
      counts.healthyAnimals += 1;
      reasons.push('recurring_disease_history');
    } else if (vaccinationOverdue || vaccinationUpcoming || hasFollowUpPending || activePregnancy) {
      clinicalStatus = activePregnancy ? 'pregnant' : vaccinationOverdue || vaccinationUpcoming ? 'vaccination_due' : 'healthy';
      alertCategory = 'yellow';
      counts.healthyAnimals += 1;
      if (vaccinationOverdue) reasons.push('vaccination_overdue');
      if (vaccinationUpcoming) reasons.push('vaccination_upcoming');
      if (hasFollowUpPending) reasons.push('followup_pending');
      if (activePregnancy) reasons.push('pregnant');
    } else {
      const recoveredRecently = animalDiseases[0]?.status === 'recovered';
      clinicalStatus = recoveredRecently ? 'recovered' : 'healthy';
      alertCategory = 'green';
      counts.healthyAnimals += 1;
      reasons.push('healthy');
    }

    const summaryItem = {
      _id: animal._id,
      animalCode: animal.animalCode,
      name: animal.name,
      species: animal.species,
      breed: animal.breed,
      gender: animal.gender,
      ageInfo,
      clinicalStatus,
      alertCategory,
      reasons,
      nextVaccinationDate: nextDue
    };

    if (animal.lifecycleStatus === 'active') {
      alerts[alertCategory].push(summaryItem);
    }

    return {
      ...animal,
      ageInfo,
      clinicalStatus,
      alertCategory,
      reasons,
      isPregnant: Boolean(activePregnancy),
      pregnancyStatus: activePregnancy?.status || null,
      nextVaccinationDate: nextDue,
      vaccinationOverdue,
      vaccinationUpcoming,
      hasFollowUpPending,
      hasRecurringDisease,
      urgentAttentionRequired: isUrgent
    };
  });

  return { enrichedAnimals, alerts, counts };
}

module.exports = { computeAnimalsClinicalState };
