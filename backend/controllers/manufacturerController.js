const { query } = require("../database/pool");
const blockchainService = require("../services/blockchainService");

// POST /api/manufacturer/battery
async function registerBattery(req, res) {
  try {
    const { serial, model, manufactureDate, warrantyDays, specifications } = req.body;
    const userId = req.user.id;
    const manufacturerName = req.user.organization_name || req.user.name;

    if (!serial || !model || !manufactureDate || !warrantyDays) {
      return res.status(400).json({ error: "serial, model, manufactureDate, and warrantyDays are required" });
    }

    // Check cache for duplicate
    const existing = await query(
      `SELECT serial_number FROM batteries_cache WHERE serial_number = $1`,
      [serial]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Battery with this serial number already registered" });
    }

    // Sign and send blockchain transaction
    const result = await blockchainService.registerBattery(userId, {
      serial,
      model,
      manufacturerName,
      manufactureDate,
      warrantyDays: parseInt(warrantyDays),
    });

    // Cache will be updated by syncService, but we also insert immediately
    await query(
      `INSERT INTO batteries_cache (serial_number, model, manufacturer_name, manufacture_date, current_stage, current_owner_id, warranty_days, blockchain_tx_hash, last_synced_at)
       VALUES ($1, $2, $3, $4, 'manufactured', $5, $6, $7, NOW())
       ON CONFLICT (serial_number) DO NOTHING`,
      [serial, model, manufacturerName, new Date(manufactureDate).getTime() / 1000, userId, parseInt(warrantyDays), result.txHash]
    );

    res.status(201).json({
      message: "Battery registered on blockchain",
      serial,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[manufacturer] registerBattery error:", error.message);
    if (error.message.includes("already registered")) {
      return res.status(409).json({ error: "Battery already registered on blockchain" });
    }
    res.status(500).json({ error: error.message || "Failed to register battery" });
  }
}

// GET /api/manufacturer/batteries
async function getBatteries(req, res) {
  try {
    const result = await query(
      `SELECT b.serial_number, b.model, b.current_stage, b.warranty_active, b.warranty_expiry,
              b.blockchain_tx_hash, b.created_at, b.manufacture_date, b.warranty_days,
              u2.name as current_owner_name, u2.organization_name as current_owner_org
       FROM batteries_cache b
       LEFT JOIN users u2 ON u2.id = b.current_owner_id
       WHERE b.manufacturer_name = $1
       ORDER BY b.created_at DESC`,
      [req.user.organization_name || req.user.name]
    );

    res.json({ batteries: result.rows });
  } catch (error) {
    console.error("[manufacturer] getBatteries error:", error.message);
    res.status(500).json({ error: "Failed to fetch batteries" });
  }
}

// POST /api/manufacturer/transfer/:serial
async function transferToDistributor(req, res) {
  try {
    const { serial } = req.params;
    const { distributorId } = req.body;
    const userId = req.user.id;

    if (!distributorId) {
      return res.status(400).json({ error: "distributorId is required" });
    }

    // Look up distributor wallet
    const distResult = await query(
      `SELECT wallet_address, name, organization_name FROM users 
       WHERE id = $1 AND role = 'distributor' AND status = 'approved'`,
      [distributorId]
    );
    if (distResult.rows.length === 0) {
      return res.status(404).json({ error: "Distributor not found or not approved" });
    }

    const distributor = distResult.rows[0];
    if (!distributor.wallet_address) {
      return res.status(400).json({ error: "Distributor has no wallet assigned" });
    }

    const result = await blockchainService.transferToDistributor(
      userId,
      serial,
      distributor.wallet_address
    );

    // Update cache immediately
    await query(
      `UPDATE batteries_cache SET 
         current_stage = 'transferred_to_distributor', 
         current_owner_id = $1,
         blockchain_tx_hash = $2,
         last_synced_at = NOW()
       WHERE serial_number = $3`,
      [distributorId, result.txHash, serial]
    );

    res.json({
      message: "Transfer initiated to distributor",
      serial,
      distributorName: distributor.organization_name || distributor.name,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[manufacturer] transferToDistributor error:", error.message);
    res.status(500).json({ error: error.message || "Transfer failed" });
  }
}

// GET /api/manufacturer/distributors — list approved distributors for dropdown
async function getDistributors(req, res) {
  try {
    const result = await query(
      `SELECT id, name, organization_name, email FROM users 
       WHERE role = 'distributor' AND status = 'approved'
       ORDER BY organization_name ASC`
    );
    res.json({ distributors: result.rows });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch distributors" });
  }
}

module.exports = { registerBattery, getBatteries, transferToDistributor, getDistributors };
