const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p6';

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

test('Phase 6: Spoken herd health report generates live DB counts & 4-language alerts', async () => {
  const h = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Shankar Patil',
      phone: '9833011223',
      password: 'Password123',
      village: 'Sangli',
      district: 'Sangli',
      state: 'Maharashtra',
      preferredLanguage: 'mr'
    })
  });
  const herderToken = h.data.token;

  const v = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Kulkarni',
      phone: '9833099887',
      password: 'Password123',
      village: 'Sangli',
      district: 'Sangli',
      state: 'Maharashtra',
      qualification: 'B.V.Sc',
      clinicName: 'Sangli Vet Care',
      clinicAddress: 'Main Road'
    })
  });
  const vetToken = v.data.token;

  const createAnimal = (name) =>
    api('/api/animals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${herderToken}` },
      body: JSON.stringify({ species: 'sheep', name, breed: 'Deccani', gender: 'female', colour: 'White' })
    });

  const a1 = (await createAnimal('Healthy1')).data.animal;
  const a2 = (await createAnimal('Urgent1')).data.animal;
  const a3 = (await createAnimal('Overdue1')).data.animal;

  await api('/api/veterinary/diseases', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: a2._id,
      diagnosis: 'Acute Bloat',
      status: 'under_treatment',
      urgentAttentionRequired: true
    })
  });

  await api('/api/veterinary/vaccinations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      animalId: a3._id,
      vaccineName: 'ETV',
      dosage: '2 ml',
      nextVaccinationDate: '2025-01-01' // overdue
    })
  });

  const knReport = await api('/api/analytics/herd-health?lang=kn', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(knReport.status, 200);
  assert.equal(knReport.data.counts.totalAnimals, 3);
  assert.equal(knReport.data.counts.healthyAnimals, 2);
  assert.equal(knReport.data.counts.sickAnimals, 1);
  assert.equal(knReport.data.counts.urgentAttentionAnimals, 1);
  assert.equal(knReport.data.counts.overdueVaccinationAnimals, 1);

  assert.equal(knReport.data.alerts.red.length, 1);
  assert.equal(knReport.data.alerts.red[0]._id, a2._id);
  assert.equal(knReport.data.alerts.yellow.length, 1);
  assert.equal(knReport.data.alerts.yellow[0]._id, a3._id);
  assert.equal(knReport.data.alerts.green.length, 1);
  assert.equal(knReport.data.alerts.green[0]._id, a1._id);

  assert.ok(knReport.data.summaries.en.includes('Your herd has 3 animals'));
  assert.ok(knReport.data.summaries.kn.includes('ಒಟ್ಟು 3 ಪ್ರಾಣಿಗಳಿವೆ'));
  assert.ok(knReport.data.summaries.mr.includes('एकूण 3 जनावरे आहेत'));
  assert.ok(knReport.data.summaries.hi.includes('कुल 3 पशु हैं'));
});
