const mongoose = require('mongoose');

const herdSchema = new mongoose.Schema(
  {
    herdCode: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    herderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    village: { type: String, trim: true, default: '', index: true },
    district: { type: String, trim: true, default: '', index: true },
    state: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Herd', herdSchema);
