const geoip = require('geoip-lite');
const UAParser = require('ua-parser-js');

const normalizeDeviceType = (rawType) => {
  if (!rawType) return 'desktop';
  const lower = String(rawType).toLowerCase();
  if (lower === 'mobile') return 'mobile';
  if (lower === 'tablet') return 'tablet';
  if (lower === 'desktop') return 'desktop';
  return 'unknown';
};

const normalizeIp = (rawIp) => {
  if (!rawIp) return 'unknown';
  const clean = String(rawIp).replace(/^::ffff:/, '').trim();
  if (clean === '::1') return '127.0.0.1';
  return clean || 'unknown';
};

const analyticsMiddleware = (req, res, next) => {
  try {
    const forwardedFor = req.headers['x-forwarded-for'];
    const rawIp =
      (typeof forwardedFor === 'string' && forwardedFor.split(',')[0].trim()) ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const ip = normalizeIp(rawIp);

    const userAgent = req.headers['user-agent'] || '';
    const referrer = req.headers.referer || req.headers.referrer || 'Direct';

    let geo = null;
    if (ip !== 'unknown' && ip !== '127.0.0.1') {
      try {
        geo = geoip.lookup(ip);
      } catch {
        geo = null;
      }
    }
    const country = geo?.country || 'Unknown';
    const city = geo?.city || 'Unknown';

    let device = 'desktop';
    let browser = 'Unknown';
    let os = 'Unknown';

    try {
      const parser = new UAParser(userAgent);
      device = normalizeDeviceType(parser.getDevice().type);
      browser = parser.getBrowser().name || 'Unknown';
      os = parser.getOS().name || 'Unknown';
    } catch {
      // fallback to defaults
    }

    req.analytics = {
      ip,
      userAgent,
      referrer,
      country,
      city,
      device,
      browser,
      os,
    };
  } catch (error) {
    req.analytics = {
      ip: 'unknown',
      userAgent: '',
      referrer: 'Direct',
      country: 'Unknown',
      city: 'Unknown',
      device: 'desktop',
      browser: 'Unknown',
      os: 'Unknown',
    };
  }

  next();
};

module.exports = analyticsMiddleware;
