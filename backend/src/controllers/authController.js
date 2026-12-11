const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Herd = require('../models/Herd');
const VeterinarianProfile = require('../models/VeterinarianProfile');
const { SUPPORTED_LANGUAGES } = require('../models/User');
const { config } = require('../config/env');
const { logAudit } = require('../services/auditService');
const { OAuth2Client } = require('google-auth-library');

const googleClient = new OAuth2Client(config.googleClientId);

async function verifyGoogleCredential(idToken) {
  if (!config.googleClientId) {
    throw new Error('Google authentication is not configured on the server');
  }

  if (!idToken) {
    const error = new Error('Google credential is required');
    error.status = 400;
    throw error;
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: config.googleClientId
  });

  const payload = ticket.getPayload();

  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    const error = new Error('Google account email is not verified');
    error.status = 401;
    throw error;
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    fullName: payload.name || payload.email.split('@')[0]
  };
}

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function normalizePhone(raw) {
  return String(raw || '').replace(/\s+/g, '').trim();
}

function generateHerdCode() {
  return `HRD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

async function loadRoleContext(user) {
  if (user.role === 'herder') {
    const herds = await Herd.find({ herderId: user._id, isActive: true }).sort({ createdAt: 1 });
    return { herds, defaultHerd: herds[0] || null, veterinarianProfile: null };
  }
  if (user.role === 'veterinarian') {
    const veterinarianProfile = await VeterinarianProfile.findOne({ userId: user._id });
    return { herds: [], defaultHerd: null, veterinarianProfile };
  }
  return { herds: [], defaultHerd: null, veterinarianProfile: null };
}

async function register(req, res, next) {
  try {
    const {
      role,
      fullName,
      name,
      phone,
      mobileNumber,
      email,
      password,
      village,
      district,
      state,
      preferredLanguage = 'en',
      herdName,
      // Veterinarian credential fields
      qualification,
      registrationNumber,
      yearsExperience,
      specialization,
      clinicName,
      clinicAddress,
      clinicVillage,
      clinicDistrict,
      clinicState,
      taluka,
      pinCode,
      contactNumber,
      workingHours,
      consultationAvailable,
      practiceType,
      facilityType,
      languagesSpoken,
      whatsappOptIn,
      emergencyAvailable
    } = req.body;

    // Strictly allow only public self-registration roles
    if (!role || !['herder', 'veterinarian'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either herder or veterinarian'
      });
    }

    const resolvedName = String(fullName || name || '').trim();
    const resolvedPhone = normalizePhone(phone || mobileNumber);
    const resolvedLang = SUPPORTED_LANGUAGES.includes(preferredLanguage) ? preferredLanguage : 'en';

    if (!resolvedName || !resolvedPhone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, phone number, and password are required'
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    const resolvedVillage = String(village || '').trim();
    const resolvedDistrict = String(district || '').trim();
    const resolvedState = String(state || '').trim();

    if (!resolvedVillage || !resolvedDistrict || !resolvedState) {
      return res.status(400).json({
        success: false,
        message: 'Village, district, and state are required'
      });
    }

    if (role === 'veterinarian') {
      if (!String(qualification || '').trim() || !String(clinicName || '').trim() || !String(clinicAddress || '').trim()) {
        return res.status(400).json({
          success: false,
          message: 'Veterinary qualification, clinic/hospital name, and clinic address are required for veterinarians'
        });
      }
    }
console.log('USER MODEL DIAGNOSTIC:', {
  modelName: User.modelName,
  collectionName: User.collection.name,
  databaseName: User.db.name,
  mongooseVersion: require('mongoose').version
});
    const existingPhone = await User.findOne({ phone: resolvedPhone });
    if (existingPhone) {
      return res.status(409).json({ success: false, message: 'Phone number already registered' });
    }

    const normalizedEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : undefined;
    if (normalizedEmail) {
      const existingEmail = await User.findOne({ email: normalizedEmail });
      if (existingEmail) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, config.bcryptRounds);

    const user = await User.create({
      fullName: resolvedName,
      phone: resolvedPhone,
      email: normalizedEmail,
      password: hashedPassword,
      role,
      village: resolvedVillage,
      district: resolvedDistrict,
      state: resolvedState,
      preferredLanguage: resolvedLang,
      grantedAccess: []
    });

    let defaultHerd = null;
    let veterinarianProfile = null;

    if (role === 'herder') {
      defaultHerd = await Herd.create({
        herdCode: generateHerdCode(),
        name: String(herdName || `${resolvedName}'s Herd`).trim(),
        herderId: user._id,
        village: resolvedVillage,
        district: resolvedDistrict,
        state: resolvedState
      });
    } else if (role === 'veterinarian') {
      const spoken = Array.isArray(languagesSpoken) && languagesSpoken.length > 0
        ? languagesSpoken.filter((l) => SUPPORTED_LANGUAGES.includes(l))
        : [resolvedLang];

      veterinarianProfile = await VeterinarianProfile.create({
        userId: user._id,
        qualification: String(qualification).trim(),
        registrationNumber: String(registrationNumber || '').trim(),
        yearsExperience: Number(yearsExperience || 0),
        specialization: String(specialization || 'Small Ruminants & General Veterinary').trim(),
        clinicName: String(clinicName).trim(),
        clinicAddress: String(clinicAddress).trim(),
        village: String(clinicVillage || resolvedVillage).trim(),
        taluka: String(taluka || '').trim(),
        district: String(clinicDistrict || resolvedDistrict).trim(),
        state: String(clinicState || resolvedState).trim(),
        pinCode: String(pinCode || '').trim(),
        contactNumber: normalizePhone(contactNumber || resolvedPhone),
        workingHours: String(workingHours || '09:00 AM - 06:00 PM').trim(),
        consultationAvailable: consultationAvailable !== undefined ? Boolean(consultationAvailable) : true,
        practiceType: practiceType === 'government' ? 'government' : 'private',
        facilityType: ['hospital', 'clinic', 'individual'].includes(facilityType) ? facilityType : 'clinic',
        languagesSpoken: spoken,
        whatsappOptIn: Boolean(whatsappOptIn),
        emergencyAvailable: Boolean(emergencyAvailable),
        verificationStatus: 'pending' // Never client-verified
      });
    }

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      resourceType: 'User',
      resourceId: user._id,
      changes: { role: user.role, village: user.village, district: user.district, state: user.state },
      req
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: user.toPublicJSON(),
      herd: defaultHerd,
      veterinarianProfile
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { role, phone, mobileNumber, email, password } = req.body;

    const identifier = normalizePhone(phone || mobileNumber);
    const emailLookup = email ? String(email).trim().toLowerCase() : null;

    if ((!identifier && !emailLookup) || !password) {
      return res.status(400).json({ success: false, message: 'Phone (or email) and password are required' });
    }

    const query = identifier ? { phone: identifier } : { email: emailLookup };
    const user = await User.findOne(query).select('+password');

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (role && user.role !== role) {
      return res.status(401).json({ success: false, message: 'Role does not match this account' });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const context = await loadRoleContext(user);
    const token = signToken(user);

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id,
      req
    });

    return res.json({
      success: true,
      token,
      user: user.toPublicJSON(),
      herd: context.defaultHerd,
      herds: context.herds,
      veterinarianProfile: context.veterinarianProfile
    });
  } catch (err) {
    next(err);
  }
}

