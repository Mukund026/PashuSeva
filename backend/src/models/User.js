
const mongoose = require('mongoose');

const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr', 'kn'];
const USER_ROLES = ['herder', 'veterinarian', 'admin'];

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },

    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
      default: undefined
    },

    password: {
      type: String,
      required: true,
      select: false
    },

    // Google account identifier from Google's verified ID token
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined
    },

    authProviders: {
      type: [{
        type: String,
        enum: ['password', 'google']
      }],
      default: ['password']
    },

    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      immutable: true
    },

    village: { type: String, trim: true, default: '', index: true },
    district: { type: String, trim: true, default: '', index: true },
    state: { type: String, trim: true, default: '' },

    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en'
    },

    isActive: { type: Boolean, default: true },

    grantedAccess: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id,
    _id: this._id,
    fullName: this.fullName,
    name: this.fullName,
    phone: this.phone,
    mobileNumber: this.phone,
    email: this.email || null,
    role: this.role,
    village: this.village,
    district: this.district,
    state: this.state,
    preferredLanguage: this.preferredLanguage,
    isActive: this.isActive,
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('User', userSchema);
module.exports.SUPPORTED_LANGUAGES = SUPPORTED_LANGUAGES;
module.exports.USER_ROLES = USER_ROLES;
