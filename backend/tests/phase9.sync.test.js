const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p9';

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

test('Phase 9: Offline batch sync enforces role permissions, idempotency, and version conflict detection', async () => {
  const h = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Offline Herder',
      phone: '9866011223',
      password: 'Password123',
      village: 'Gadag',
      district: 'Gadag',
      state: 'Karnataka'
    })
  });
  const herderToken = h.data.token;

  const v = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Sync Vet',
      phone: '9866099887',
      password: 'Password123',
      village: 'Gadag',
      district: 'Gadag',
      state: 'Karnataka',
      qualification: 'B.V.Sc',
      clinicName: 'Gadag Clinic',
      clinicAddress: 'Main Road'
    })
  });
  const vetToken = v.data.token;

  // Vet cannot sync REGISTER_ANIMAL
  const vetSync = await api('/api/sync/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({
      items: [{ clientMutationId: 'm-vet-1', type: 'REGISTER_ANIMAL', payload: { species: 'sheep', breed: 'Deccani' } }]
    })
  });
  assert.equal(vetSync.status, 200);
  assert.equal(vetSync.data.results[0].status, 'forbidden');

  // Herder syncs offline animal registration idempotently
  const sync1 = await api('/api/sync/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      items: [
        {
          clientMutationId: 'm-herder-1',
          type: 'REGISTER_ANIMAL',
          payload: { clientRecordId: 'offline-uuid-1', species: 'goat', name: 'Nandi', breed: 'Osmanabadi', gender: 'male', colour: 'Black' }
        }
      ]
    })
  });
  assert.equal(sync1.data.results[0].status, 'synced');
  const animalId = sync1.data.results[0].animal._id;

  // Replaying same clientRecordId deduplicates cleanly
  const syncReplay = await api('/api/sync/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      items: [
        {
          clientMutationId: 'm-herder-1',
          type: 'REGISTER_ANIMAL',
          payload: { clientRecordId: 'offline-uuid-1', species: 'goat', name: 'Nandi', breed: 'Osmanabadi', gender: 'male', colour: 'Black' }
        }
      ]
    })
  });
  assert.equal(syncReplay.data.results[0].deduplicated, true);

  // Update online to bump version from 1 -> 2
  await api(`/api/animals/${animalId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({ colour: 'Black & White' })
  });

  // Stale offline update with expectedVersion=1 triggers conflict instead of silent overwrite
  const conflictSync = await api('/api/sync/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${herderToken}` },
    body: JSON.stringify({
      items: [
        {
          clientMutationId: 'm-update-stale',
          type: 'UPDATE_ANIMAL',
          payload: { animalId, expectedVersion: 1, colour: 'Brown' }
        }
      ]
    })
  });
  assert.equal(conflictSync.data.results[0].status, 'conflict');
  assert.equal(conflictSync.data.results[0].serverAnimal.colour, 'Black & White');
});
