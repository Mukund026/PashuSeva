const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { getSheepById } = require('../controllers/sheepController');

router.get('/:id', requireAuth, getSheepById);

module.exports = router;
