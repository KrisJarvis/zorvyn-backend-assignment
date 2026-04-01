const express = require('express');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/role');
const { validate, schemas } = require('../middleware/validate');
const { listUsers, getUserById, createUser, updateUser, setUserStatus, deleteUser } = require('../services/userService');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

// GET /api/users
router.get('/', (req, res, next) => {
  try {
    const result = listUsers(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id
router.get('/:id', (req, res, next) => {
  try {
    const user = getUserById(req.params.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// POST /api/users
router.post('/', validate(schemas.createUser), async (req, res, next) => {
  try {
    const user = await createUser(req.body);
    res.status(201).json({ message: 'User created', user });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id
router.put('/:id', validate(schemas.updateUser), async (req, res, next) => {
  try {
    const user = await updateUser(req.params.id, req.body, req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id/status
router.patch('/:id/status', (req, res, next) => {
  try {
    const user = setUserStatus(req.params.id, req.body.status, req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/:id  (soft delete)
router.delete('/:id', (req, res, next) => {
  try {
    deleteUser(req.params.id, req.user.id);
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
