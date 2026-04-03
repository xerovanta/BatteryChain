const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const config = require("../config/env");
const { query } = require("../database/pool");
const { verifyRefreshToken } = require("../middleware/authMiddleware");

// Helper: generate tokens
function generateAccessToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessExpiry }
  );
}

function generateRefreshToken() {
  return crypto.randomBytes(64).toString("hex");
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const { name, email, password, organizationName, phone, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: "Name, email, password, and role are required" });
    }

    const validRoles = ["manufacturer", "distributor", "dealer"];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: "Invalid role. Choose: manufacturer, distributor, or dealer" });
    }

    // Check duplicate
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO users (name, email, password_hash, role, status, organization_name, phone)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6)
       RETURNING id, name, email, role, status, organization_name, created_at`,
      [name, email.toLowerCase(), passwordHash, role, organizationName || null, phone || null]
    );

    res.status(201).json({
      message: "Registration successful. Your account is pending admin approval.",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("[authController] register error:", error.message);
    res.status(500).json({ error: "Registration failed" });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const result = await query(
      `SELECT id, name, email, password_hash, role, status, organization_name, wallet_address
       FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.status === "rejected") {
      return res.status(403).json({ error: "Your account has been rejected" });
    }

    if (user.status === "pending") {
      return res.status(403).json({
        error: "Your account is pending admin approval",
        code: "PENDING_APPROVAL",
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

    // Store refresh token
    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
      [user.id, refreshTokenHash]
    );

    // Set refresh token as httpOnly cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: config.nodeEnv === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        organizationName: user.organization_name,
      },
    });
  } catch (error) {
    console.error("[authController] login error:", error.message);
    res.status(500).json({ error: "Login failed" });
  }
}

// POST /api/auth/logout
async function logout(req, res) {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
      await query(`DELETE FROM refresh_tokens WHERE token_hash = $1`, [tokenHash]);
    }
    res.clearCookie("refreshToken");
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("[authController] logout error:", error.message);
    res.status(500).json({ error: "Logout failed" });
  }
}

// POST /api/auth/refresh
async function refreshToken(req, res) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return res.status(401).json({ error: "No refresh token" });
    }

    const tokenData = await verifyRefreshToken(token);
    const user = { id: tokenData.user_id, email: tokenData.email, role: tokenData.role };
    const newAccessToken = generateAccessToken(user);

    res.json({ accessToken: newAccessToken });
  } catch (error) {
    res.status(401).json({ error: "Invalid refresh token" });
  }
}

// GET /api/auth/me
async function getMe(req, res) {
  try {
    res.json({
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        status: req.user.status,
        organizationName: req.user.organization_name,
      },
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch user" });
  }
}

module.exports = { register, login, logout, refreshToken, getMe };
