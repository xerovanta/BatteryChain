const QRCode = require("qrcode");
const { query } = require("../database/pool");
const blockchainService = require("../services/blockchainService");
const config = require("../config/env");

// GET /api/dealer/inbox
async function getInbox(req, res) {
  try {
    const result = await query(
      `SELECT b.serial_number, b.model, b.manufacturer_name, b.current_stage,
              b.blockchain_tx_hash, b.created_at, b.manufacture_date, b.warranty_days,
              u.name as distributor_name, u.organization_name as distributor_org
       FROM batteries_cache b
       LEFT JOIN users u ON u.id = (
         SELECT from_user_id FROM transfer_events 
         WHERE serial_number = b.serial_number AND stage = 'transferred_to_dealer'
         ORDER BY created_at DESC LIMIT 1
       )
       WHERE b.current_owner_id = $1 AND b.current_stage = 'transferred_to_dealer'
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({ batteries: result.rows });
  } catch (error) {
    console.error("[dealer] getInbox error:", error.message);
    res.status(500).json({ error: "Failed to fetch inbox" });
  }
}

// POST /api/dealer/confirm/:serial
async function confirmReceipt(req, res) {
  try {
    const { serial } = req.params;
    const userId = req.user.id;

    const result = await blockchainService.confirmDealerReceipt(userId, serial);

    await query(
      `UPDATE batteries_cache SET 
         current_stage = 'at_dealer',
         blockchain_tx_hash = $1,
         last_synced_at = NOW()
       WHERE serial_number = $2`,
      [result.txHash, serial]
    );

    res.json({
      message: "Dealer receipt confirmed on blockchain",
      serial,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[dealer] confirmReceipt error:", error.message);
    res.status(500).json({ error: error.message || "Failed to confirm receipt" });
  }
}

// GET /api/dealer/inventory
async function getInventory(req, res) {
  try {
    const result = await query(
      `SELECT serial_number, model, manufacturer_name, current_stage, warranty_days,
              blockchain_tx_hash, created_at, manufacture_date
       FROM batteries_cache
       WHERE current_owner_id = $1 AND current_stage = 'at_dealer'
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ batteries: result.rows });
  } catch (error) {
    console.error("[dealer] getInventory error:", error.message);
    res.status(500).json({ error: "Failed to fetch inventory" });
  }
}

// POST /api/dealer/sell/:serial
async function recordSale(req, res) {
  try {
    const { serial } = req.params;
    const { customerName, customerPhone, saleDate } = req.body;
    const userId = req.user.id;

    if (!customerName || !saleDate) {
      return res.status(400).json({ error: "customerName and saleDate are required" });
    }

    // Sign blockchain transaction
    const result = await blockchainService.recordCustomerSale(
      userId,
      serial,
      customerName,
      saleDate
    );

    // Generate QR code URL
    const verifyUrl = `${config.frontend.url}/verify/${serial}`;
    const qrCodeDataUrl = await QRCode.toDataURL(verifyUrl, {
      color: { dark: "#000000", light: "#ffffff" },
      width: 300,
    });

    // Calculate warranty expiry
    const battery = await query(
      `SELECT warranty_days FROM batteries_cache WHERE serial_number = $1`,
      [serial]
    );
    const warrantyDays = battery.rows[0]?.warranty_days || 365;
    const saleDateTime = new Date(saleDate);
    const warrantyExpiry = new Date(saleDateTime.getTime() + warrantyDays * 24 * 60 * 60 * 1000);

    // Update cache
    await query(
      `UPDATE batteries_cache SET 
         current_stage = 'sold',
         warranty_active = TRUE,
         warranty_expiry = $1,
         blockchain_tx_hash = $2,
         last_synced_at = NOW()
       WHERE serial_number = $3`,
      [warrantyExpiry, result.txHash, serial]
    );

    // Insert customer sale record
    await query(
      `INSERT INTO customer_sales (serial_number, customer_name, customer_phone, sale_date, warranty_expiry, qr_code_url, dealer_id, tx_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (serial_number) DO UPDATE SET
         customer_name = EXCLUDED.customer_name,
         customer_phone = EXCLUDED.customer_phone,
         sale_date = EXCLUDED.sale_date,
         warranty_expiry = EXCLUDED.warranty_expiry,
         qr_code_url = EXCLUDED.qr_code_url,
         tx_hash = EXCLUDED.tx_hash`,
      [serial, customerName, customerPhone, new Date(saleDate), warrantyExpiry, qrCodeDataUrl, userId, result.txHash]
    );

    res.json({
      message: "Sale recorded and warranty activated on blockchain",
      serial,
      customerName,
      warrantyExpiry: warrantyExpiry.toISOString(),
      qrCode: qrCodeDataUrl,
      verifyUrl,
      txHash: result.txHash,
      blockNumber: result.blockNumber,
    });
  } catch (error) {
    console.error("[dealer] recordSale error:", error.message);
    res.status(500).json({ error: error.message || "Failed to record sale" });
  }
}

// GET /api/dealer/sold — list sold batteries
async function getSold(req, res) {
  try {
    const result = await query(
      `SELECT cs.serial_number, cs.customer_name, cs.customer_phone, cs.sale_date,
              cs.warranty_expiry, cs.tx_hash, b.model, b.manufacturer_name
       FROM customer_sales cs
       JOIN batteries_cache b ON b.serial_number = cs.serial_number
       WHERE cs.dealer_id = $1
       ORDER BY cs.sale_date DESC`,
      [req.user.id]
    );
    res.json({ sales: result.rows });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch sales" });
  }
}

module.exports = { getInbox, confirmReceipt, getInventory, recordSale, getSold };
