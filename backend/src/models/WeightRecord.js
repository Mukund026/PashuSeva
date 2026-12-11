const mongoose = require('mongoose');

const weightRecordSchema = new mongoose.Schema(
  {
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    weightKg: { type: Number, required: true, min: 0.1, max: 300 },
    recordedAt: { type: Date, default: Date.now, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recordedByRole: { type: String, enum: ['herder', 'veterinarian', 'admin'], required: true },
    notes: { type: String, trim: true, default: '', maxlength: 300 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('WeightRecord', weightRecordSchema);
