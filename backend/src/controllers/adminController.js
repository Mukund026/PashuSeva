const VeterinarianProfile = require('../models/VeterinarianProfile');
const VeterinaryDirectory = require('../models/VeterinaryDirectory');
const Notification = require('../models/Notification');
const { logAudit } = require('../services/auditService');

async function getPendingVeterinarians(req, res, next) {
  try {
    const pending = await VeterinarianProfile.find({ verificationStatus: 'pending' })
      .populate('userId', 'fullName phone email village district state preferredLanguage')
      .sort({ createdAt: -1 });

    return res.json({ success: true, profiles: pending });
  } catch (err) {
    return next(err);
  }
}

async function verifyVeterinarianProfile(req, res, next) {
  try {
    const { status = 'verified', notes = '' } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be verified or rejected' });
    }

    const profile = await VeterinarianProfile.findById(req.params.id).populate('userId', 'fullName phone');
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Veterinarian profile not found' });
    }

    profile.verificationStatus = status;
    profile.verifiedBy = req.user.id;
    profile.verifiedAt = new Date();
    profile.verificationNotes = String(notes).trim();
    await profile.save();

    let directoryEntry = null;
    if (status === 'verified') {
      directoryEntry = await VeterinaryDirectory.findOneAndUpdate(
        { veterinarianProfileId: profile._id },
        {
          $set: {
            veterinarianProfileId: profile._id,
            fullName: profile.userId?.fullName || 'Veterinarian',
            profilePhotoUrl: profile.profilePhotoUrl,
            qualification: profile.qualification,
            registrationNumber: profile.registrationNumber,
            yearsExperience: profile.yearsExperience,
            specialization: profile.specialization,
            clinicName: profile.clinicName,
            clinicAddress: profile.clinicAddress,
            village: profile.village,
            taluka: profile.taluka,
            district: profile.district,
            state: profile.state,
            pinCode: profile.pinCode,
            phone: profile.contactNumber,
            whatsappOptIn: profile.whatsappOptIn,
            workingHours: profile.workingHours,
            consultationAvailable: profile.consultationAvailable,
            emergencyAvailable: profile.emergencyAvailable,
            practiceType: profile.practiceType,
            facilityType: profile.facilityType,
            languagesSpoken: profile.languagesSpoken,
            location: profile.location,
            isVerified: true,
            isActive: true,
            verifiedBy: req.user.id,
            verifiedAt: profile.verifiedAt
          }
        },
        { upsert: true, new: true }
      );
    } else {
      await VeterinaryDirectory.updateOne(
        { veterinarianProfileId: profile._id },
        { $set: { isVerified: false, isActive: false } }
      );
    }

    if (profile.userId?._id) {
      await Notification.create({
        recipientId: profile.userId._id,
        type: 'vet_verified',
        title: status === 'verified' ? 'Veterinary Profile Verified' : 'Veterinary Verification Update',
        message:
          status === 'verified'
            ? 'Your credentials have been verified and your clinic is now live in the directory.'
            : `Your directory submission was not approved: ${notes || 'Please review credentials.'}`
      });
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: `VET_PROFILE_${status.toUpperCase()}`,
      resourceType: 'VeterinarianProfile',
      resourceId: profile._id,
      changes: { verificationStatus: status, notes },
      req
    });

    return res.json({ success: true, profile, directoryEntry });
  } catch (err) {
    return next(err);
  }
}

async function createDirectoryEntry(req, res, next) {
  try {
    const {
      fullName,
      qualification,
      registrationNumber = '',
      yearsExperience = 0,
      specialization = 'Livestock & Small Ruminants',
      clinicName,
      clinicAddress,
      village,
      taluka = '',
      district,
      state,
      pinCode = '',
      phone,
      whatsappOptIn = false,
      workingHours = '09:00 AM - 06:00 PM',
      consultationAvailable = true,
      emergencyAvailable = false,
      practiceType = 'government',
      facilityType = 'hospital',
      languagesSpoken = ['en'],
      latitude,
      longitude,
      isVerified = true
    } = req.body;

    if (!fullName || !qualification || !clinicName || !clinicAddress || !village || !district || !state || !phone) {
      return res.status(400).json({ success: false, message: 'Required directory fields are missing' });
    }

    const coordinates =
      latitude !== undefined && longitude !== undefined ? [Number(longitude), Number(latitude)] : [0, 0];

    const entry = await VeterinaryDirectory.create({
      fullName: String(fullName).trim(),
      qualification: String(qualification).trim(),
      registrationNumber: String(registrationNumber).trim(),
      yearsExperience: Number(yearsExperience),
      specialization: String(specialization).trim(),
      clinicName: String(clinicName).trim(),
      clinicAddress: String(clinicAddress).trim(),
      village: String(village).trim(),
      taluka: String(taluka).trim(),
      district: String(district).trim(),
      state: String(state).trim(),
      pinCode: String(pinCode).trim(),
      phone: String(phone).trim(),
      whatsappOptIn: Boolean(whatsappOptIn),
      workingHours: String(workingHours).trim(),
      consultationAvailable: Boolean(consultationAvailable),
      emergencyAvailable: Boolean(emergencyAvailable),
      practiceType,
      facilityType,
      languagesSpoken,
      location: { type: 'Point', coordinates },
      isVerified: Boolean(isVerified),
      isActive: true,
      verifiedBy: req.user.id,
      verifiedAt: isVerified ? new Date() : null
    });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'DIRECTORY_ENTRY_CREATED',
      resourceType: 'VeterinaryDirectory',
      resourceId: entry._id,
      changes: { clinicName: entry.clinicName, village: entry.village },
      req
    });

    return res.status(201).json({ success: true, entry });
  } catch (err) {
    return next(err);
  }
}

async function updateDirectoryEntry(req, res, next) {
  try {
    const entry = await VeterinaryDirectory.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Directory entry not found' });
    }
    return res.json({ success: true, entry });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPendingVeterinarians,
  verifyVeterinarianProfile,
  createDirectoryEntry,
  updateDirectoryEntry
};
