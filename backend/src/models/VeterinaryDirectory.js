const mongoose = require('mongoose');

const veterinaryDirectorySchema = new mongoose.Schema(
  {
    veterinarianProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VeterinarianProfile',
      default: null,
      index: true
    },
    fullName: { type: String, required: true, trim: true },
    profilePhotoUrl: { type: String, default: '' },
    qualification: { type: String, required: true, trim: true },
    registrationNumber: { type: String, trim: true, default: '' },
    yearsExperience: { type: Number, min: 0, default: 0 },
    specialization: { type: String, trim: true, default: 'Livestock & Small Ruminants' },
    clinicName: { type: String, required: true, trim: true },
    clinicAddress: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true, index: true },
    taluka: { type: String, trim: true, default: '', index: true },
    district: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true, index: true },
    pinCode: { type: String, trim: true, default: '', index: true },
    phone: { type: String, required: true, trim: true },
    whatsappOptIn: { type: Boolean, default: false },
    workingHours: { type: String, default: '09:00 AM - 06:00 PM' },
    consultationAvailable: { type: Boolean, default: true },
    emergencyAvailable: { type: Boolean, default: false },
    practiceType: { type: String, enum: ['government', 'private'], default: 'private', index: true },
    facilityType: { type: String, enum: ['hospital', 'clinic', 'individual'], default: 'clinic', index: true },
    languagesSpoken: { type: [String], enum: ['en', 'hi', 'mr', 'kn'], default: ['en'] },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }
    },
    isVerified: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

veterinaryDirectorySchema.index({ location: '2dsphere' });
veterinaryDirectorySchema.index({ village: 'text', taluka: 'text', district: 'text', clinicName: 'text', fullName: 'text' });

module.exports = mongoose.model('VeterinaryDirectory', veterinaryDirectorySchema);