// Verify a Google account and return basic profile information.
// This does not create an account or issue a login session.
async function googlePreview(req, res, next) {
  try {
    const profile = await verifyGoogleCredential(req.body.idToken);

    const existingGoogleUser = await User.findOne({
      googleId: profile.googleId
    });

    if (existingGoogleUser) {
      return res.status(409).json({
        success: false,
        code: 'ACCOUNT_ALREADY_REGISTERED',
        message: 'This Google account is already registered. Please sign in.'
      });
    }

    const existingEmail = await User.findOne({ email: profile.email });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        code: 'ACCOUNT_LINK_REQUIRED',
        message: 'An account with this email already exists. Sign in using your existing method first.'
      });
    }

    return res.json({
      success: true,
      needsRegistration: true,
      googleProfile: {
        fullName: profile.fullName,
        email: profile.email
      }
    });
  } catch (err) {
    next(err);
  }
}


// Google login is allowed only for accounts already linked to Google.
async function googleLogin(req, res, next) {
  try {
    const profile = await verifyGoogleCredential(req.body.idToken);

    const user = await User.findOne({
      googleId: profile.googleId
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        code: 'GOOGLE_ACCOUNT_NOT_REGISTERED',
        message: 'No active account is linked to this Google account. Please register first.'
      });
    }

    const context = await loadRoleContext(user);
    const token = signToken(user);

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_GOOGLE_LOGIN',
      resourceType: 'User',
      resourceId: user._id,
      req
    });

    return res.json({
      success: true,
      token,
      user: user.toPublicJSON(),
      herd: context.defaultHerd,
      herds: context.herds,
      veterinarianProfile: context.veterinarianProfile
    });
  } catch (err) {
    next(err);
  }
}


