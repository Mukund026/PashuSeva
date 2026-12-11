const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { config } = require('./config/env');
const { errorHandler } = require('./middleware/errorHandler');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  next();
}

function createAuthRateLimiter(maxRequests = 40, windowMs = 15 * 60 * 1000) {
  const hits = new Map();
  return (req, res, next) => {
    if (config.nodeEnv === 'test') return next();
    const key = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(key);
    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    record.count += 1;
    if (record.count > maxRequests) {
      return res.status(429).json({ success: false, message: 'Too many authentication attempts. Please try again later.' });
    }
    return next();
  };
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.use(
    cors({
      origin: config.corsOrigin ? config.corsOrigin.split(',') : true,
      credentials: true
    })
  );
  app.use(express.json({ limit: '5mb' }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'livestock-herd-management', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRateLimiter(), require('./routes/authRoutes'));
  app.use('/api/animals', require('./routes/animalRoutes'));
  app.use('/api/veterinary', require('./routes/veterinaryRoutes'));
  app.use('/api/veterinarians', require('./routes/vetDirectoryRoutes'));
  app.use('/api/admin', require('./routes/adminRoutes'));
  app.use('/api/voice', require('./routes/voiceRoutes'));
  app.use('/api/sync', require('./routes/syncRoutes'));
  app.use('/api/analytics', require('./routes/analyticsRoutes'));
  app.use('/api/notifications', require('./routes/notificationRoutes'));
  app.use('/api/herder', require('./routes/herderRoutes'));
  app.use('/api/vet', require('./routes/vetRoutes'));
  app.use('/api/sheep', require('./routes/sheepRoutes'));

  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, message: 'API route not found' });
  });

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
