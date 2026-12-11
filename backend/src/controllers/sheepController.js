const Sheep = require('../models/Sheep');

async function getSheepById(req, res, next) {
  try {
    const { id } = req.params;
    const sheep = await Sheep.findById(id);
    if (!sheep) return res.status(404).json({ success: false, message: 'Sheep not found' });

    const isOwner = sheep.createdBy.toString() === req.user.id;
    const isAccessibleVet =
      req.user.role === 'veterinarian' &&
      sheep.accessibleVeterinarians.some((v) => v.toString() === req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAccessibleVet && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Forbidden: no access to this animal record' });
    }

    return res.json({ success: true, sheep });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSheepById };
