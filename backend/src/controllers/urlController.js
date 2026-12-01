const Url = require('../models/Url');
const shortid = require('shortid');
const validUrl = require('valid-url');
const QRCode = require('qrcode');

const RESERVED_SLUGS = new Set([
  'api',
  'dashboard',
  'stats',
  'health',
  'assets',
  'favicon.ico',
  'favicon.svg',
  'robots.txt',
  'index.html',
]);
const CUSTOM_SLUG_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;

const normalizeIp = (rawIp) => {
  if (!rawIp) return 'unknown';
  const clean = String(rawIp).replace(/^::ffff:/, '').trim();
  if (clean === '::1') return '127.0.0.1';
  return clean || 'unknown';
};

const getClientIp = (req) => {
  const forwardedFor = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwardedFor === 'string' && forwardedFor.split(',')[0].trim()) ||
    req.analytics?.ip ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return normalizeIp(rawIp);
};

const getBaseUrl = (req) => {
  if (process.env.BASE_URL) {
    return process.env.BASE_URL.replace(/\/+$/, '');
  }
  const host = req.get('host');
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return 'http://localhost:3000';
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Create short URL (atomic via unique index on shortCode)
exports.createShortUrl = async (req, res) => {
  try {
    const { originalUrl, customSlug, title, description, expiresAt } = req.body;

    if (!originalUrl || typeof originalUrl !== 'string' || !validUrl.isWebUri(originalUrl.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid URL (including http:// or https://)',
      });
    }

    const normalizedUrl = originalUrl.trim();
    let parsedExpiresAt;
    if (expiresAt) {
      parsedExpiresAt = new Date(expiresAt);
      if (Number.isNaN(parsedExpiresAt.getTime()) || parsedExpiresAt <= new Date()) {
        return res.status(400).json({
          success: false,
          error: 'Expiration date must be a valid future date',
        });
      }
    }

    const trimmedSlug = customSlug ? String(customSlug).trim() : '';
    if (trimmedSlug) {
      if (!CUSTOM_SLUG_REGEX.test(trimmedSlug)) {
        return res.status(400).json({
          success: false,
          error: 'Custom slug must be 3-20 characters and contain only letters, numbers, hyphens, or underscores',
        });
      }
      if (RESERVED_SLUGS.has(trimmedSlug.toLowerCase())) {
        return res.status(400).json({
          success: false,
          error: 'This custom slug is reserved',
        });
      }
    }

    // Ensure unique indexes are built before concurrent writes
    await Url.init();

    const createdBy = getClientIp(req);
    let urlDoc = null;

    if (trimmedSlug) {
      try {
        urlDoc = await Url.create({
          originalUrl: normalizedUrl,
          shortCode: trimmedSlug,
          customSlug: true,
          title: title?.trim() || undefined,
          description: description?.trim() || undefined,
          expiresAt: parsedExpiresAt,
          createdBy,
        });
      } catch (err) {
        if (err.code === 11000) {
          return res.status(409).json({
            success: false,
            error: 'Custom slug already in use',
          });
        }
        throw err;
      }
    } else {
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = shortid.generate();
        try {
          urlDoc = await Url.create({
            originalUrl: normalizedUrl,
            shortCode: candidate,
            customSlug: false,
            title: title?.trim() || undefined,
            description: description?.trim() || undefined,
            expiresAt: parsedExpiresAt,
            createdBy,
          });
          break;
        } catch (err) {
          if (err.code !== 11000) throw err;
        }
      }

      if (!urlDoc) {
        return res.status(500).json({
          success: false,
          error: 'Unable to generate unique short code, please try again',
        });
      }
    }

    const baseUrl = getBaseUrl(req);
    const shortUrl = `${baseUrl}/${urlDoc.shortCode}`;
    const qrCode = await QRCode.toDataURL(shortUrl);

    return res.status(201).json({
      success: true,
      data: {
        _id: urlDoc._id,
        originalUrl: urlDoc.originalUrl,
        shortUrl,
        shortCode: urlDoc.shortCode,
        title: urlDoc.title,
        description: urlDoc.description,
        clicks: urlDoc.clicks,
        qrCode,
        createdAt: urlDoc.createdAt,
        expiresAt: urlDoc.expiresAt,
        isExpired: urlDoc.isExpired,
      },
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        error: Object.values(error.errors).map((e) => e.message).join(', '),
      });
    }
    console.error('Create URL error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
};



// Redirect to original URL
exports.redirectUrl = async (req, res) => {
  try {
    const { code } = req.params;

    const frontendUrl = (
      process.env.FRONTEND_URL || 'http://localhost:5173'
    ).replace(/\/+$/, '');

    const url = await Url.findByShortCode(code);

    // Handle invalid short URLs
    if (!url) {
      return res.redirect(302, `${frontendUrl}/404`);
    }

    // Handle expired URLs
    if (url.expiresAt && new Date() > url.expiresAt) {
      return res.redirect(302, `${frontendUrl}/link-expired`);
    }

    // Track click analytics
    await url.addClick(req.analytics);

    // Redirect to the original destination
    return res.redirect(url.originalUrl);

  } catch (error) {
    console.error('Redirect error:', error);

    return res.status(500).json({
      success: false,
      error: 'Server error',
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
        error: 'Short URL not found',
      });
    }

    const clicksByDate = {};
    const clicksByCountry = {};
    const clicksByDevice = {};
    const clicksByBrowser = {};
    const clicksByOS = {};
    const clicksByReferrer = {};

    url.clickData.forEach((click) => {
      const date = click.timestamp.toISOString().split('T')[0];
      clicksByDate[date] = (clicksByDate[date] || 0) + 1;

      const country = click.country || 'Unknown';
      clicksByCountry[country] = (clicksByCountry[country] || 0) + 1;

      const device = click.device || 'unknown';
      clicksByDevice[device] = (clicksByDevice[device] || 0) + 1;

      const browser = click.browser || 'Unknown';
      clicksByBrowser[browser] = (clicksByBrowser[browser] || 0) + 1;

      const os = click.os || 'Unknown';
      clicksByOS[os] = (clicksByOS[os] || 0) + 1;

      const ref = click.referrer || 'Direct';
      clicksByReferrer[ref] = (clicksByReferrer[ref] || 0) + 1;
    });

    const baseUrl = getBaseUrl(req);

    return res.json({
      success: true,
      data: {
        originalUrl: url.originalUrl,
        shortUrl: `${baseUrl}/${url.shortCode}`,
        shortCode: url.shortCode,
        title: url.title,
        description: url.description,
        totalClicks: url.clicks,
        createdAt: url.createdAt,
        expiresAt: url.expiresAt,
        isActive: url.isActive,
        isExpired: url.isExpired,
        clickData: url.clickData,
        analytics: {
          clicksByDate,
          clicksByCountry,
          clicksByDevice,
          clicksByBrowser,
          clicksByOS,
          clicksByReferrer,
          recentClicks: url.clickData.slice(-50).reverse(),
        },
      },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
};

// Get all URLs (for dashboard)
exports.getAllUrls = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const allowedSortFields = new Set(['createdAt', 'clicks', 'expiresAt']);
    const sortBy = allowedSortFields.has(req.query.sortBy) ? req.query.sortBy : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const filter = { createdBy: getClientIp(req) };
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { originalUrl: regex },
        { shortCode: regex },
        { title: regex },
        { description: regex },
      ];
    }

    const [urls, total] = await Promise.all([
      Url.find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .select('-clickData'),
      Url.countDocuments(filter),
    ]);

    const pages = Math.max(1, Math.ceil(total / limit));
    const baseUrl = getBaseUrl(req);
    const data = urls.map((doc) => {
      const obj = doc.toObject({ virtuals: true });
      obj.shortUrl = `${baseUrl}/${obj.shortCode}`;
      return obj;
    });

    return res.json({
      success: true,
      data,
      pagination: {
        page,
        current: page,
        limit,
        total,
        pages,
        hasNext: page < pages,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Get all URLs error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
};

// Delete URL
exports.deleteUrl = async (req, res) => {
  try {
    const { code } = req.params;

    const url = await Url.findOneAndDelete({
      shortCode: code,
      createdBy: getClientIp(req),
    });

    if (!url) {
      return res.status(404).json({
        success: false,
        error: 'Short URL not found',
      });
    }

    return res.json({ success: true, message: 'URL deleted successfully' });
  } catch (error) {
    console.error('Delete URL error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
};
