const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p3';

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

test('Phase 3: Animal registration, age calc, QR code, parent identification, and lineage validation', async () => {
  const h1 = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Suresh Dhangar',
      phone: '9822011122',
      password: 'Password123',
      village: 'Baramati',
      district: 'Pune',
      state: 'Maharashtra'
    })
  });
  const herderToken = h1.data.token;

  const h2 = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Other Herder',
      phone: '9822011199',
      password: 'Password123',
      village: 'Satara',
      district: 'Satara',
      state: 'Maharashtra'
    })
  });
  const otherHerderToken = h2.data.token;

  const vet = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Meera Kale',
      phone: '9822055566',
      password: 'Password123',
      village: 'Baramati',
      district: 'Pune',
      state: 'Maharashtra',
      qualification: 'B.V.Sc',
      clinicName: 'Baramati Vet Center',
      clinicAddress: 'Market Yard'
    })
  });
  const vetToken = vet.data.token;

  // Vet cannot register an animal
  const vetCreateAttempt = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({ species: 'sheep', breed: 'Deccani', gender: 'female', colour: 'White' })
  });
  assert.equal(vetCreateAttempt.status, 403);

  // Register mother sheep (female) and father sheep (male) and female goat
  const motherRes = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'sheep',
      name: 'Ganga',
      breed: 'Deccani',
      gender: 'female',
      estimatedBirthMonth: 3,
      estimatedBirthYear: 2023,
      colour: 'White',
      weightKg: 32
    })
  });
  assert.equal(motherRes.status, 201);
  const mother = motherRes.data.animal;
  assert.ok(mother.animalCode.startsWith('SHP-'));
  assert.equal(mother.ageInfo.isApproximate, true);
  assert.ok(mother.qrPayloadPath.startsWith('/animal/'));

  const fatherRes = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'sheep',
      name: 'Raja',
      breed: 'Deccani',
      gender: 'male',
      dateOfBirth: '2022-05-10',
      colour: 'Black'
    })
  });
  assert.equal(fatherRes.status, 201);
  const father = fatherRes.data.animal;

  const goatRes = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'goat',
      name: 'Kaveri',
      breed: 'Osmanabadi',
      gender: 'female',
      dateOfBirth: '2023-01-15',
      colour: 'Black',
      motherUnknown: true,
      fatherUnknown: true
    })
  });
  assert.equal(goatRes.status, 201);
  const goat = goatRes.data.animal;
  assert.ok(goat.animalCode.startsWith('GOT-'));

  // Parent search autocomplete returns only authorized female sheep
  const searchMother = await api('/api/animals/search-parent?role=mother&species=sheep&q=Ganga', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(searchMother.status, 200);
  assert.equal(searchMother.data.animals.length, 1);
  assert.equal(searchMother.data.animals[0].animalCode, mother.animalCode);

  // QR scan retrieves mother profile
  const scanMother = await api(`/api/animals/scan/${mother.qrToken}`, {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(scanMother.status, 200);
  assert.equal(scanMother.data.animal.animalCode, mother.animalCode);

  // Other herder cannot scan private animal
  const otherScan = await api(`/api/animals/scan/${mother.qrToken}`, {
    headers: { Authorization: `Bearer ${otherHerderToken}` }
  });
  assert.equal(otherScan.status, 403);

  // Validation: reject male as mother
  const invalidGenderMother = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'sheep',
      breed: 'Deccani',
      gender: 'female',
      colour: 'White',
      motherId: father._id
    })
  });
  assert.equal(invalidGenderMother.status, 400);

  // Validation: reject goat mother for sheep child
  const speciesMismatch = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'sheep',
      breed: 'Deccani',
      gender: 'female',
      colour: 'White',
      motherId: goat._id
    })
  });
  assert.equal(speciesMismatch.status, 400);

  // Register valid lamb with mother and father
  const lambRes = await api('/api/animals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      species: 'sheep',
      name: 'Chotu',
      breed: 'Deccani',
      gender: 'female',
      dateOfBirth: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      colour: 'White',
      motherId: mother._id,
      fatherId: father._id
    })
  });
  assert.equal(lambRes.status, 201);
  const lamb = lambRes.data.animal;

  // Validation: prevent self-parenting and circular family relationship (mother cannot have lamb as her mother!)
  const selfParent = await api(`/api/animals/${lamb._id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({ motherId: lamb._id })
  });
  assert.equal(selfParent.status, 400);

  const cycleAttempt = await api(`/api/animals/${mother._id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({ motherId: lamb._id })
  });
  assert.equal(cycleAttempt.status, 400);

  // Vet cannot PATCH herder registration
  const vetPatchAttempt = await api(`/api/animals/${lamb._id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({ name: 'Hacked' })
  });
  assert.equal(vetPatchAttempt.status, 403);

  // Herder valid update appends registrationHistory
  const validPatch = await api(`/api/animals/${lamb._id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({ identifyingMarks: 'Red ear tag', reason: 'Tag attached' })
  });
  assert.equal(validPatch.status, 200);
  assert.equal(validPatch.data.animal.registrationHistory.length, 1);

  // QR endpoint returns dataUrl without PII
  const qrRes = await api(`/api/animals/${lamb._id}/qr`, {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(qrRes.status, 200);
  assert.ok(qrRes.data.dataUrl.startsWith('data:image/png;base64,'));
  assert.equal(qrRes.data.qrPayloadPath, `/animal/${lamb.qrToken}`);
});
