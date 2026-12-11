const mongoose = require('mongoose');

const veterinaryRecordSchema = new mongoose.Schema(
  {
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    veterinarianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    visitDate: { type: Date, required: true, default: Date.now, index: true },
    recordType: {
      type: String,
      enum: ['checkup', 'vaccination', 'disease', 'pregnancy', 'followup', 'emergency', 'recovery'],
      required: true
    },
    examinationNotes: { type: String, trim: true, default: '', maxlength: 1500 },
    urgentAttentionRequired: { type: Boolean, default: false, index: true },
    followUpDate: { type: Date, default: null, index: true },
    followUpCompleted: { type: Boolean, default: false },
    correctionOf: { type: mongoose.Schema.Types.ObjectId, ref: 'VeterinaryRecord', default: null }
  },
  { timestamps: true }
);

veterinaryRecordSchema.index({ animalId: 1, visitDate: -1 });

module.exports = mongoose.model('VeterinaryRecord', veterinaryRecordSchema);
