/**
 * seed.js — Demo seed data for BatteryChain v2 presentation
 *
 * Run AFTER:
 *  1. Starting Hardhat node: npx hardhat node (in blockchain/)
 *  2. Deploying contract:    npx hardhat run scripts/deploy.js --network localhost (in blockchain/)
 *  3. Running DB migration:  node database/migrate.js (in backend/)
 *  4. Starting backend:      npm run dev (in backend/)
 *
 * Run: node database/seed.js  (in backend/)
 */

require("dotenv").config();
const bcrypt = require("bcryptjs");
const { ethers } = require("ethers");
const { pool } = require("./pool");
const { generateWalletForUser, getAdminWallet } = require("../services/walletService");
const { grantRoleOnChain } = require("../services/blockchainService");

const ROLE_NUM = { manufacturer: 1, distributor: 2, dealer: 3 };

async function seed() {
  const client = await pool.connect();
  console.log("╔══════════════════════════════════════════╗");
  console.log("║   BatteryChain v2 — Demo Seed Script     ║");
  console.log("╚══════════════════════════════════════════╝\n");

  try {
    await client.query("BEGIN");

    // Hash for all demo passwords: Demo@123
    const passwordHash = await bcrypt.hash("Demo@123", 12);
    const adminPasswordHash = await bcrypt.hash("Admin@123", 12);

    console.log("Creating demo users...");
    
    // Explicitly update Admin password to prevent hash mismatch issues
    await client.query(
      `INSERT INTO users (name, email, password_hash, role, status, organization_name)
       VALUES ('System Admin', 'admin@batterychain.com', $1, 'admin', 'approved', 'BatteryChain v2')
       ON CONFLICT (email) DO UPDATE
         SET password_hash = $1`,
      [adminPasswordHash]
    );
    console.log("  ✅ System Admin (admin): admin@batterychain.com");

    const demoUsers = [
      { name: "TechBatt Industries",   email: "manufacturer@batterychain.com", role: "manufacturer", org: "TechBatt Industries Pvt. Ltd." },
      { name: "National Distributors", email: "distributor@batterychain.com",  role: "distributor", org: "National EV Distributors" },
      { name: "AutoElectric Showroom", email: "dealer@batterychain.com",       role: "dealer",      org: "AutoElectric Showroom" },
    ];

    const userIds = {};

    for (const u of demoUsers) {
      const result = await client.query(
        `INSERT INTO users (name, email, password_hash, role, status, organization_name)
         VALUES ($1, $2, $3, $4, 'approved', $5)
         ON CONFLICT (email) DO UPDATE
           SET status = 'approved', password_hash = $3
         RETURNING id`,
        [u.name, u.email, passwordHash, u.role, u.org]
      );
      userIds[u.role] = result.rows[0].id;
      console.log(`  ✅ ${u.name} (${u.role}): ${u.email}`);
    }

    await client.query("COMMIT");

    const provider = getAdminWallet().provider;
    let currentNonce = await provider.getTransactionCount(getAdminWallet().address, "pending");

    console.log("\nGenerating wallets and granting blockchain roles...");
    for (const u of demoUsers) {
      const userId = userIds[u.role];
      try {
        const wallet = await generateWalletForUser(userId);
        console.log(`  💳 ${u.role}: ${wallet.walletAddress}`);

        const roleNum = ROLE_NUM[u.role];
        
        // Grant Role
        const contract = require("../services/blockchainService").getContract();
        const connectedContract = contract.connect(getAdminWallet());
        
        const grantTx = await connectedContract.grantRole(wallet.walletAddress, roleNum, { nonce: currentNonce++ });
        await grantTx.wait();
        console.log(`  ⛓️  Blockchain role ${roleNum} granted to ${u.role}`);
        
        // Fund the wallet with 1 ETH for gas
        const adminWallet = getAdminWallet();
        const fundTx = await adminWallet.sendTransaction({
          to: wallet.walletAddress,
          value: ethers.parseEther("1.0"),
          nonce: currentNonce++
        });
        await fundTx.wait();
        console.log(`  💰  Funded wallet with 1 ETH`);

      } catch (e) {
        console.warn(`  ⚠️  Could not set up wallet for ${u.role}:`, e.message);
        console.warn("     (This is OK if blockchain node is not running)");
      }
    }

    console.log("\n✅ Seed completed! Demo accounts:");
    console.log("─────────────────────────────────────────────");
    console.log("Admin:       admin@batterychain.com   / Admin@123");
    console.log("Manufacturer: manufacturer@batterychain.com / Demo@123");
    console.log("Distributor:  distributor@batterychain.com  / Demo@123");
    console.log("Dealer:       dealer@batterychain.com       / Demo@123");
    console.log("─────────────────────────────────────────────");
    console.log("\n📋 Demo flow:");
    console.log("  1. Admin approves users (already done above)");
    console.log("  2. Manufacturer logs in → registers battery BAT-DEMO-001");
    console.log("  3. Manufacturer transfers to distributor");
    console.log("  4. Distributor logs in → confirms receipt → transfers to dealer");
    console.log("  5. Dealer logs in → confirms receipt → records customer sale");
    console.log("  6. Customer can verify at /verify/BAT-DEMO-001");

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("❌ Seed failed:", error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
