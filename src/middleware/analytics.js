const geoip = require('geoip-lite');
const UAParser = require('ua-parser-js');

const analyticsMiddleware = (req, res, next) => {
  // Extract client info
  const ip = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'] || 'unknown';
  const userAgent = req.headers['user-agent'] || '';
  const referrer = req.headers.referer || req.headers.referrer || 'Direct';

  // Parse geoip
  const geo = geoip.lookup(ip);
  const country = geo ? geo.country : 'Unknown';
  const city = geo ? geo.city : 'Unknown';

  // Parse user agent
  const parser = new UAParser(userAgent);
  const device = parser.getDevice().type || 'desktop';
  const browser = parser.getBrowser().name || 'Unknown';
  const os = parser.getOS().name || 'Unknown';

  // Attach to request for use in controllers
  req.analytics = {
    ip,
    userAgent,
    referrer,
    country,
    city,
    device: device === 'mobile' ? 'mobile' : device === 'tablet' ? 'tablet' : 'desktop',
    browser,
    os,
  };

  next();
};

module.exports = analyticsMiddleware;