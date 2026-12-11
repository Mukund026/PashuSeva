const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p7';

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

test('Phase 7: Unverified vets are hidden; Admin verifies vet; Village prioritization & nearby search work', async () => {
  const adminHash = await bcrypt.hash('AdminPass123', 10);
  await User.create({
    fullName: 'Directory Admin',
    phone: '9000000001',
    password: adminHash,
    role: 'admin',
    village: 'HQ',
    district: 'Pune',
    state: 'Maharashtra'
  });

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone: '9000000001', password: 'AdminPass123' })
  });
  const adminToken = adminLogin.data.token;

  const herder = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Vithal Rao',
      phone: '9844011223',
      password: 'Password123',
      village: 'Jejuri',
      district: 'Pune',
      state: 'Maharashtra'
    })
  });
  const herderToken = herder.data.token;

  const vetReg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Sunita Deshmukh',
      phone: '9844055667',
      password: 'Password123',
      village: 'Baramati',
      district: 'Pune',
      state: 'Maharashtra',
      qualification: 'B.V.Sc & A.H.',
      registrationNumber: 'MSVC-8841',
      clinicName: 'Baramati Govt Vet Polyclinic',
      clinicAddress: 'Station Road',
      practiceType: 'government',
      facilityType: 'hospital',
      whatsappOptIn: true,
      emergencyAvailable: true
    })
  });
  const vetToken = vetReg.data.token;
  const vetProfileId = vetReg.data.veterinarianProfile._id;

  // Before verification: directory must NOT list unverified vet
  const beforeList = await api('/api/veterinarians?district=Pune', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(beforeList.status, 200);
  assert.equal(beforeList.data.veterinarians.length, 0);

  // Herder/Vet cannot access admin verification endpoints
  const nonAdminPending = await api('/api/admin/veterinarians/pending', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(nonAdminPending.status, 403);

  // Vet updates GPS coordinates
  await api('/api/veterinarians/profile', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${vetToken}` },
    body: JSON.stringify({ latitude: 18.1516, longitude: 74.5764 })
  });

  // Admin approves vet
  const verifyRes = await api(`/api/admin/veterinarians/${vetProfileId}/verify`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'verified' })
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.data.directoryEntry.isVerified, true);

  // Search Jejuri falls back to verified Baramati (same Pune district)
  const fallbackSearch = await api('/api/veterinarians?village=Jejuri&district=Pune', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(fallbackSearch.status, 200);
  assert.equal(fallbackSearch.data.fallbackUsed, true);
  assert.equal(fallbackSearch.data.veterinarians.length, 1);
  assert.equal(fallbackSearch.data.veterinarians[0].fullName, 'Dr. Sunita Deshmukh');

  // Nearby GPS search finds verified clinic within 50km of Jejuri
  const nearbyRes = await api('/api/veterinarians/nearby?lat=18.2764&lng=74.1605&maxDistanceKm=60', {
    headers: { Authorization: `Bearer ${herderToken}` }
  });
  assert.equal(nearbyRes.status, 200);
  assert.equal(nearbyRes.data.veterinarians.length, 1);
  assert.ok(nearbyRes.data.veterinarians[0].distanceKm > 0);
});
