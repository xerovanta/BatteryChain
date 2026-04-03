const { query } = require("../database/pool");
const blockchainService = require("../services/blockchainService");

// Stage display labels for UI
const STAGE_LABELS = {
  manufactured: "Manufactured",
  transferred_to_distributor: "Shipped to Distributor",
  at_distributor: "At Distributor",
  transferred_to_dealer: "Shipped to Dealer",
  at_dealer: "At Dealer",
  sold: "Sold to Customer",
};

// GET /api/verify/:serial
async function verifyBattery(req, res) {
  try {
    const { serial } = req.params;
    const ip = req.ip || req.headers["x-forwarded-for"];

    // 1. Query blockchain (source of truth)
    let blockchainData;
    try {
      blockchainData = await blockchainService.getBattery(serial);
    } catch (blockchainError) {
      console.error("[verify] Blockchain read failed:", blockchainError.message);
      // Fallback to cache only
      blockchainData = null;
    }

    if (!blockchainData || !blockchainData.exists) {
      // Log fake scan
      await query(
        `INSERT INTO verification_logs (serial_number, ip_address, result) VALUES ($1, $2, 'fake')`,
        [serial, ip]
      ).catch(() => {});

      return res.status(404).json({
        genuine: false,
        result: "FAKE",
        message: "Battery not found on blockchain. This may be a counterfeit.",
        serial,
      });
    }

    // 2. Get history from blockchain
    let history = [];
    try {
      const rawHistory = await blockchainService.getBatteryHistory(serial);

      // Enrich with user names from DB
      const enrichedHistory = await Promise.all(
        rawHistory.map(async (record) => {
          let fromUser = null;
          let toUser = null;

          if (record.from && record.from !== "0x0000000000000000000000000000000000000000") {
            const r = await query(
              `SELECT name, organization_name, role FROM users WHERE LOWER(wallet_address) = LOWER($1)`,
              [record.from]
            );
            if (r.rows.length > 0) fromUser = r.rows[0];
          }

          if (record.to && record.to !== "0x0000000000000000000000000000000000000000") {
            const r = await query(
              `SELECT name, organization_name, role FROM users WHERE LOWER(wallet_address) = LOWER($1)`,
              [record.to]
            );
            if (r.rows.length > 0) toUser = r.rows[0];
          }

          return {
            ...record,
            stageLabel: STAGE_LABELS[record.stage] || record.stage,
            fromName: fromUser ? (fromUser.organization_name || fromUser.name) : null,
            fromRole: fromUser?.role || null,
            toName: toUser ? (toUser.organization_name || toUser.name) : null,
            toRole: toUser?.role || null,
            timestampISO: new Date(record.timestamp * 1000).toISOString(),
          };
        })
      );

      history = enrichedHistory;
    } catch (e) {
      console.warn("[verify] Could not fetch history:", e.message);
    }

    // 3. Get cache data for additional info
    const [cacheResult, saleResult, txCount] = await Promise.all([
      query(`SELECT * FROM batteries_cache WHERE serial_number = $1`, [serial]),
      query(`SELECT * FROM customer_sales WHERE serial_number = $1`, [serial]),
      query(`SELECT COUNT(*) as count FROM verification_logs WHERE serial_number = $1`, [serial]),
    ]);

    const cache = cacheResult.rows[0] || {};
    const sale = saleResult.rows[0] || null;

    // 4. Log genuine scan
    await query(
      `INSERT INTO verification_logs (serial_number, ip_address, result) VALUES ($1, $2, 'genuine')`,
      [serial, ip]
    ).catch(() => {});

    // Check warranty status
    const now = Date.now() / 1000;
    const warrantyActive = blockchainData.warrantyActive && blockchainData.warrantyExpiry > now;

    res.json({
      genuine: true,
      result: "GENUINE",
      serial,
      battery: {
        serialNumber: blockchainData.serialNumber,
        model: blockchainData.model,
        manufacturerName: blockchainData.manufacturerName,
        manufactureDate: new Date(blockchainData.manufactureDate * 1000).toISOString(),
        currentStage: blockchainData.currentStage,
        stageLabel: STAGE_LABELS[blockchainData.currentStage] || blockchainData.currentStage,
        warrantyActive,
        warrantyExpiry: blockchainData.warrantyExpiry
          ? new Date(blockchainData.warrantyExpiry * 1000).toISOString()
          : null,
        customerName: blockchainData.customerName || null,
        saleDate: blockchainData.saleDate
          ? new Date(blockchainData.saleDate * 1000).toISOString()
          : null,
      },
      history,
      customerSale: sale ? {
        customerName: sale.customer_name,
        saleDate: sale.sale_date,
        warrantyExpiry: sale.warranty_expiry,
        txHash: sale.tx_hash,
      } : null,
      stats: {
        totalScans: parseInt(txCount.rows[0]?.count || 0),
      },
    });
  } catch (error) {
    console.error("[verify] verifyBattery error:", error.message);
    res.status(500).json({ error: "Verification failed" });
  }
}

// GET /api/verify/qr/:qrCode — verify by QR reference
async function verifyByQR(req, res) {
  try {
    const { qrCode } = req.params;

    // QR code may contain the full URL or just the serial
    // Extract serial from URL pattern if needed
    const serial = qrCode.includes("/") ? qrCode.split("/").pop() : qrCode;

    // Delegate to main verify function
    req.params.serial = serial;
    return verifyBattery(req, res);
  } catch (error) {
    res.status(500).json({ error: "QR verification failed" });
  }
}

module.exports = { verifyBattery, verifyByQR };
