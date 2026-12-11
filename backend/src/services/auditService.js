const AuditLog = require('../models/AuditLog');

async function logAudit({
  actorId = null,
  actorRole = 'system',
  action,
  resourceType,
  resourceId = null,
  changes = {},
  req = null
}) {
  try {
    const ipAddress = req
      ? req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || ''
      : '';

    await AuditLog.create({
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : null,
      changes,
      ipAddress
    });
  } catch (err) {
    // Never mask primary business errors if audit write hits a transient issue
    console.error('AuditLog write failed:', err.message);
  }
}

module.exports = { logAudit };
