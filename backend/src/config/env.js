
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({
  path: path.resolve(__dirname, '../../.env')
});

function getEnv(name, fallback) {
  const val = process.env[name];

  if (val !== undefined && val !== '') {
    return val;
  }

  if (fallback !== undefined) {
    return fallback;
  }

  throw new Error(`Missing required environment variable: ${name}`);
}

const isProduction = process.env.NODE_ENV === 'production';

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),

  corsOrigin: getEnv(
    'CORS_ORIGIN',
    'http://localhost:5173'
  ),

  mongoUri: isProduction
    ? getEnv('MONGODB_URI')
    : getEnv(
        'MONGODB_URI',
        'mongodb://127.0.0.1:27017/livestock_herd'
      ),

  jwtSecret: isProduction
    ? getEnv('JWT_SECRET')
    : getEnv('JWT_SECRET', 'dev_only_fallback_change_me'),

  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),

  googleClientId: process.env.GOOGLE_CLIENT_ID || ''
};

module.exports = { config, getEnv };
