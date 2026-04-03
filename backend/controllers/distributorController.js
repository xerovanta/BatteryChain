const { query } = require("../database/pool");
const blockchainService = require("../services/blockchainService");

// GET /api/distributor/inbox — batteries awaiting receipt confirmation
async function getInbox(req, res) {
  try {
    const result = await query(
      `SELECT b.serial_number, b.model, b.manufacturer_name, b.current_stage,
              b.blockchain_tx_hash, b.created_at, b.manufacture_date, b.warranty_days,
              prev.name as previous_owner_name, prev.organization_name as previous_owner_org
       FROM batteries_cache b
       LEFT JOIN users prev ON prev.wallet_address = (
         SELECT from_wallet FROM transfer_events 
         WHERE serial_number = b.serial_number 
         ORDER BY created_at DESC LIMIT 1
       )
       WHERE b.current_owner_id = $1 AND b.current_stage = 'transferred_to_distributor'
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({ batteries: result.rows });
  } catch (error) {
    console.error("[distributor] getInbox error:", error.message);
    res.status(500).json({ error: "Failed to fetch inbox" });
  }
}

// POST /api/distributor/confirm/:serial
async function confirmReceipt(req, res) {
  try {
    const { serial } = req.params;
    const userId = req.user.id;

    const result = await blockchainService.confirmDistributorReceipt(userId, serial);

    await query(
      `UPDATE batteries_cache SET 
         current_stage = 'at_distributor',
         blockchain_tx_hash = $1,
         last_synced_at = NOW()
       WHERE serial_number = $2`,
      [result.txHash, serial]
    );

    res.json({
      message: "Receipt confirmed on blockchain",
      serial,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[distributor] confirmReceipt error:", error.message);
    res.status(500).json({ error: error.message || "Failed to confirm receipt" });
  }
}

// GET /api/distributor/inventory
async function getInventory(req, res) {
  try {
    const result = await query(
      `SELECT serial_number, model, manufacturer_name, current_stage, warranty_days,
              blockchain_tx_hash, created_at, manufacture_date
       FROM batteries_cache
       WHERE current_owner_id = $1 AND current_stage = 'at_distributor'
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ batteries: result.rows });
  } catch (error) {
    console.error("[distributor] getInventory error:", error.message);
    res.status(500).json({ error: "Failed to fetch inventory" });
  }
}

// POST /api/distributor/transfer/:serial
async function transferToDealer(req, res) {
  try {
    const { serial } = req.params;
    const { dealerId } = req.body;
    const userId = req.user.id;

    if (!dealerId) {
      return res.status(400).json({ error: "dealerId is required" });
    }

    const dealerResult = await query(
      `SELECT wallet_address, name, organization_name FROM users 
       WHERE id = $1 AND role = 'dealer' AND status = 'approved'`,
      [dealerId]
    );
    if (dealerResult.rows.length === 0) {
      return res.status(404).json({ error: "Dealer not found or not approved" });
    }

    const dealer = dealerResult.rows[0];
    if (!dealer.wallet_address) {
      return res.status(400).json({ error: "Dealer has no wallet assigned" });
    }

    const result = await blockchainService.transferToDealer(
      userId,
      serial,
      dealer.wallet_address
    );

    await query(
      `UPDATE batteries_cache SET 
         current_stage = 'transferred_to_dealer',
         current_owner_id = $1,
         blockchain_tx_hash = $2,
         last_synced_at = NOW()
       WHERE serial_number = $3`,
      [dealerId, result.txHash, serial]
    );

    res.json({
      message: "Transfer initiated to dealer",
      serial,
      dealerName: dealer.organization_name || dealer.name,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[distributor] transferToDealer error:", error.message);
    res.status(500).json({ error: error.message || "Transfer failed" });
  }
}

// GET /api/distributor/dealers
async function getDealers(req, res) {
  try {
    const result = await query(
      `SELECT id, name, organization_name, email FROM users 
       WHERE role = 'dealer' AND status = 'approved'
       ORDER BY organization_name ASC`
    );
    res.json({ dealers: result.rows });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch dealers" });
  }
}

module.exports = { getInbox, confirmReceipt, getInventory, transferToDealer, getDealers };
