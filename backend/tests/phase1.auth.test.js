const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Herd = require('../src/models/Herd');
const VeterinarianProfile = require('../src/models/VeterinarianProfile');
const AuditLog = require('../src/models/AuditLog');

let server;
let baseUrl;

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test';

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
  await Promise.all([
    User.deleteMany({}),
    Herd.deleteMany({}),
    VeterinarianProfile.deleteMany({}),
    AuditLog.deleteMany({})
  ]);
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

test('Phase 1: Health endpoint works', async () => {
  const { status, data } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
});

test('Phase 1: Rejects public admin registration', async () => {
  const { status, data } = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      fullName: 'Sneaky Admin',
      phone: '9990001111',
      password: 'Password123',
      village: 'Rampur',
      district: 'Pune',
      state: 'Maharashtra'
    })
  });
  assert.equal(status, 400);
  assert.equal(data.success, false);
});

test('Phase 1: Herder registration creates user, default herd, hashed password, and audit log', async () => {
  const { status, data } = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Ramesh Patil',
      phone: '9876543210',
      password: 'Password123',
      village: 'Shirur',
      district: 'Pune',
      state: 'Maharashtra',
      preferredLanguage: 'mr'
    })
  });
  assert.equal(status, 201);
  assert.equal(data.success, true);
  assert.ok(data.token);
  assert.equal(data.user.role, 'herder');
  assert.equal(data.user.preferredLanguage, 'mr');
  assert.equal(data.user.password, undefined);
  assert.ok(data.herd?.herdCode);

  const dbUser = await User.findById(data.user.id).select('+password');
  assert.notEqual(dbUser.password, 'Password123');

  const audit = await AuditLog.findOne({ actorId: data.user.id, action: 'USER_REGISTERED' });
  assert.ok(audit);
});

test('Phase 1: Veterinarian registration collects credentials and defaults verificationStatus to pending', async () => {
  const { status, data } = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'veterinarian',
      fullName: 'Dr. Kavita Kulkarni',
      phone: '9876500001',
      password: 'VetPassword123',
      village: 'Dharwad',
      district: 'Dharwad',
      state: 'Karnataka',
      preferredLanguage: 'kn',
      qualification: 'B.V.Sc & A.H.',
      registrationNumber: 'KVC-10421',
      yearsExperience: 7,
      specialization: 'Sheep & Goat Medicine',
      clinicName: 'Rural Veterinary Polyclinic',
      clinicAddress: 'Main Road, Dharwad',
      contactNumber: '9876500001',
      workingHours: '09:00 AM - 05:00 PM',
      consultationAvailable: true,
      verificationStatus: 'verified' // Attempt to spoof verified status
    })
  });
  assert.equal(status, 201);
  assert.equal(data.user.role, 'veterinarian');
  assert.equal(data.veterinarianProfile.verificationStatus, 'pending');
  assert.equal(data.veterinarianProfile.qualification, 'B.V.Sc & A.H.');
});

test('Phase 1: Login, /me, language update, and role mutation rejection', async () => {
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      phone: '9876543210',
      password: 'Password123',
      role: 'herder'
    })
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.data.token;

  // Mismatched role login fails
  const wrongRoleRes = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      phone: '9876543210',
      password: 'Password123',
      role: 'veterinarian'
    })
  });
  assert.equal(wrongRoleRes.status, 401);

  // /me returns current user
  const meRes = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.fullName, 'Ramesh Patil');

  // Cannot escalate role via PATCH /api/auth/me
  const tamperRes = await api('/api/auth/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ role: 'admin', preferredLanguage: 'kn' })
  });
  assert.equal(tamperRes.status, 403);

  // Can update preferredLanguage cleanly
  const langRes = await api('/api/auth/language', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ preferredLanguage: 'hi' })
  });
  assert.equal(langRes.status, 200);
  assert.equal(langRes.data.user.preferredLanguage, 'hi');
});

test('Phase 1: Role boundaries block cross-role route access', async () => {
  const vetLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone: '9876500001', password: 'VetPassword123' })
  });
  const vetToken = vetLogin.data.token;

  const herderRouteAttempt = await api('/api/herder/sheep', {
    headers: { Authorization: `Bearer ${vetToken}` }
  });
  assert.equal(herderRouteAttempt.status, 403);
});
