const express = require('express');
const router = express.Router();
const { login, me } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/authMiddleware');

// POST /api/auth/login
router.post('/login', login);

// GET /api/auth/me  (protected - verify token is still valid)
router.get('/me', authenticateToken, me);

module.exports = router;
