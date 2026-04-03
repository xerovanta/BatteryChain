/**
 * syncService.js
 *
 * Background worker that listens to BatteryChain smart contract events
 * and syncs them into PostgreSQL for fast queries.
 *
 * Runs idempotently — safe to restart anytime.
 */

const { ethers } = require("ethers");
const cron = require("node-cron");
const { getContract, stageName } = require("./blockchainService");
const { getProvider } = require("./walletService");
const { query } = require("../database/pool");

let lastSyncedBlock = 0;
let isSyncing = false;

// ─── Resolve wallet address → user id ────────────────────────────────────────
async function walletToUserId(walletAddress) {
  if (!walletAddress || walletAddress === ethers.ZeroAddress) return null;
  const result = await query(
    `SELECT id FROM users WHERE LOWER(wallet_address) = LOWER($1)`,
    [walletAddress]
  );
  return result.rows.length > 0 ? result.rows[0].id : null;
}

// ─── Event handlers ──────────────────────────────────────────────────────────

async function handleBatteryRegistered(event) {
  try {
    const { serialNumber, model, manufacturerName, manufacturer, manufactureDate } = event.args;
    const txHash = event.transactionHash;
    const blockNumber = event.blockNumber;

    const ownerId = await walletToUserId(manufacturer);

    await query(
      `INSERT INTO batteries_cache 
        (serial_number, model, manufacturer_name, manufacture_date, current_stage, current_owner_id, blockchain_tx_hash, last_synced_at)
       VALUES ($1, $2, $3, $4, 'manufactured', $5, $6, NOW())
       ON CONFLICT (serial_number) DO UPDATE SET
         model = EXCLUDED.model,
         manufacturer_name = EXCLUDED.manufacturer_name,
         current_stage = 'manufactured',
         current_owner_id = EXCLUDED.current_owner_id,
         blockchain_tx_hash = EXCLUDED.blockchain_tx_hash,
         last_synced_at = NOW()`,
      [serialNumber, model, manufacturerName, Number(manufactureDate), ownerId, txHash]
    );

    await query(
      `INSERT INTO transfer_events (serial_number, from_wallet, to_wallet, stage, tx_hash, block_number, event_timestamp, to_user_id, notes)
       VALUES ($1, NULL, $2, 'manufactured', $3, $4, NOW(), $5, 'Battery registered by manufacturer')
       ON CONFLICT DO NOTHING`,
      [serialNumber, manufacturer, txHash, blockNumber, ownerId]
    );

    console.log(`[sync] BatteryRegistered: ${serialNumber}`);
  } catch (e) {
    console.error("[sync] Error handling BatteryRegistered:", e.message);
  }
}

async function handleTransferInitiated(event) {
  try {
    const { serialNumber, from, to, stage } = event.args;
    const txHash = event.transactionHash;
    const blockNumber = event.blockNumber;
    const stageName_ = stageName(Number(stage));

    const fromUserId = await walletToUserId(from);
    const toUserId = await walletToUserId(to);

    await query(
      `UPDATE batteries_cache SET
         current_stage = $1,
         current_owner_id = $2,
         blockchain_tx_hash = $3,
         last_synced_at = NOW()
       WHERE serial_number = $4`,
      [stageName_, toUserId, txHash, serialNumber]
    );

    await query(
      `INSERT INTO transfer_events (serial_number, from_user_id, to_user_id, from_wallet, to_wallet, stage, tx_hash, block_number, event_timestamp, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'Transfer initiated')
       ON CONFLICT DO NOTHING`,
      [serialNumber, fromUserId, toUserId, from, to, stageName_, txHash, blockNumber]
    );

    console.log(`[sync] TransferInitiated: ${serialNumber} → ${stageName_}`);
  } catch (e) {
    console.error("[sync] Error handling TransferInitiated:", e.message);
  }
}

async function handleReceiptConfirmed(event) {
  try {
    const { serialNumber, confirmedBy, stage } = event.args;
    const txHash = event.transactionHash;
    const blockNumber = event.blockNumber;
    const stageName_ = stageName(Number(stage));

    const userId = await walletToUserId(confirmedBy);

    await query(
      `UPDATE batteries_cache SET
         current_stage = $1,
         current_owner_id = $2,
         blockchain_tx_hash = $3,
         last_synced_at = NOW()
       WHERE serial_number = $4`,
      [stageName_, userId, txHash, serialNumber]
    );

    await query(
      `INSERT INTO transfer_events (serial_number, to_user_id, to_wallet, stage, tx_hash, block_number, event_timestamp, notes)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'Receipt confirmed')
       ON CONFLICT DO NOTHING`,
      [serialNumber, userId, confirmedBy, stageName_, txHash, blockNumber]
    );

    console.log(`[sync] ReceiptConfirmed: ${serialNumber} → ${stageName_}`);
  } catch (e) {
    console.error("[sync] Error handling ReceiptConfirmed:", e.message);
  }
}

