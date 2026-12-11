const { config } = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

console.log('MongoDB configuration check:', {
  uriExists: Boolean(config.mongoUri),
  uriStartsWithSrv: config.mongoUri?.startsWith('mongodb+srv://'),
  environment: config.nodeEnv
});

async function start() {
  try {
    await connectDB();
    console.log('MongoDB connected');
    const app = createApp();
    app.listen(config.port, () => {
      console.log(`Backend running on port ${config.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.stack || err);
    process.exit(1);
  }
}

start();
