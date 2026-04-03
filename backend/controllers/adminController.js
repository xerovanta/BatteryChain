const { query } = require("../database/pool");
const { generateWalletForUser } = require("../services/walletService");
const { grantRoleOnChain, revokeRoleOnChain } = require("../services/blockchainService");

// Role number mapping (matches Solidity enum)
const ROLE_NUM = { manufacturer: 1, distributor: 2, dealer: 3 };

// GET /api/admin/users
async function getUsers(req, res) {
  try {
    const { status, role } = req.query;
    let sql = `SELECT id, name, email, role, status, organization_name, phone, wallet_address, created_at
               FROM users WHERE role != 'admin'`;
    const params = [];

    if (status) { params.push(status); sql += ` AND status = $${params.length}`; }
    if (role)   { params.push(role);   sql += ` AND role = $${params.length}`; }
    sql += ` ORDER BY created_at DESC`;

    const result = await query(sql, params);
    res.json({ users: result.rows });
  } catch (error) {
    console.error("[admin] getUsers error:", error.message);
    res.status(500).json({ error: "Failed to fetch users" });
  }
}

// POST /api/admin/approve/:userId
async function approveUser(req, res) {
  try {
    const { userId } = req.params;

    const userResult = await query(
      `SELECT id, role, status, wallet_address FROM users WHERE id = $1`,
      [userId]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];
    if (user.status === "approved") {
      return res.status(409).json({ error: "User is already approved" });
    }

    // 1. Update DB status first
    await query(
      `UPDATE users SET status = 'approved', updated_at = NOW() WHERE id = $1`,
      [userId]
    );

    // 2. Generate wallet
    let walletAddress = user.wallet_address;
    if (!walletAddress) {
      const wallet = await generateWalletForUser(userId);
      walletAddress = wallet.walletAddress;
    }

    // 3. Grant role on blockchain (best-effort — don't fail if blockchain down)
    let txHash = null;
    try {
      const roleNum = ROLE_NUM[user.role];
      if (roleNum) {
        const result = await grantRoleOnChain(walletAddress, roleNum);
        txHash = result.txHash;
      }
    } catch (blockchainError) {
      console.warn("[admin] Could not grant blockchain role:", blockchainError.message);
      // Don't fail the approval — admin can retry
    }

    res.json({
      message: "User approved successfully",
      walletAddress,
      txHash,
    });
  } catch (error) {
    console.error("[admin] approveUser error:", error.message);
    res.status(500).json({ error: "Failed to approve user" });
  }
}

// POST /api/admin/reject/:userId
async function rejectUser(req, res) {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    const userResult = await query(`SELECT id, status FROM users WHERE id = $1`, [userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    await query(
      `UPDATE users SET status = 'rejected', updated_at = NOW() WHERE id = $1`,
      [userId]
    );

    // If they had a wallet, revoke blockchain role too
    const userWithWallet = await query(
      `SELECT wallet_address FROM users WHERE id = $1`,
      [userId]
    );
    if (userWithWallet.rows[0]?.wallet_address) {
      try {
        await revokeRoleOnChain(userWithWallet.rows[0].wallet_address);
      } catch (e) {
        console.warn("[admin] Could not revoke blockchain role:", e.message);
      }
    }

    res.json({ message: "User rejected" });
  } catch (error) {
    console.error("[admin] rejectUser error:", error.message);
    res.status(500).json({ error: "Failed to reject user" });
  }
}

// GET /api/admin/stats
async function getStats(req, res) {
  try {
    const [batteries, users, verifications, sales, monthlies] = await Promise.all([
      query(`SELECT COUNT(*) as total, current_stage FROM batteries_cache GROUP BY current_stage`),
      query(`SELECT role, status, COUNT(*) as count FROM users GROUP BY role, status`),
      query(`SELECT COUNT(*) as total, result FROM verification_logs GROUP BY result`),
      query(`SELECT COUNT(*) as total FROM customer_sales`),
      query(`
        SELECT TO_CHAR(created_at, 'YYYY-MM') as month, COUNT(*) as count
        FROM batteries_cache
        WHERE created_at > NOW() - INTERVAL '12 months'
        GROUP BY month
        ORDER BY month ASC
      `),
    ]);

    const batteryStats = {};
    batteries.rows.forEach((r) => { batteryStats[r.current_stage] = parseInt(r.total); });

    res.json({
      batteries: {
        total: Object.values(batteryStats).reduce((a, b) => a + b, 0),
        byStage: batteryStats,
      },
      users: users.rows,
      verifications: verifications.rows,
      totalSales: parseInt(sales.rows[0]?.total || 0),
      monthlyRegistrations: monthlies.rows,
    });
  } catch (error) {
    console.error("[admin] getStats error:", error.message);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
}

// GET /api/admin/suspicious — flag duplicate serial attempts
async function getSuspicious(req, res) {
  try {
    const result = await query(`
      SELECT serial_number, COUNT(*) as attempts, 
             STRING_AGG(ip_address, ', ' ORDER BY scanned_at DESC) as ips,
             MAX(scanned_at) as last_attempt
      FROM verification_logs
      WHERE result = 'fake'
      GROUP BY serial_number
      HAVING COUNT(*) > 3
      ORDER BY attempts DESC
      LIMIT 50
    `);

    res.json({ suspicious: result.rows });
  } catch (error) {
    console.error("[admin] getSuspicious error:", error.message);
    res.status(500).json({ error: "Failed to fetch suspicious activity" });
  }
}

// GET /api/admin/pending-count
async function getPendingCount(req, res) {
  try {
    const result = await query(
      `SELECT COUNT(*) as count FROM users WHERE status = 'pending'`
    );
    res.json({ pendingCount: parseInt(result.rows[0].count) });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch pending count" });
  }
}

module.exports = { getUsers, approveUser, rejectUser, getStats, getSuspicious, getPendingCount };
