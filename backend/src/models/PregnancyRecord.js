const mongoose = require('mongoose');

const pregnancyRecordSchema = new mongoose.Schema(
  {
    animalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    veterinarianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['suspected', 'confirmed', 'delivered', 'terminated'],
      required: true,
      index: true
    },
    examinationDate: { type: Date, required: true, default: Date.now, index: true },
    estimatedConceptionDate: { type: Date, default: null },
    estimatedDeliveryDate: { type: Date, default: null },
    observations: { type: String, trim: true, default: '', maxlength: 1500 },
    outcomeNotes: { type: String, trim: true, default: '', maxlength: 1000 },
    deliveryDate: { type: Date, default: null },
    offspringCount: { type: Number, min: 0, max: 10, default: null },
    correctionOf: { type: mongoose.Schema.Types.ObjectId, ref: 'PregnancyRecord', default: null }
  },
  { timestamps: true }
);

pregnancyRecordSchema.index({ animalId: 1, examinationDate: -1 });

module.exports = mongoose.model('PregnancyRecord', pregnancyRecordSchema);
