const express = require('express');
const urlController = require('../controllers/urlController');
const analyticsMiddleware = require('../middleware/analytics');

const apiRouter = express.Router();

// Health check
apiRouter.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok' });
});

// API Routes
apiRouter.post('/shorten', urlController.createShortUrl);
apiRouter.get('/urls', urlController.getAllUrls);
apiRouter.get('/stats/:code', urlController.getUrlStats);
apiRouter.delete('/urls/:code', urlController.deleteUrl);

// Redirect router (mounted at root after SPA/static routes)
const redirectRouter = express.Router();
redirectRouter.get('/:code', analyticsMiddleware, urlController.redirectUrl);

module.exports = {
  apiRouter,
  redirectRouter,
};
