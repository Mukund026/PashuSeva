const mongoose = require('mongoose');

const veterinarianProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    qualification: { type: String, required: true, trim: true, maxlength: 160 },
    registrationNumber: { type: String, trim: true, default: '', maxlength: 80 },
    yearsExperience: { type: Number, min: 0, max: 80, default: 0 },
    specialization: { type: String, trim: true, default: 'Small Ruminants & Livestock Care', maxlength: 160 },
    clinicName: { type: String, required: true, trim: true, maxlength: 160 },
    clinicAddress: { type: String, required: true, trim: true, maxlength: 300 },
    village: { type: String, required: true, trim: true, index: true },
    taluka: { type: String, trim: true, default: '', index: true },
    district: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true, index: true },
    pinCode: { type: String, trim: true, default: '', index: true },
    contactNumber: { type: String, required: true, trim: true },
    workingHours: { type: String, trim: true, default: '09:00 AM - 06:00 PM' },
    consultationAvailable: { type: Boolean, default: true },
    practiceType: { type: String, enum: ['government', 'private'], default: 'private' },
    facilityType: { type: String, enum: ['hospital', 'clinic', 'individual'], default: 'clinic' },
    languagesSpoken: {
      type: [String],
      enum: ['en', 'hi', 'mr', 'kn'],
      default: ['en']
    },
    whatsappOptIn: { type: Boolean, default: false },
    emergencyAvailable: { type: Boolean, default: false },
    profilePhotoUrl: { type: String, default: '' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] } // [longitude, latitude]
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    verificationNotes: { type: String, default: '' }
  },
  { timestamps: true }
);

veterinarianProfileSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('VeterinarianProfile', veterinarianProfileSchema);
