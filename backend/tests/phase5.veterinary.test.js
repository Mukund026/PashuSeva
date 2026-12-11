const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p5';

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

test('Phase 5: Veterinary records, vaccinations, diseases, pregnancy, analytics & herder write-block', async () => {
  const h = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Tukaram Shinde',
      phone: '9811122233',
      password: 'Password123',
      village: 'Phaltan',
      district: 'Satara',
      state: 'Maharashtra'
    })
  });
  const herderToken = h.data.token;

  const v = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Ramesh Rao',
      phone: '9811144455',
      password: 'Password123',
      village: 'Phaltan',
      district: 'Satara',
      state: 'Maharashtra',
      qualification: 'M.V.Sc',
      clinicName: 'Phaltan Vet Hospital',
      clinicAddress: 'Ring Road'
    })
  });
  const vetToken = v.data.token;

  const ewe = (
    await api('/api/animals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${herderToken}` },
      body: JSON.stringify({ species: 'sheep', name: 'Laxmi', breed: 'Deccani', gender: 'female', colour: 'White' })
    })
  ).data.animal;

  const ram = (
    await api('/api/animals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${herderToken}` },
      body: JSON.stringify({ species: 'sheep', name: 'Veer', breed: 'Deccani', gender: 'male', colour: 'Black' })
    })
  ).data.animal;

  // Herder cannot write medical records
  const herderVaccAttempt = await api('/api/veterinary/vaccinations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({ animalId: ewe._id, vaccineName: 'PPR', dosage: '1 ml' })
  });
  assert.equal(herderVaccAttempt.status, 403);

  // Vet logs vaccination with reminder
  const nextDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const vaccRes = await api('/api/veterinary/vaccinations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: ewe._id,
      vaccineName: 'PPR',
      dosage: '1 ml',
      batchNumber: 'B-2026',
      nextVaccinationDate: nextDue
    })
  });
  assert.equal(vaccRes.status, 201);

  // Vet logs disease (first occurrence) and recurring second occurrence
  const d1 = await api('/api/veterinary/diseases', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: ewe._id,
      diagnosis: 'Enterotoxemia',
      symptoms: 'Fever, Lethargy',
      prescribedMedication: 'Antibiotic Course',
      status: 'under_treatment',
      urgentAttentionRequired: true
    })
  });
  assert.equal(d1.status, 201);
  assert.equal(d1.data.disease.isRecurring, false);

  const d2 = await api('/api/veterinary/diseases', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: ewe._id,
      diagnosis: 'Enterotoxemia',
      status: 'sick'
    })
  });
  assert.equal(d2.status, 201);
  assert.equal(d2.data.disease.isRecurring, true);

  // Vet marks d1 recovered
  const recRes = await api(`/api/veterinary/diseases/${d1.data.disease._id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({ status: 'recovered' })
  });
  assert.equal(recRes.status, 200);
  assert.equal(recRes.data.disease.status, 'recovered');
  assert.equal(recRes.data.disease.urgentAttentionRequired, false);

  // Reject pregnancy on male animal
  const malePreg = await api('/api/veterinary/pregnancy', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({ animalId: ram._id, status: 'confirmed' })
  });
  assert.equal(malePreg.status, 400);

  // Confirm pregnancy on female with auto-estimated delivery date (+150 days)
  const femalePreg = await api('/api/veterinary/pregnancy', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: ewe._id,
      status: 'confirmed',
      estimatedConceptionDate: '2026-10-01',
      observations: 'Healthy fetus heartbeat'
    })
  });
  assert.equal(femalePreg.status, 201);
  assert.ok(femalePreg.data.pregnancy.estimatedDeliveryDate);

  // Herder can read notifications generated by vet vaccination & urgent disease
  const notifRes = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.data.notifications.length >= 2);

  // Detailed vet analytics
  const analyticsRes = await api('/api/veterinary/analytics?species=sheep&village=Phaltan', {
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(analyticsRes.status, 200);
  assert.equal(analyticsRes.data.analytics.diseaseFrequency[0].name, 'Enterotoxemia');
  assert.equal(analyticsRes.data.analytics.diseaseFrequency[0].count, 2);
});