// Complete registration using a verified Google account.
async function googleRegister(req, res, next) {
  try {
    const profile = await verifyGoogleCredential(req.body.idToken);

    const {
      role,
      phone,
      mobileNumber,
      village,
      district,
      state,
      preferredLanguage = 'en',
      herdName,
      qualification,
      registrationNumber,
      yearsExperience,
      specialization,
      clinicName,
      clinicAddress,
      clinicVillage,
      clinicDistrict,
      clinicState,
      taluka,
      pinCode,
      contactNumber,
      workingHours,
      consultationAvailable,
      practiceType,
      facilityType,
      languagesSpoken,
      whatsappOptIn,
      emergencyAvailable
    } = req.body;

    if (!['herder', 'veterinarian'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either herder or veterinarian'
      });
    }

    // Prevent duplicate Google accounts and unsafe email-based linking.
    const existingGoogleUser = await User.findOne({
      googleId: profile.googleId
    });

    if (existingGoogleUser) {
      return res.status(409).json({
        success: false,
        message: 'This Google account is already registered. Please sign in.'
      });
    }

    const existingEmail = await User.findOne({ email: profile.email });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        code: 'ACCOUNT_LINK_REQUIRED',
        message: 'An account with this email already exists. Sign in using your existing method first.'
      });
    }

    const resolvedPhone = normalizePhone(phone || mobileNumber);
    const resolvedVillage = String(village || '').trim();
    const resolvedDistrict = String(district || '').trim();
    const resolvedState = String(state || '').trim();

    if (!resolvedPhone || !resolvedVillage || !resolvedDistrict || !resolvedState) {
      return res.status(400).json({
        success: false,
        message: 'Phone number, village, district, and state are required'
      });
    }

    if (role === 'veterinarian') {
      if (
        !String(qualification || '').trim() ||
        !String(clinicName || '').trim() ||
        !String(clinicAddress || '').trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Veterinary qualification, clinic/hospital name, and clinic address are required'
        });
      }
    }

    const existingPhone = await User.findOne({ phone: resolvedPhone });

    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: 'Phone number already registered'
      });
    }

    const resolvedLang = SUPPORTED_LANGUAGES.includes(preferredLanguage)
      ? preferredLanguage
      : 'en';

    // Google-only accounts still satisfy the existing required password field.
    // This random password is never returned to the client.
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const hashedPassword = await bcrypt.hash(randomPassword, config.bcryptRounds);

    const user = await User.create({
      fullName: profile.fullName,
      phone: resolvedPhone,
      email: profile.email,
      googleId: profile.googleId,
      authProviders: ['google'],
      password: hashedPassword,
      role,
      village: resolvedVillage,
      district: resolvedDistrict,
      state: resolvedState,
      preferredLanguage: resolvedLang,
      grantedAccess: []
    });

    let defaultHerd = null;
    let veterinarianProfile = null;

    if (role === 'herder') {
      defaultHerd = await Herd.create({
        herdCode: generateHerdCode(),
        name: String(herdName || `${profile.fullName}'s Herd`).trim(),
        herderId: user._id,
        village: resolvedVillage,
        district: resolvedDistrict,
        state: resolvedState
      });
    } else {
      const spoken = Array.isArray(languagesSpoken) && languagesSpoken.length > 0
        ? languagesSpoken.filter((language) => SUPPORTED_LANGUAGES.includes(language))
        : [resolvedLang];

      veterinarianProfile = await VeterinarianProfile.create({
        userId: user._id,
        qualification: String(qualification).trim(),
        registrationNumber: String(registrationNumber || '').trim(),
        yearsExperience: Number(yearsExperience || 0),
        specialization: String(
          specialization || 'Small Ruminants & General Veterinary'
        ).trim(),
        clinicName: String(clinicName).trim(),
        clinicAddress: String(clinicAddress).trim(),
        village: String(clinicVillage || resolvedVillage).trim(),
        taluka: String(taluka || '').trim(),
        district: String(clinicDistrict || resolvedDistrict).trim(),
        state: String(clinicState || resolvedState).trim(),
        pinCode: String(pinCode || '').trim(),
        contactNumber: normalizePhone(contactNumber || resolvedPhone),
        workingHours: String(workingHours || '09:00 AM - 06:00 PM').trim(),
        consultationAvailable: consultationAvailable !== undefined
          ? Boolean(consultationAvailable)
          : true,
        practiceType: practiceType === 'government' ? 'government' : 'private',
        facilityType: ['hospital', 'clinic', 'individual'].includes(facilityType)
          ? facilityType
          : 'clinic',
        languagesSpoken: spoken,
        whatsappOptIn: Boolean(whatsappOptIn),
        emergencyAvailable: Boolean(emergencyAvailable),
        verificationStatus: 'pending'
      });
    }

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED_WITH_GOOGLE',
      resourceType: 'User',
      resourceId: user._id,
      changes: {
        role: user.role,
        village: user.village,
        district: user.district,
        state: user.state
      },
      req
    });

    const context = await loadRoleContext(user);
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: user.toPublicJSON(),
      herd: context.defaultHerd,
      herds: context.herds,
      veterinarianProfile: context.veterinarianProfile
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const context = await loadRoleContext(user);
    return res.json({
      success: true,
      user: user.toPublicJSON(),
      herd: context.defaultHerd,
      herds: context.herds,
      veterinarianProfile: context.veterinarianProfile
    });
  } catch (err) {
    next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    if (Object.prototype.hasOwnProperty.call(req.body, 'role')) {
      return res.status(403).json({ success: false, message: 'Forbidden: role cannot be modified' });
    }

    const allowedFields = ['fullName', 'village', 'district', 'state', 'preferredLanguage', 'email'];
    const updates = {};

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (key === 'preferredLanguage' && !SUPPORTED_LANGUAGES.includes(req.body[key])) {
          return res.status(400).json({ success: false, message: 'Unsupported language' });
        }
        if (key === 'email') {
          updates.email = req.body.email ? String(req.body.email).trim().toLowerCase() : undefined;
        } else {
          updates[key] = String(req.body[key]).trim();
        }
      }
    }

    const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_PROFILE_UPDATED',
      resourceType: 'User',
      resourceId: user._id,
      changes: updates,
      req
    });

    return res.json({ success: true, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  googlePreview,
  googleLogin,
  googleRegister,
  getMe,
  updateMe
};
