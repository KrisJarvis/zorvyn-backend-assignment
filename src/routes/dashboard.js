const express = require('express');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/role');
const { getSummary, getRecentTransactions, getCategoryBreakdown, getTrends } = require('../services/dashboardService');

const router = express.Router();

router.use(authenticate, requireRole('viewer'));

// GET /api/dashboard/summary
router.get('/summary', (req, res, next) => {
  try {
    res.json(getSummary());
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/recent?limit=10
router.get('/recent', (req, res, next) => {
  try {
    const transactions = getRecentTransactions(req.query.limit);
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/by-category?type=expense
router.get('/by-category', requireRole('analyst'), (req, res, next) => {
  try {
    const breakdown = getCategoryBreakdown(req.query.type);
    res.json({ breakdown });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/trends?period=monthly&year=2024
router.get('/trends', requireRole('analyst'), (req, res, next) => {
  try {
    const { period = 'monthly', year } = req.query;
    const trends = getTrends(period, year);
    res.json({ period, trends });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
