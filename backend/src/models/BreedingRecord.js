const mongoose = require('mongoose');

const breedingRecordSchema = new mongoose.Schema(
  {
    herdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Herd', required: true, index: true },
    femaleAnimalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    maleAnimalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Animal', default: null },
    matingDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('BreedingRecord', breedingRecordSchema);
