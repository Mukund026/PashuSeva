const bcrypt = require('bcrypt');
const { connectDB, disconnectDB } = require('../config/db');
const { config } = require('../config/env');
const User = require('../models/User');

async function seedAdmin() {
  const phone = process.env.ADMIN_PHONE;
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_NAME || 'System Administrator';

  if (!phone || !password) {
    console.error('Set ADMIN_PHONE and ADMIN_PASSWORD environment variables before running seedAdmin.');
    process.exit(1);
  }

  await connectDB();
  const existing = await User.findOne({ phone });
  if (existing) {
    console.log(`Admin account already exists for phone ${phone}`);
  } else {
    const hash = await bcrypt.hash(password, config.bcryptRounds);
    await User.create({
      fullName,
      phone,
      password: hash,
      role: 'admin',
      village: 'HQ',
      district: 'HQ',
      state: 'India',
      preferredLanguage: 'en'
    });
    console.log(`Admin account created for phone ${phone}`);
  }

  await disconnectDB();
}

seedAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
