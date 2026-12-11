const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { parseVoiceCommand } = require('../src/services/voiceParserService');
const Animal = require('../src/models/Animal');

let server;
let baseUrl;
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/livestock_herd_test_p8';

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

test('Phase 8: Multilingual voice parser extracts registration & vet lookup intents across EN, KN, MR, HI without DB mutation', async () => {
  const en = parseVoiceCommand("This sheep was born in March. Its mother's ID is 102.", 'en');
  assert.equal(en.intent, 'REGISTER_ANIMAL');
  assert.equal(en.requiresConfirmation, true);
  assert.equal(en.entities.species, 'sheep');
  assert.equal(en.entities.estimatedBirthMonth, 3);
  assert.equal(en.entities.motherRef, '102');

  const kn = parseVoiceCommand('ಈ ಕುರಿ ಮಾರ್ಚ್ ತಿಂಗಳಲ್ಲಿ ಹುಟ್ಟಿದೆ. ಇದರ ತಾಯಿ ಕುರಿ 102.', 'kn');
  assert.equal(kn.intent, 'REGISTER_ANIMAL');
  assert.equal(kn.detectedLanguage, 'kn');
  assert.equal(kn.entities.estimatedBirthMonth, 3);
  assert.equal(kn.entities.motherRef, '102');

  const mr = parseVoiceCommand('ही मेंढी मार्च महिन्यात जन्मली आहे. तिच्या आईचा क्रमांक 102 आहे.', 'mr');
  assert.equal(mr.intent, 'REGISTER_ANIMAL');
  assert.equal(mr.entities.estimatedBirthMonth, 3);
  assert.equal(mr.entities.motherRef, '102');

  const hi = parseVoiceCommand('यह भेड़ मार्च महीने में पैदा हुई थी। इसकी मां का नंबर 102 है।', 'hi');
  assert.equal(hi.intent, 'REGISTER_ANIMAL');
  assert.equal(hi.entities.estimatedBirthMonth, 3);
  assert.equal(hi.entities.motherRef, '102');

  const vetKn = parseVoiceCommand('ನನ್ನ ಹಳ್ಳಿಯ ಹತ್ತಿರ ಪಶುವೈದ್ಯರನ್ನು ಹುಡುಕಿ.', 'kn');
  assert.equal(vetKn.intent, 'FIND_VETERINARIAN');

  // Verify /api/voice/parse never inserts animals without confirmation
  const h = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      role: 'herder',
      fullName: 'Voice Tester',
      phone: '9855011223',
      password: 'Password123',
      village: 'Kolar',
      district: 'Kolar',
      state: 'Karnataka'
    })
  });
  const token = h.data.token;

  const parseRes = await api('/api/voice/parse', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text: 'This sheep was born in March. Its mother ID is 102.', language: 'en' })
  });
  assert.equal(parseRes.status, 200);
  assert.equal(parseRes.data.requiresConfirmation, true);

  const countInDb = await Animal.countDocuments({ ownerId: h.data.user.id });
  assert.equal(countInDb, 0);
});
