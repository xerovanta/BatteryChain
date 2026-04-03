require("dotenv").config();

const config = {
  port: parseInt(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",

  db: {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || "batterychain_v2",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || "change_this_access_secret",
    refreshSecret: process.env.JWT_REFRESH_SECRET || "change_this_refresh_secret",
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || "15m",
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || "7d",
  },

  blockchain: {
    rpcUrl: process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545",
    contractAddress: process.env.BATTERYCHAIN_CONTRACT_ADDRESS || "",
    adminPrivateKey:
      process.env.ADMIN_PRIVATE_KEY ||
      "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    encryptionKey: process.env.WALLET_ENCRYPTION_KEY || "batterychain_aes_key_32_chars!!",
  },

  frontend: {
    url: process.env.FRONTEND_URL || "http://localhost:5173",
  },
};

// Auto-load contract address from deployment.json if not in env
if (!config.blockchain.contractAddress) {
  const path = require("path");
  const fs = require("fs");
  const depPath = path.join(__dirname, "deployment.json");
  if (fs.existsSync(depPath)) {
    try {
      const dep = JSON.parse(fs.readFileSync(depPath, "utf8"));
      config.blockchain.contractAddress = dep.contractAddress || "";
      console.log(`[config] Loaded contract address from deployment.json: ${config.blockchain.contractAddress}`);
    } catch (e) {
      console.warn("[config] Could not read deployment.json:", e.message);
    }
  }
}

module.exports = config;
