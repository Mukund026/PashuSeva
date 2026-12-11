const mongoose = require('mongoose');
const crypto = require('crypto');

const ANIMAL_SPECIES = ['sheep', 'goat'];
const ANIMAL_GENDERS = ['male', 'female'];
const ACQUISITION_TYPES = ['born_in_herd', 'purchased'];
const LIFECYCLE_STATUSES = ['active', 'sold', 'deceased'];

const registrationChangeSchema = new mongoose.Schema(
  {
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now },
    changes: { type: mongoose.Schema.Types.Mixed, required: true },
    reason: { type: String, trim: true, default: '' }
  },
  { _id: true }
);

const animalSchema = new mongoose.Schema(
  {
    animalCode: { type: String, required: true, unique: true, index: true },
    qrToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => crypto.randomUUID()
    },
    qrCodeDataUrl: { type: String, default: '' },
    herdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Herd', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    species: { type: String, enum: ANIMAL_SPECIES, required: true, index: true },
    name: { type: String, trim: true, default: '', maxlength: 100 },
    breed: {
  type: String,
  required: true,
  trim: true
},
    gender: { type: String, enum: ANIMAL_GENDERS, required: true },

    dateOfBirth: { type: Date, default: null },
    estimatedBirthMonth: { type: Number, min: 1, max: 12, default: null },
    estimatedBirthYear: { type: Number, min: 1990, max: 2100, default: null },

    motherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', default: null, index: true },
    fatherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', default: null, index: true },
    motherUnknown: { type: Boolean, default: false },
    fatherUnknown: { type: Boolean, default: false },

    weightKg: { type: Number, min: 0, max: 300, default: null },
    colour: { type: [String], required: true, default:[] },
    identifyingMarks: { type: String, trim: true, default: '', maxlength: 250 },
    photoUrl: { type: String, default: '' },

    acquisitionType: { type: String, enum: ACQUISITION_TYPES, required: true, default: 'born_in_herd' },
    registrationDate: { type: Date, default: Date.now },
    lifecycleStatus: { type: String, enum: LIFECYCLE_STATUSES, default: 'active', index: true },

    accessibleVeterinarians: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    registrationHistory: { type: [registrationChangeSchema], default: [] },

    // Offline sync tracking
    clientRecordId: { type: String, trim: true, default: undefined, sparse: true },
    version: { type: Number, default: 1 }
  },
  { timestamps: true }
);

animalSchema.index({ ownerId: 1, lifecycleStatus: 1, species: 1 });
animalSchema.index({ herdId: 1, animalCode: 1 });

module.exports = mongoose.model('Animal', animalSchema);
module.exports.ANIMAL_SPECIES = ANIMAL_SPECIES;
module.exports.ANIMAL_GENDERS = ANIMAL_GENDERS;
module.exports.ACQUISITION_TYPES = ACQUISITION_TYPES;
module.exports.LIFECYCLE_STATUSES = LIFECYCLE_STATUSES;
