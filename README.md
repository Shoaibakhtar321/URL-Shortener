# MERN URL Shortener with Real-Time Analytics

A robust, production-ready full-stack **MERN (MongoDB, Express.js, React, Node.js)** application designed for high-performance URL shortening, instant redirection, advanced analytics tracking, and automated QR code generation.

---

## 🌟 Features

- **Smart URL Shortening:** Generate clean, concise short links with optional custom slugs/aliases.
- **Deep Analytics & Tracking:** Real-time collection and visualization of click data including:
  - Geographic data (Country / Region via `geoip-lite`)
  - Device types, operating systems, and browser breakdown (via `ua-parser-js`)
  - Click timestamps and trends over time (`Chart.js`)
- **QR Code Integration:** Automatically generate, view, and download custom QR codes for every shortened link.
- **Interactive Dashboard:** Manage, search, filter, sort, and paginate through your URLs with instant copying and analytics view dialogs.
- **RESTful API:** Fully documented backend API endpoints for seamless third-party or programmatic integrations.
- **Security & Reliability:** Secured with `Helmet`, CORS policies, rate limiting (`express-rate-limit`), and input validation.

---

## 🛠️ Tech Stack

### **Frontend (Client)**
- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS, PostCSS, Autoprefixer
- **UI Components & Icons:** Radix UI primitives, Lucide React, Sonner (toast notifications)
- **Data Fetching & State:** TanStack React Query v5
- **Routing & Visualization:** React Router DOM v6, Chart.js, react-chartjs-2, date-fns

### **Backend (Server)**
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database & ODM:** MongoDB with Mongoose
- **Utilities & Parsers:** `geoip-lite`, `ua-parser-js`, `qrcode`, `shortid`, `valid-url`
- **Security & Middleware:** `helmet`, `cors`, `express-rate-limit`, `dotenv`

---

## 📂 Project Structure

```text
url-shortener/
├── backend/                # Express API Server
│   ├── src/
│   │   ├── config/         # Database and app configurations
│   │   ├── controllers/    # Route controller logic
│   │   ├── models/         # Mongoose schemas (URL, Analytics)
│   │   ├── routes/         # API & redirect routes
│   │   └── index.js        # Express app entry point
│   ├── .env.example        # Environment variable template
│   └── package.json        # Backend dependencies & scripts
├── frontend/               # React + Vite Client Application
│   ├── src/
│   │   ├── components/     # Reusable UI & dashboard components
│   │   ├── pages/          # Main views (Home, Dashboard, Analytics)
│   │   ├── services/       # API client & fetch utilities
│   │   ├── App.jsx         # Root component & router setup
│   │   └── main.jsx        # Client entry point
│   └── package.json        # Frontend dependencies & scripts
└── package.json            # Root workspace scripts & concurrency runner
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check API server status |
| `POST` | `/api/shorten` | Create a new short URL (accepts `longUrl`, optional `customCode`) |
| `GET` | `/api/urls` | Retrieve paginated list of URLs (supports `page`, `limit`, `search`, `sortBy`, `sortOrder`) |
| `GET` | `/api/stats/:code` | Retrieve comprehensive click analytics and statistics for a short link |
| `DELETE` | `/api/urls/:code` | Delete an existing short URL and its associated analytics data |
| `GET` | `/:code` | Redirect to the original destination URL and log visitor metadata |

---

## 🚀 Getting Started & Local Development

### Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB** (Local instance or MongoDB Atlas connection string)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/url-shortener.git
   cd url-shortener
   ```

2. **Install root & backend dependencies:**
   ```bash
   npm install
   ```

3. **Install frontend dependencies:**
   ```bash
   npm --prefix frontend install
   ```

4. **Configure Environment Variables:**
   Create a `.env` file in the `backend/` directory based on `backend/.env.example`:
   ```env
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/url-shortener
   BASE_URL=http://localhost:3000
   ```

---

## 🏃 Running the Application

You can run both the backend server and frontend client concurrently from the root directory:

```bash
npm run dev:full
```

### Or run them individually:
- **Backend Development Server:**
  ```bash
  npm run dev
  ```
  *(Runs on `http://localhost:3000`)*

- **Frontend Development Server:**
  ```bash
  npm run frontend:dev
  ```
  *(Runs on Vite dev server, typically `http://localhost:5173`, with proxy configured to backend)*

---

## 📦 Building for Production

To build the React frontend for production deployment:

```bash
npm run build
```

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.
