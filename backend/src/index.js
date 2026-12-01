const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

if (process.env.DNS_SERVERS) {
  const dns = require("dns");
  dns.setServers(process.env.DNS_SERVERS.split(",").map((s) => s.trim()));
}
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/database");
const { apiRouter, redirectRouter } = require("./routes/urlRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

// Connect to MongoDB (unless running unit tests with in-memory DB)
if (process.env.NODE_ENV !== "test") {
  connectDB(); 
}

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
  }),
);

// CORS
app.use(cors());

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  message: {
    success: false,
    error: "Too many requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", limiter);

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// API routes
app.use("/api", apiRouter);

// 404 handler for API
app.use("/api/*", (req, res) => {
  res.status(404).json({ success: false, error: "API endpoint not found" });
});

// Serve React frontend in production
if (process.env.NODE_ENV === "production") {
  const frontendPath = path.join(__dirname, "../frontend/dist");
  const indexHtml = path.join(frontendPath, "index.html");

  app.use(express.static(frontendPath));

  // Explicit SPA routes before /:code redirect
  app.get(["/", "/dashboard", "/stats/:code"], (req, res) => {
    res.sendFile(indexHtml);
  });

  // Short URL redirect
  app.use("/", redirectRouter);

  // Catch-all fallback to SPA
  app.get("*", (req, res) => {
    res.sendFile(indexHtml);
  });
} else {
  app.get("/", (req, res) => {
    res.json({
      message: "URL Shortener API",
      version: "1.0.0",
      frontend: 'Run "npm run frontend:dev" for the React dev server',
      endpoints: {
        "GET /api/health": "Health check",
        "POST /api/shorten": "Create a short URL",
        "GET /api/stats/:code": "Get analytics for a short URL",
        "GET /api/urls": "List all URLs (with pagination, search, sort)",
        "DELETE /api/urls/:code": "Delete a short URL",
        "GET /:code": "Redirect to original URL",
      },
    });
  });

  // Short URL redirect in development
  app.use("/", redirectRouter);
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === "production" ? "Server error" : err.message,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(
      `Base URL: ${process.env.BASE_URL || `http://localhost:${PORT}`}`,
    );
  });
}

module.exports = app;
