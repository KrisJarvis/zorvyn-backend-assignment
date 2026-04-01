const express = require('express');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/role');
const { validate, schemas } = require('../middleware/validate');
const {
  listTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require('../services/transactionService');

const router = express.Router();

router.use(authenticate);

// GET /api/transactions
router.get('/', requireRole('analyst'), (req, res, next) => {
  try {
    const result = listTransactions(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/transactions/:id
router.get('/:id', requireRole('analyst'), (req, res, next) => {
  try {
    const transaction = getTransactionById(req.params.id);
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

// POST /api/transactions
router.post('/', requireRole('admin'), validate(schemas.createTransaction), (req, res, next) => {
  try {
    const transaction = createTransaction(req.body, req.user.id);
    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
});

// PUT /api/transactions/:id
router.put('/:id', requireRole('admin'), validate(schemas.updateTransaction), (req, res, next) => {
  try {
    const transaction = updateTransaction(req.params.id, req.body);
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/transactions/:id  (soft delete)
router.delete('/:id', requireRole('admin'), (req, res, next) => {
  try {
    deleteTransaction(req.params.id);
    res.json({ message: 'Transaction deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
