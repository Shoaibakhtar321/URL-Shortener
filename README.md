# URL Shortener

Public URL shortener with analytics and real-time tracking. Built with Node.js + Express, MongoDB, and React + Tailwind CSS for the frontend.

## Features

- **URL Shortening:** Create short, memorable links from any URL
- **Analytics:** Real-time tracking with GeoIP, device, browser, and OS data
- **QR Code Generation:** Automatic QR codes for each short link
- **Custom Slugs:** Brandable short codes
- **Dashboard:** Manage your links with sorting, search, and pagination
- **API Integration:** RESTful API for programmatic access

## Tech Stack

### Backend
- Node.js + Express
- MongoDB with Mongoose
- GeoIP-Lite, UA-Parser-JS, QRCode
- Helmet, CORS, Express-rate-limit

### Frontend
- React 18 + Vite
- Tailwind CSS
- Chart.js & react-chartjs-2 for analytics
- React Router DOM
- TanStack Query
- Lucide React & Sonner

## API Endpoints

### Health Check
- `GET /api/health`

### URL Management
- `POST /api/shorten` — Create a new short URL
- `GET /api/urls` — List created URLs (supports `page`, `limit`, `search`, `sortBy`, `sortOrder`)
- `GET /api/stats/:code` — Get analytics and click data for a short URL
- `DELETE /api/urls/:code` — Delete a short URL
- `GET /:code` — Redirect to original destination URL

## Local Development

1. Install root & backend dependencies:
```bash
npm install
```

2. Install frontend dependencies:
```bash
npm --prefix frontend install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration (MONGODB_URI, PORT, BASE_URL)
```

4. Run both backend and frontend concurrently:
```bash
npm run dev:full
```

Or run them individually:
- Backend dev server: `npm run dev` (runs on `http://localhost:3000`)
- Frontend dev server: `npm run frontend:dev` (runs on Vite dev server with proxy to backend)

5. Build frontend for production:
```bash
npm run build
```

## License

MIT License.
