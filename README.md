# URL Shortener with Analytics

A modern, full-featured URL shortener built with Node.js, Express, and MongoDB. Features real-time analytics, QR codes, custom slugs, and a beautiful responsive UI.

## Features

- 🚀 **Fast URL Shortening** - Create short links in milliseconds
- 📊 **Real-time Analytics** - Track clicks, geolocation, devices, browsers, referrers
- 🎨 **Custom Slugs** - Create memorable, branded short URLs
- 📱 **QR Codes** - Automatic QR code generation for every link
- 🔒 **Secure** - Rate limiting, helmet security, input validation
- 📱 **Responsive UI** - Works beautifully on desktop and mobile
- 🌙 **Dark Mode** - Automatic dark/light theme support
- 🔌 **REST API** - Programmatic access for developers
- 🐳 **Docker Ready** - Easy deployment with Docker Compose

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: MongoDB with Mongoose
- **Frontend**: EJS templates + Vanilla JS + Chart.js
- **Styling**: Custom CSS with CSS Custom Properties
- **Analytics**: geoip-lite + ua-parser-js

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB 6+
- npm or yarn

### Installation

```bash
# Clone the repository
cd url-shortener

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
# At minimum, set MONGODB_URI

# Start MongoDB (if not running)
# mongod

# Start development server
npm run dev

# Or start production server
npm start
```

Visit `http://localhost:3000` to use the application.

### Docker Deployment

```bash
# Build and start with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

## Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/urlshortener` |
| `BASE_URL` | Base URL for short links | `http://localhost:3000` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | `100` |

## API Endpoints

### Create Short URL
```bash
POST /api/shorten
Content-Type: application/json

{
  "originalUrl": "https://example.com/very/long/url",
  "customSlug": "my-link",      // optional
  "title": "My Link",           // optional
  "description": "Description", // optional
  "expiresAt": "2024-12-31"     // optional, ISO date
}
```

### Get Analytics
```bash
GET /api/stats/:code
```

### List Your URLs
```bash
GET /api/urls?page=1&limit=20
```

### Delete URL
```bash
DELETE /api/urls/:code
```

## Project Structure

```
url-shortener/
├── src/
│   ├── config/         # Configuration files
│   ├── controllers/    # Request handlers
│   ├── middleware/     # Custom middleware
│   ├── models/         # Mongoose models
│   ├── routes/         # Express routes
│   ├── views/          # EJS templates
│   │   └── partials/   # Reusable template parts
│   ├── public/         # Static assets
│   │   ├── css/        # Stylesheets
│   │   └── js/         # Client-side JavaScript
│   └── index.js        # Application entry point
├── package.json
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Analytics Tracked

- **Clicks** - Total and over time
- **Geolocation** - Country, city
- **Devices** - Desktop, mobile, tablet
- **Browsers** - Chrome, Firefox, Safari, etc.
- **Operating Systems** - Windows, macOS, Linux, iOS, Android
- **Referrers** - Where traffic came from
- **Timestamps** - When each click occurred

## Screenshots

### Home Page
Clean, focused interface for creating short links.

### Dashboard
Manage all your links with pagination, search, and quick actions.

### Analytics
Beautiful charts showing clicks over time, geographic distribution, device breakdown, and more.

## Development

```bash
# Run in development mode with auto-reload
npm run dev

# Run tests
npm test

# Lint code
npm run lint
```

## Production Deployment

1. Set `NODE_ENV=production`
2. Use a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start src/index.js --name url-shortener
   ```
3. Set up reverse proxy (nginx) with SSL
4. Configure MongoDB with authentication
5. Set up monitoring and logging

## License

MIT License - feel free to use for personal or commercial projects.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## Support

For issues and feature requests, please use the GitHub issue tracker.