async function handleCustomerSaleRecorded(event) {
  try {
    const { serialNumber, customerName, saleDate, dealer } = event.args;
    const txHash = event.transactionHash;
    const blockNumber = event.blockNumber;

    const dealerId = await walletToUserId(dealer);

    await query(
      `UPDATE batteries_cache SET
         current_stage = 'sold',
         blockchain_tx_hash = $1,
         last_synced_at = NOW()
       WHERE serial_number = $2`,
      [txHash, serialNumber]
    );

    await query(
      `INSERT INTO transfer_events (serial_number, from_user_id, from_wallet, stage, tx_hash, block_number, event_timestamp, notes)
       VALUES ($1, $2, $3, 'sold', $4, $5, NOW(), $6)
       ON CONFLICT DO NOTHING`,
      [serialNumber, dealerId, dealer, txHash, blockNumber, `Sold to customer: ${customerName}`]
    );

    const saleDateObj = new Date(Number(saleDate) * 1000);

    await query(
      `INSERT INTO customer_sales (serial_number, customer_name, sale_date, dealer_id, tx_hash)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (serial_number) DO UPDATE SET
         customer_name = EXCLUDED.customer_name,
         sale_date = EXCLUDED.sale_date,
         tx_hash = EXCLUDED.tx_hash`,
      [serialNumber, customerName, saleDateObj, dealerId, txHash]
    );

    console.log(`[sync] CustomerSaleRecorded: ${serialNumber} → ${customerName}`);
  } catch (e) {
    console.error("[sync] Error handling CustomerSaleRecorded:", e.message);
  }
}

async function handleWarrantyActivated(event) {
  try {
    const { serialNumber, warrantyExpiry } = event.args;
    const expiryDate = new Date(Number(warrantyExpiry) * 1000);

    await query(
      `UPDATE batteries_cache SET
         warranty_active = TRUE,
         warranty_expiry = $1,
         last_synced_at = NOW()
       WHERE serial_number = $2`,
      [expiryDate, serialNumber]
    );

    await query(
      `UPDATE customer_sales SET warranty_expiry = $1 WHERE serial_number = $2`,
      [expiryDate, serialNumber]
    );

    console.log(`[sync] WarrantyActivated: ${serialNumber} until ${expiryDate.toISOString()}`);
  } catch (e) {
    console.error("[sync] Error handling WarrantyActivated:", e.message);
  }
}

// ─── Poll-based sync (more reliable than WebSocket for dev) ─────────────────

async function syncFromBlock(fromBlock) {
  if (isSyncing) return;
  isSyncing = true;

  try {
    const contract = getContract();
    const provider = getProvider();
    const currentBlock = await provider.getBlockNumber();

    if (fromBlock > currentBlock) {
      isSyncing = false;
      return;
    }

    const toBlock = Math.min(fromBlock + 1000, currentBlock);
    console.log(`[sync] Syncing blocks ${fromBlock} → ${toBlock}`);

    const [registered, transferred, confirmed, sold, warrantyActivated] = await Promise.all([
      contract.queryFilter(contract.filters.BatteryRegistered(), fromBlock, toBlock),
      contract.queryFilter(contract.filters.TransferInitiated(), fromBlock, toBlock),
      contract.queryFilter(contract.filters.ReceiptConfirmed(), fromBlock, toBlock),
      contract.queryFilter(contract.filters.CustomerSaleRecorded(), fromBlock, toBlock),
      contract.queryFilter(contract.filters.WarrantyActivated(), fromBlock, toBlock),
    ]);

    for (const e of registered) await handleBatteryRegistered(e);
    for (const e of transferred) await handleTransferInitiated(e);
    for (const e of confirmed) await handleReceiptConfirmed(e);
    for (const e of sold) await handleCustomerSaleRecorded(e);
    for (const e of warrantyActivated) await handleWarrantyActivated(e);

    lastSyncedBlock = toBlock;
  } catch (e) {
    console.error("[sync] Sync error:", e.message);
  } finally {
    isSyncing = false;
  }
}

// ─── Startup full sync ────────────────────────────────────────────────────────

async function startSync() {
  try {
    const provider = getProvider();
    const currentBlock = await provider.getBlockNumber();

    // Sync from block 0 on first start
    const startBlock = Math.max(0, currentBlock - 10000); // last 10k blocks
    console.log(`[sync] Starting sync from block ${startBlock}`);

    await syncFromBlock(startBlock);

    // Schedule poll every 15 seconds
    cron.schedule("*/15 * * * * *", async () => {
      await syncFromBlock(lastSyncedBlock + 1);
    });

    console.log("[sync] Background sync started — polling every 15s");
  } catch (e) {
    console.error("[sync] Could not start sync service:", e.message);
    console.warn("[sync] Blockchain connection may not be available yet");
  }
}

module.exports = { startSync, syncFromBlock };
