const Sheep = require('../models/Sheep');
const User = require('../models/User');

async function getSharedSheep(req, res, next) {
  try {
    const vetId = req.user.id;

    const sheep = await Sheep.find({ accessibleVeterinarians: vetId })
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });

    const result = sheep.map((s) => ({
      _id: s._id,
      sheepId: s.sheepId,
      qrCode: s.qrCode,
      age: s.age,
      medication: s.medication,
      vaccination: s.vaccination,
      createdAt: s.createdAt,
      ownerHerderName: s.createdBy?.name || null
    }));

    return res.json({ success: true, sheep: result });
  } catch (err) {
    next(err);
  }
}

async function updateSheep(req, res, next) {
  try {
    const vetId = req.user.id;
    const { id } = req.params;
    const { medication, vaccination, age } = req.body;

    if (age !== undefined) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: veterinarians cannot modify herder-owned registration fields (age)'
      });
    }

    const sheep = await Sheep.findById(id);
    if (!sheep) return res.status(404).json({ success: false, message: 'Sheep not found' });

    const hasAccess = sheep.accessibleVeterinarians.some((v) => v.toString() === vetId);
    if (!hasAccess) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    if (medication !== undefined) sheep.medication = medication;
    if (vaccination !== undefined) sheep.vaccination = vaccination;

    await sheep.save();

    return res.json({ success: true, sheep });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSharedSheep, updateSheep };

