const router = require('express').Router();

const {
  register,
  login,
  googlePreview,
  googleLogin,
  googleRegister,
  getMe,
  updateMe
} = require('../controllers/authController');

const {
  requireAuth,
  forbidRoleMutation
} = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);

// Google authentication
router.post('/google/preview', googlePreview);
router.post('/google/login', googleLogin);
router.post('/google/register', googleRegister);

router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, forbidRoleMutation, updateMe);
router.patch('/language', requireAuth, forbidRoleMutation, updateMe);

module.exports = router;