/**
 * walletService.js
 *
 * Custodial wallet management — the core of the "no MetaMask" architecture.
 *
 * - Generates new Ethereum wallets for approved users
 * - Encrypts private keys using AES-256-CBC before storing in DB
 * - Provides signAndSendTransaction for all blockchain operations
 * - Users NEVER see their wallet address or private key
 */

const { ethers } = require("ethers");
const crypto = require("crypto");
const config = require("../config/env");
const { query } = require("../database/pool");

// ─── Encryption setup ─────────────────────────────────────────────────────────
const ALGORITHM = "aes-256-cbc";
const ENCRYPTION_KEY = Buffer.from(
  config.blockchain.encryptionKey.padEnd(32, "0").substring(0, 32),
  "utf8"
);

function encryptPrivateKey(privateKey) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(privateKey, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptPrivateKey(encryptedData) {
  const [ivHex, encryptedHex] = encryptedData.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const encryptedText = Buffer.from(encryptedHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  const decrypted = Buffer.concat([decipher.update(encryptedText), decipher.final()]);
  return decrypted.toString("utf8");
}

// ─── Provider & admin wallet ────────────────────────────────────────────────
let provider;
let adminWallet;

function getProvider() {
  if (!provider) {
    provider = new ethers.JsonRpcProvider(config.blockchain.rpcUrl);
  }
  return provider;
}

function getAdminWallet() {
  if (!adminWallet) {
    adminWallet = new ethers.Wallet(config.blockchain.adminPrivateKey, getProvider());
  }
  return adminWallet;
}

// ─── Wallet Generation ──────────────────────────────────────────────────────

/**
 * Generate a new random Ethereum wallet for a newly approved user.
 * Stores encrypted private key in the database.
 * @param {string} userId — UUID of the user
 * @returns {{ walletAddress: string }} — only the address (key stays encrypted in DB)
 */
async function generateWalletForUser(userId) {
  const wallet = ethers.Wallet.createRandom();
  const encryptedKey = encryptPrivateKey(wallet.privateKey);

  await query(
    `UPDATE users 
     SET wallet_address = $1, encrypted_private_key = $2, updated_at = NOW()
     WHERE id = $3`,
    [wallet.address, encryptedKey, userId]
  );

  console.log(`[walletService] Wallet generated for user ${userId}: ${wallet.address}`);
  return { walletAddress: wallet.address };
}

/**
 * Get an ethers.Wallet instance for a user (for signing transactions)
 * @param {string} userId — UUID of the user
 * @returns {ethers.Wallet}
 */
async function getWalletForUser(userId) {
  const result = await query(
    `SELECT encrypted_private_key FROM users WHERE id = $1 AND status = 'approved'`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw new Error(`No approved user found with id ${userId}`);
  }

  const { encrypted_private_key } = result.rows[0];
  if (!encrypted_private_key) {
    throw new Error(`User ${userId} has no wallet assigned`);
  }

  const privateKey = decryptPrivateKey(encrypted_private_key);
  return new ethers.Wallet(privateKey, getProvider());
}

/**
 * Sign and send a blockchain transaction on behalf of a user.
 * Retries once on network failure.
 *
 * @param {string} userId — UUID of the calling user
 * @param {ethers.Contract} contract — ethers contract instance (unconnected)
 * @param {string} method — contract method name
 * @param {Array}  params — method parameters
 * @returns {{ txHash: string, blockNumber: number }}
 */
async function signAndSendTransaction(userId, contract, method, params = []) {
  // Determine: admin or user wallet?
  let wallet;
  if (userId === "admin") {
    wallet = getAdminWallet();
  } else {
    wallet = await getWalletForUser(userId);
  }

  const connectedContract = contract.connect(wallet);

  const attemptTx = async () => {
    const tx = await connectedContract[method](...params);
    const receipt = await tx.wait();
    return {
      txHash: receipt.hash,
      blockNumber: Number(receipt.blockNumber),
    };
  };

  try {
    return await attemptTx();
  } catch (error) {
    // Retry once on potential network issues
    if (
      error.code === "NETWORK_ERROR" ||
      error.code === "TIMEOUT" ||
      error.message?.includes("network")
    ) {
      console.warn("[walletService] TX failed, retrying once:", error.message);
      await new Promise((r) => setTimeout(r, 2000));
      return await attemptTx();
    }
    throw error;
  }
}

/**
 * Get admin wallet address (for display in admin dashboard)
 */
function getAdminAddress() {
  return getAdminWallet().address;
}

module.exports = {
  generateWalletForUser,
  getWalletForUser,
  signAndSendTransaction,
  getAdminWallet,
  getAdminAddress,
  getProvider,
};
