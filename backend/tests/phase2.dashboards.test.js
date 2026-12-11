const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Herd = require('../src/models/Herd');
const Animal = require('../src/models/Animal');
const DiseaseRecord = require('../src/models/DiseaseRecord');
const Vaccination = require('../src/models/Vaccination');
const PregnancyRecord = require('../src/models/PregnancyRecord');
const Notification = require('../src/models/Notification');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p2';

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await connectDB(TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

test('Phase 2: Herder and Vet analytics reflect real DB records and enforce RBAC', async () => {
  const herderReg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Basava Gowda',
      phone: '9880011223',
      password: 'Password123',
      village: 'Haveri',
      district: 'Haveri',
      state: 'Karnataka',
      preferredLanguage: 'kn'
    })
  });
  assert.equal(herderReg.status, 201);
  const herderToken = herderReg.data.token;
  const herderId = herderReg.data.user.id;
  const herdId = herderReg.data.herd._id;

  const vetReg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Anand Joshi',
      phone: '9880099887',
      password: 'Password123',
      village: 'Haveri',
      district: 'Haveri',
      state: 'Karnataka',
      qualification: 'M.V.Sc',
      clinicName: 'Haveri Vet Care',
      clinicAddress: 'Station Road'
    })
  });
  assert.equal(vetReg.status, 201);
  const vetToken = vetReg.data.token;
  const vetId = vetReg.data.user.id;

  // Seed 3 real animals in DB: 1 young healthy sheep, 1 urgent sick sheep shared with vet, 1 pregnant goat
  const now = new Date();
  const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 10);
  const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), 10);
  const fiveDaysLater = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const [a1, a2, a3] = await Animal.create([
    {
      animalCode: 'SHP-P2-001',
      herdId,
      ownerId: herderId,
      createdBy: herderId,
      species: 'sheep',
      breed: 'Deccani',
      gender: 'female',
      dateOfBirth: threeMonthsAgo,
      colour: 'White',
      accessibleVeterinarians: [vetId]
    },
    {
      animalCode: 'SHP-P2-002',
      herdId,
      ownerId: herderId,
      createdBy: herderId,
      species: 'sheep',
      breed: 'Bannur',
      gender: 'male',
      dateOfBirth: twoYearsAgo,
      colour: 'Brown',
      accessibleVeterinarians: [vetId]
    },
    {
      animalCode: 'GOT-P2-003',
      herdId,
      ownerId: herderId,
      createdBy: herderId,
      species: 'goat',
      breed: 'Osmanabadi',
      gender: 'female',
      dateOfBirth: twoYearsAgo,
      colour: 'Black'
    }
  ]);

  await DiseaseRecord.create({
    animalId: a2._id,
    veterinarianId: vetId,
    createdBy: vetId,
    diagnosis: 'Foot Rot',
    status: 'under_treatment',
    urgentAttentionRequired: true,
    isRecurring: true
  });

  await Vaccination.create({
    animalId: a1._id,
    veterinarianId: vetId,
    createdBy: vetId,
    vaccineName: 'PPR',
    dosage: '1 ml',
    nextVaccinationDate: fiveDaysLater
  });

  await PregnancyRecord.create({
    animalId: a3._id,
    veterinarianId: vetId,
    createdBy: vetId,
    status: 'confirmed',
    examinationDate: now
  });

  // Herder analytics
  const herderAnalytics = await api('/api/analytics/herder', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(herderAnalytics.status, 200);
  assert.equal(herderAnalytics.data.stats.totalAnimals, 3);
  assert.equal(herderAnalytics.data.stats.totalSheep, 2);
  assert.equal(herderAnalytics.data.stats.totalGoats, 1);
  assert.equal(herderAnalytics.data.stats.youngAnimals, 1);
  assert.equal(herderAnalytics.data.stats.sickAnimals, 1);
  assert.equal(herderAnalytics.data.stats.immediateAttention, 1);
  assert.equal(herderAnalytics.data.stats.pregnantAnimals, 1);
  assert.equal(herderAnalytics.data.stats.upcomingVaccination, 1);

  // Vet analytics sees shared + treated animals (a1, a2, and a3 via PregnancyRecord)
  const vetAnalytics = await api('/api/analytics/vet', {
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(vetAnalytics.status, 200);
  assert.equal(vetAnalytics.data.stats.totalAnimalsUnderCare, 3);
  assert.equal(vetAnalytics.data.stats.urgentAttention, 1);
  assert.equal(vetAnalytics.data.stats.recurringDiseaseCases, 1);

  // Cross-role access checks
  const herderCallingVetAnalytics = await api('/api/analytics/vet', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(herderCallingVetAnalytics.status, 403);

  const vetCallingHerderAnalytics = await api('/api/analytics/herder', {
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(vetCallingHerderAnalytics.status, 403);

  const unauthAnalytics = await api('/api/analytics/herder');
  assert.equal(unauthAnalytics.status, 401);

  // Notifications isolation
  const notif = await Notification.create({
    recipientId: herderId,
    animalId: a2._id,
    type: 'urgent_health',
    title: 'Urgent Vet Review',
    message: 'SHP-P2-002 needs immediate attention'
  });

  const vetReadOtherNotif = await api(`/api/notifications/${notif._id}/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(vetReadOtherNotif.status, 404);

  const herderReadOwnNotif = await api(`/api/notifications/${notif._id}/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(herderReadOwnNotif.status, 200);
  assert.equal(herderReadOwnNotif.data.notification.isRead, true);
});
