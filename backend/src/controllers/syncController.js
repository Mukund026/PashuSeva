const Animal = require('../models/Animal');
const Herd = require('../models/Herd');
const Notification = require('../models/Notification');
const { validateAndResolveParents } = require('../services/lineageService');
const { logAudit } = require('../services/auditService');
const crypto = require('crypto');
const QRCode = require('qrcode');

async function processSyncBatch(req, res, next) {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const results = [];

    for (const item of items) {
      const { clientMutationId, type, payload = {} } = item;

      if (type === 'REGISTER_ANIMAL') {
        if (req.user.role !== 'herder') {
          results.push({ clientMutationId, status: 'forbidden', message: 'Only herders can register animals' });
          continue;
        }
        const clientRecordId = payload.clientRecordId || clientMutationId;
        const existing = await Animal.findOne({ ownerId: req.user.id, clientRecordId });
        if (existing) {
          results.push({ clientMutationId, status: 'synced', deduplicated: true, animal: existing });
          continue;
        }

        const herd = payload.herdId
          ? await Herd.findOne({ _id: payload.herdId, herderId: req.user.id })
          : await Herd.findOne({ herderId: req.user.id, isActive: true });

        if (!herd) {
          results.push({ clientMutationId, status: 'failed', message: 'Valid herd not found' });
          continue;
        }

        try {
          const parents = await validateAndResolveParents({
            childSpecies: payload.species || 'sheep',
            ownerId: req.user.id,
            motherRef: payload.motherId,
            fatherRef: payload.fatherId,
            motherUnknown: Boolean(payload.motherUnknown),
            fatherUnknown: Boolean(payload.fatherUnknown)
          });

          const prefix = payload.species === 'goat' ? 'GOT' : 'SHP';
          const animalCode = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          const qrToken = crypto.randomUUID();
          const qrCodeDataUrl = await QRCode.toDataURL(`/animal/${qrToken}`, { width: 300, margin: 2 });

          const selectedBreed = String(payload.breed || '').trim();

if (!selectedBreed) {
  throw new Error('Breed is required');
}

          const animal = await Animal.create({
            animalCode,
            qrToken,
            qrCodeDataUrl,
            herdId: herd._id,
            ownerId: req.user.id,
            createdBy: req.user.id,
            species: payload.species || 'sheep',
            name: String(payload.name || '').trim(),
            breed: selectedBreed,
            gender: payload.gender || 'female',
            dateOfBirth: payload.dateOfBirth ? new Date(payload.dateOfBirth) : null,
            estimatedBirthMonth: payload.estimatedBirthMonth || null,
            estimatedBirthYear: payload.estimatedBirthYear || null,
            motherId: parents.motherId,
            fatherId: parents.fatherId,
            motherUnknown: Boolean(payload.motherUnknown) || !parents.motherId,
            fatherUnknown: Boolean(payload.fatherUnknown) || !parents.fatherId,
            colour: Array.isArray(payload.colour)
  ? [...new Set(payload.colour.map(c => String(c).trim()).filter(Boolean))]
  : payload.colour
    ? [String(payload.colour).trim()]
    : ['White'],
            identifyingMarks: String(payload.identifyingMarks || '').trim(),
            acquisitionType: payload.acquisitionType || 'born_in_herd',
            clientRecordId
          });

          await logAudit({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: 'OFFLINE_ANIMAL_SYNCED',
            resourceType: 'Animal',
            resourceId: animal._id,
            req
          });

          results.push({ clientMutationId, status: 'synced', animal });
        } catch (err) {
          results.push({ clientMutationId, status: 'failed', message: err.message });
        }
        continue;
      }

      if (type === 'UPDATE_ANIMAL') {
        if (req.user.role !== 'herder') {
          results.push({ clientMutationId, status: 'forbidden', message: 'Only herders can modify animal registration' });
          continue;
        }
        const animal = await Animal.findOne({ _id: payload.animalId, ownerId: req.user.id });
        if (!animal) {
          results.push({ clientMutationId, status: 'failed', message: 'Animal not found or unauthorized' });
          continue;
        }
        if (payload.expectedVersion !== undefined && Number(payload.expectedVersion) !== animal.version) {
          await Notification.create({
            recipientId: req.user.id,
            animalId: animal._id,
            type: 'sync_conflict',
            title: `Sync conflict: ${animal.animalCode}`,
            message: 'Offline edits conflicted with newer server changes. Review before overwriting.'
          });
          results.push({
            clientMutationId,
            status: 'conflict',
            message: 'Version conflict detected; server record preserved',
            serverVersion: animal.version,
            serverAnimal: animal
          });
          continue;
        }

        const editable = ['name', 'breed', 'colour', 'identifyingMarks', 'weightKg'];
        const changes = {};
        for (const k of editable) {
          if (payload[k] !== undefined) {
            changes[k] = { from: animal[k], to: payload[k] };
            animal[k] = payload[k];
          }
        }
        if (Object.keys(changes).length > 0) {
          animal.registrationHistory.push({
            changedBy: req.user.id,
            changes,
            reason: 'Offline sync update'
          });
          animal.version += 1;
        }
        await animal.save();
        results.push({ clientMutationId, status: 'synced', animal });
        continue;
      }

      results.push({ clientMutationId, status: 'failed', message: `Unsupported sync type: ${type}` });
    }

    return res.json({ success: true, results });
  } catch (err) {
    return next(err);
  }
}

module.exports = { processSyncBatch };
