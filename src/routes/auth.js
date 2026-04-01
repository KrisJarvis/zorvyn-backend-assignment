const express = require('express');
const authenticate = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { register, login } = require('../services/authService');

const router = express.Router();

// POST /api/auth/register
router.post('/register', validate(schemas.register), async (req, res, next) => {
  try {
    const user = await register(req.body);
    res.status(201).json({ message: 'Account created', user });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', validate(schemas.login), async (req, res, next) => {
  try {
    const { token, user } = await login(req.body);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
