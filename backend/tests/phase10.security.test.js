const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p10';

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  return { status: res.status, data, headers: res.headers };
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

test('Phase 10: Security headers, unauthenticated blocks, cross-herder isolation & no history deletion', async () => {
  const health = await api('/api/health');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');
  assert.equal(health.headers.get('x-powered-by'), null);

  // Protected endpoints require auth
  for (const path of ['/api/animals', '/api/veterinarians', '/api/notifications', '/api/analytics/herder', '/api/admin/veterinarians/pending']) {
    const res = await api(path);
    assert.equal(res.status, 401, `Expected 401 on ${path}`);
  }

  const h1 = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Herder One',
      phone: '9877000001',
      password: 'Password123',
      village: 'V1',
      district: 'D1',
      state: 'Karnataka'
    })
  });
  const h2 = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Herder Two',
      phone: '9877000002',
      password: 'Password123',
      village: 'V2',
      district: 'D2',
      state: 'Karnataka'
    })
  });

  const a1 = (
    await api('/api/animals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${h1.data.token}` },
      body: JSON.stringify({ species: 'sheep', name: 'PrivateEwe', breed: 'Deccani', gender: 'female', colour: 'White' })
    })
  ).data.animal;

  // Cross-herder isolation
  assert.equal((await api(`/api/animals/${a1._id}`, { headers: { Authorization: `Bearer ${h2.data.token}` } })).status, 403);
  assert.equal((await api(`/api/animals/${a1._id}/family-tree`, { headers: { Authorization: `Bearer ${h2.data.token}` } })).status, 403);
  assert.equal(
    (
      await api(`/api/animals/${a1._id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${h2.data.token}` },
        body: JSON.stringify({ name: 'Stolen' })
      })
    ).status,
    403
  );
  assert.equal((await api(`/api/veterinary/records/${a1._id}`, { headers: { Authorization: `Bearer ${h2.data.token}` } })).status, 403);

  // Historical record deletion endpoints do not exist
  const deleteAttempt = await api(`/api/veterinary/diseases/${a1._id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${h1.data.token}` }
  });
  assert.equal(deleteAttempt.status, 404);
});
