const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { handleVoiceCommand } = require('../controllers/voiceController');

router.post('/parse', requireAuth, handleVoiceCommand);

module.exports = router;
