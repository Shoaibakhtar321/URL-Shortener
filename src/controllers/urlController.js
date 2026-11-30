const Url = require('../models/Url');
const shortid = require('shortid');
const validUrl = require('valid-url');
const QRCode = require('qrcode');

// Generate a unique short code
const generateShortCode = async (customCode = null) => {
  if (customCode) {
    const existing = await Url.findOne({ shortCode: customCode });
    if (existing) {
      throw new Error('Custom slug already in use');
    }
    return customCode;
  }

  let code;
  let exists = true;
  let attempts = 0;

  while (exists && attempts < 10) {
    code = shortid.generate();
    exists = await Url.exists({ shortCode: code });
    attempts++;
  }

  if (exists) {
    throw new Error('Unable to generate unique short code');
  }

  return code;
};

// Create short URL
exports.createShortUrl = async (req, res) => {
  try {
    const { originalUrl, customSlug, title, description, expiresAt } = req.body;

    // Validate URL
    if (!originalUrl || !validUrl.isUri(originalUrl)) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid URL (including http:// or https://)'
      });
    }

    // Generate short code
    const shortCode = await generateShortCode(customSlug);

    // Create URL document
    const url = new Url({
      originalUrl,
      shortCode,
      customSlug: !!customSlug,
      title,
      description,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      createdBy: req.analytics?.ip || req.ip,
    });

    await url.save();

    // Generate QR code
    const qrCode = await QRCode.toDataURL(`${process.env.BASE_URL}/${shortCode}`);

    res.status(201).json({
      success: true,
      data: {
        originalUrl: url.originalUrl,
        shortUrl: url.shortUrl,
        shortCode: url.shortCode,
        title: url.title,
        description: url.description,
        clicks: url.clicks,
        qrCode,
        createdAt: url.createdAt,
        expiresAt: url.expiresAt,
      },
    });
  } catch (error) {
    console.error('Create URL error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Server error'
    });
  }
};

// Redirect to original URL
exports.redirectUrl = async (req, res) => {
  try {
    const { code } = req.params;

    const url = await Url.findByShortCode(code);

    if (!url) {
      return res.status(404).render('404', {
        code,
        baseUrl: process.env.BASE_URL
      });
    }

    // Check if expired
    if (url.expiresAt && new Date() > url.expiresAt) {
      return res.status(410).render('expired', {
        code,
        baseUrl: process.env.BASE_URL
      });
    }

    // Add click data
    await url.addClick(req.analytics);

    // Redirect
    res.redirect(url.originalUrl);
  } catch (error) {
    console.error('Redirect error:', error);
    res.status(500).render('error', {
      error: 'Server error',
      baseUrl: process.env.BASE_URL
    });
  }
};

// Get URL stats
exports.getUrlStats = async (req, res) => {
  try {
    const { code } = req.params;

    const url = await Url.findOne({ shortCode: code });

    if (!url) {
      return res.status(404).json({
        success: false,
        error: 'Short URL not found'
      });
    }

    // Aggregate analytics
    const clicksByDate = {};
    const clicksByCountry = {};
    const clicksByDevice = {};
    const clicksByBrowser = {};
    const clicksByReferrer = {};

    url.clickData.forEach(click => {
      // By date
      const date = click.timestamp.toISOString().split('T')[0];
      clicksByDate[date] = (clicksByDate[date] || 0) + 1;

      // By country
      clicksByCountry[click.country] = (clicksByCountry[click.country] || 0) + 1;

      // By device
      clicksByDevice[click.device] = (clicksByDevice[click.device] || 0) + 1;

      // By browser
      clicksByBrowser[click.browser] = (clicksByBrowser[click.browser] || 0) + 1;

      // By referrer
      const ref = click.referrer || 'Direct';
      clicksByReferrer[ref] = (clicksByReferrer[ref] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        originalUrl: url.originalUrl,
        shortUrl: url.shortUrl,
        shortCode: url.shortCode,
        title: url.title,
        description: url.description,
        totalClicks: url.clicks,
        createdAt: url.createdAt,
        expiresAt: url.expiresAt,
        isActive: url.isActive,
        analytics: {
          clicksByDate,
          clicksByCountry,
          clicksByDevice,
          clicksByBrowser,
          clicksByReferrer,
          recentClicks: url.clickData.slice(-50).reverse(),
        },
      },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

// Get all URLs (for dashboard)
exports.getAllUrls = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const urls = await Url.find({ createdBy: req.analytics?.ip || req.ip })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-clickData');

    const total = await Url.countDocuments({ createdBy: req.analytics?.ip || req.ip });

    res.json({
      success: true,
      data: urls,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get all URLs error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

// Delete URL
exports.deleteUrl = async (req, res) => {
  try {
    const { code } = req.params;

    const url = await Url.findOneAndDelete({
      shortCode: code,
      createdBy: req.analytics?.ip || req.ip
    });

    if (!url) {
      return res.status(404).json({
        success: false,
        error: 'Short URL not found'
      });
    }

    res.json({ success: true, message: 'URL deleted successfully' });
  } catch (error) {
    console.error('Delete URL error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};