const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const config = require("./config/env");
const routes = require("./routes");

const app = express();

// ─── Security middleware ──────────────────────────────────────────────────────
app.use(helmet({
  // Allow QR images to be embedded
  contentSecurityPolicy: false,
}));

// ─── CORS ────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: [config.frontend.url, "http://localhost:3000", "http://localhost:5173"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// ─── Body parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Logging ─────────────────────────────────────────────────────────────────
if (config.nodeEnv !== "test") {
  app.use(morgan("dev"));
}

// ─── Health check ────────────────────────────────────────────────────────────
app.get("/health", async (req, res) => {
  const { query } = require("./database/pool");
  let dbOk = false;
  try {
    await query("SELECT 1");
    dbOk = true;
  } catch (_) {}

  res.json({
    status: "ok",
    database: dbOk ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
    version: "2.0.0",
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use("/api", routes);

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("[app] Unhandled error:", err.message);
  res.status(err.status || 500).json({
    error: config.nodeEnv === "production" ? "Internal server error" : err.message,
  });
});

module.exports = app;
