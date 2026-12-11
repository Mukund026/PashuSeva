const mongoose = require('mongoose');
const { config } = require('./env');

async function connectDB(uri = config.mongoUri) {
  if (!uri) {
    throw new Error('Missing MONGODB_URI in environment variables');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
