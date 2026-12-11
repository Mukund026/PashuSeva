const mongoose = require('mongoose');

const diseaseRecordSchema = new mongoose.Schema(
  {
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    veterinarianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    symptoms: { type: [String], default: [] },
    examinationResults: { type: String, trim: true, default: '', maxlength: 1500 },
    diagnosis: { type: String, required: true, trim: true, maxlength: 250, index: true },
    treatment: { type: String, trim: true, default: '', maxlength: 1000 },
    prescribedMedication: { type: String, trim: true, default: '', maxlength: 500 },
    treatmentStartDate: { type: Date, default: Date.now, index: true },
    treatmentEndDate: { type: Date, default: null },
    followUpDate: { type: Date, default: null, index: true },
    status: {
      type: String,
      enum: ['sick', 'under_treatment', 'recovered'],
      default: 'sick',
      index: true
    },
    isRecurring: { type: Boolean, default: false, index: true },
    urgentAttentionRequired: { type: Boolean, default: false, index: true },
    recoveryDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    correctionOf: { type: mongoose.Schema.Types.ObjectId, ref: 'DiseaseRecord', default: null }
  },
  { timestamps: true }
);

diseaseRecordSchema.index({ animalId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('DiseaseRecord', diseaseRecordSchema);
