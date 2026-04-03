const jwt = require("jsonwebtoken");
const config = require("../config/env");
const { query } = require("../database/pool");

/**
 * Verify JWT access token and attach user to req.user
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const token = authHeader.substring(7);
    let decoded;

    try {
      decoded = jwt.verify(token, config.jwt.accessSecret);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return res.status(401).json({ error: "Token expired", code: "TOKEN_EXPIRED" });
      }
      return res.status(401).json({ error: "Invalid token" });
    }

    // Fetch fresh user from DB (catches revoked/rejected users)
    const result = await query(
      `SELECT id, name, email, role, status, wallet_address, organization_name
       FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "User not found" });
    }

    const user = result.rows[0];

    if (user.status !== "approved" && user.role !== "admin") {
      return res.status(403).json({ error: "Account not approved" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("[auth] Middleware error:", error.message);
    res.status(500).json({ error: "Authentication error" });
  }
}

/**
 * Verify refresh token
 */
async function verifyRefreshToken(token) {
  const crypto = require("crypto");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const result = await query(
    `SELECT rt.*, u.id as user_id, u.email, u.role, u.status
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1 AND rt.expires_at > NOW()`,
    [tokenHash]
  );

  if (result.rows.length === 0) {
    throw new Error("Invalid or expired refresh token");
  }

  return result.rows[0];
}

module.exports = { authenticate, verifyRefreshToken };
