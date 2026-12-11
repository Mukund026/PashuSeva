const mongoose = require('mongoose');

const sheepSchema = new mongoose.Schema(
  {
    sheepId: { type: String, required: true, unique: true, index: true },
    qrCode: { type: String, default: '' },
    age: { type: Number },
    medication: { type: String, default: '' },
    vaccination: { type: String, default: '' },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    accessibleVeterinarians: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sheep', sheepSchema);

