require("dotenv").config();
const app = require("./app");
const config = require("./config/env");
const { pool } = require("./database/pool");
const { startSync } = require("./services/syncService");

const PORT = config.port;

async function startServer() {
  console.log("╔════════════════════════════════════════╗");
  console.log("║      BatteryChain v2 — Backend         ║");
  console.log("╚════════════════════════════════════════╝");

  // Test DB connection
  try {
    await pool.query("SELECT 1");
    console.log("✅ PostgreSQL connected");
  } catch (error) {
    console.error("❌ PostgreSQL connection failed:", error.message);
    console.error("   Please check DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in .env");
    process.exit(1);
  }

  // Start blockchain sync (non-fatal if blockchain not available)
  try {
    await startSync();
  } catch (e) {
    console.warn("⚠️  Blockchain sync not started:", e.message);
    console.warn("   Run Hardhat node and deploy contract, then restart");
  }

  app.listen(PORT, () => {
    console.log(`\n🚀 BatteryChain API running at: http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/health`);
    console.log(`   Environment: ${config.nodeEnv}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
