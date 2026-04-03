/**
 * Database migration runner
 * Run: node database/migrate.js
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || "batterychain_v2",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
});

async function migrate() {
  console.log("Running BatteryChain v2 database migrations...\n");

  const migrationFile = path.join(__dirname, "migrations", "001_init.sql");
  const sql = fs.readFileSync(migrationFile, "utf8");

  try {
    await pool.query(sql);
    console.log("✅ Migration 001_init.sql completed successfully");
    console.log("\n✅ Database is ready!");
    console.log("   Admin login: admin@batterychain.com / Admin@123");
  } catch (error) {
    console.error("❌ Migration failed:", error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
