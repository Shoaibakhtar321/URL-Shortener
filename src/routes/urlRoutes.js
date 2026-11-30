const express = require('express');
const router = express.Router();
const urlController = require('../controllers/urlController');
const analyticsMiddleware = require('../middleware/analytics');

// Apply analytics middleware to all routes
router.use(analyticsMiddleware);

// API Routes
router.post('/api/shorten', urlController.createShortUrl);
router.get('/api/urls', urlController.getAllUrls);
router.get('/api/stats/:code', urlController.getUrlStats);
router.delete('/api/urls/:code', urlController.deleteUrl);

// Web Routes (Frontend)
router.get('/', (req, res) => {
  res.render('index', { baseUrl: process.env.BASE_URL });
});

router.get('/dashboard', (req, res) => {
  res.render('dashboard', { baseUrl: process.env.BASE_URL });
});

router.get('/stats/:code', (req, res) => {
  res.render('stats', { code: req.params.code, baseUrl: process.env.BASE_URL });
});

// Redirect route (must be last to catch all short codes)
router.get('/:code', urlController.redirectUrl);

module.exports = router;