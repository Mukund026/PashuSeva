const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p4';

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

test('Phase 4: Family tree returns mother, father, siblings, offspring, grandparents & close-kinship check', async () => {
  const h = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Mahesh Kuruba',
      phone: '9900112233',
      password: 'Password123',
      village: 'Belagavi',
      district: 'Belagavi',
      state: 'Karnataka'
    })
  });
  const token = h.data.token;

  const v = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Priya Patil',
      phone: '9900112244',
      password: 'Password123',
      village: 'Belagavi',
      district: 'Belagavi',
      state: 'Karnataka',
      qualification: 'B.V.Sc',
      clinicName: 'Belagavi Vet Clinic',
      clinicAddress: 'Tilakwadi'
    })
  });
  const vetToken = v.data.token;

  const createAnimal = (body) =>
    api('/api/animals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body)
    });

  const gm = (await createAnimal({ species: 'sheep', name: 'Grandma', breed: 'Deccani', gender: 'female', colour: 'White' })).data.animal;
  const gf = (await createAnimal({ species: 'sheep', name: 'Grandpa', breed: 'Deccani', gender: 'male', colour: 'Black' })).data.animal;

  // Mother & Father share Grandma -> close kinship breeding test
  const mother = (await createAnimal({ species: 'sheep', name: 'Mother', breed: 'Deccani', gender: 'female', colour: 'White', motherId: gm._id, fatherId: gf._id })).data.animal;
  const father = (await createAnimal({ species: 'sheep', name: 'Father', breed: 'Deccani', gender: 'male', colour: 'Brown', motherId: gm._id })).data.animal;

  const child1 = (await createAnimal({ species: 'sheep', name: 'Child1', breed: 'Deccani', gender: 'female', colour: 'White', motherId: mother._id, fatherId: father._id })).data.animal;
  const child2 = (await createAnimal({ species: 'sheep', name: 'Child2', breed: 'Deccani', gender: 'male', colour: 'White', motherId: mother._id, fatherId: father._id })).data.animal;
  const grandChild = (await createAnimal({ species: 'sheep', name: 'Lamb', breed: 'Deccani', gender: 'female', colour: 'White', motherId: child1._id })).data.animal;

  const treeRes = await api(`/api/animals/${child1._id}/family-tree`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(treeRes.status, 200);
  const tree = treeRes.data.familyTree;
  assert.equal(tree.mother.animalCode, mother.animalCode);
  assert.equal(tree.father.animalCode, father.animalCode);
  assert.equal(tree.grandparents.maternalGrandmother.animalCode, gm.animalCode);
  assert.equal(tree.siblings.length, 1);
  assert.equal(tree.siblings[0].animalCode, child2.animalCode);
  assert.equal(tree.offspring.length, 1);
  assert.equal(tree.offspring[0].animalCode, grandChild.animalCode);
  assert.equal(tree.closeKinshipWarning, true);

  // Vet scanning QR can view profile & permissions show canEditRegistration = false
  const vetScan = await api(`/api/animals/scan/${child1.qrToken}`, {
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(vetScan.status, 200);
  assert.equal(vetScan.data.permissions.canEditRegistration, false);
  assert.equal(vetScan.data.permissions.canAddVeterinaryRecords, true);
});
