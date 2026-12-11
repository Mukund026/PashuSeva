const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { config } = require('../config/env');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication token required' });
    }

    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.id).select('-password');

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account not found or inactive' });
    }

    // Authoritative identity comes from DB record, never client headers or body
    req.user = {
      id: user._id.toString(),
      _id: user._id,
      role: user.role,
      fullName: user.fullName,
      phone: user.phone,
      village: user.village,
      district: user.district,
      state: user.state,
      preferredLanguage: user.preferredLanguage
    };

    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

function requireRole(allowedRoles = []) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  return (req, res, next) => {
    if (!req.user?.role || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}

function forbidRoleMutation(req, res, next) {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'role')) {
    return res.status(403).json({ success: false, message: 'Forbidden: user role cannot be modified' });
  }
  return next();
}

module.exports = { requireAuth, requireRole, forbidRoleMutation };
