const mongoose = require('mongoose');

const vaccinationSchema = new mongoose.Schema(
  {
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    veterinarianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vaccineName: { type: String, required: true, trim: true, maxlength: 160 },
    vaccinationDate: { type: Date, required: true, default: Date.now, index: true },
    dosage: { type: String, required: true, trim: true, maxlength: 80 },
    batchNumber: { type: String, trim: true, default: '', maxlength: 80 },
    nextVaccinationDate: { type: Date, default: null, index: true },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    correctionOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Vaccination', default: null }
  },
  { timestamps: true }
);

vaccinationSchema.index({ animalId: 1, vaccinationDate: -1 });

module.exports = mongoose.model('Vaccination', vaccinationSchema);
