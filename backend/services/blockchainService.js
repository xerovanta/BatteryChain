/**
 * blockchainService.js
 *
 * High-level blockchain interaction layer.
 * Uses walletService for signing — controllers don't touch ethers.js directly.
 */

const { ethers } = require("ethers");
const path = require("path");
const fs = require("fs");
const config = require("../config/env");
const { getProvider, signAndSendTransaction, getAdminWallet } = require("./walletService");

// ─── Contract ABI & Instance ────────────────────────────────────────────────

const ABI = [
  // Role management
  "function grantRole(address wallet, uint8 role) external",
  "function revokeRole(address wallet) external",
  "function getRole(address wallet) external view returns (uint8)",
  "function admin() external view returns (address)",

  // Manufacturer
  "function registerBattery(string serial, string model, string manufacturerName, uint256 manufactureDate, uint256 warrantyDays) external",
  "function transferToDistributor(string serial, address distributorWallet) external",

  // Distributor
  "function confirmDistributorReceipt(string serial) external",
  "function transferToDealer(string serial, address dealerWallet) external",

  // Dealer
  "function confirmDealerReceipt(string serial) external",
  "function recordCustomerSale(string serial, string customerName, uint256 saleDate) external",

  // Public reads
  "function getBattery(string serial) external view returns (string serialNumber, string model, string manufacturerName, uint256 manufactureDate, uint256 warrantyDays, uint8 currentStage, address currentCustodian, bool warrantyActive, uint256 warrantyExpiry, string customerName, uint256 saleDate, bool exists)",
  "function getBatteryHistory(string serial) external view returns (address[] froms, address[] tos, uint8[] stages, uint256[] timestamps, string[] notes)",
  "function checkWarranty(string serial) external view returns (bool active, uint256 expiry)",

  // Events
  "event BatteryRegistered(string indexed serialNumber, string model, string manufacturerName, address indexed manufacturer, uint256 manufactureDate)",
  "event TransferInitiated(string indexed serialNumber, address indexed from, address indexed to, uint8 stage)",
  "event ReceiptConfirmed(string indexed serialNumber, address indexed confirmedBy, uint8 stage)",
  "event CustomerSaleRecorded(string indexed serialNumber, string customerName, uint256 saleDate, address indexed dealer)",
  "event WarrantyActivated(string indexed serialNumber, uint256 warrantyExpiry)",
  "event RoleGranted(address indexed wallet, uint8 role)",
  "event RoleRevoked(address indexed wallet)",
];

let _contract = null;

function getContract() {
  if (!_contract) {
    const address = config.blockchain.contractAddress;
    if (!address) {
      throw new Error(
        "BATTERYCHAIN_CONTRACT_ADDRESS not set. Deploy the contract first and update .env"
      );
    }
    const provider = getProvider();
    _contract = new ethers.Contract(address, ABI, provider);
  }
  return _contract;
}

// Allow refreshing contract instance (after deployment)
function resetContract() {
  _contract = null;
}

// ─── Stage mapping ───────────────────────────────────────────────────────────
const STAGE_NAMES = [
  "manufactured",
  "transferred_to_distributor",
  "at_distributor",
  "transferred_to_dealer",
  "at_dealer",
  "sold",
];

function stageName(stageNum) {
  return STAGE_NAMES[stageNum] || "unknown";
}

// ─── Blockchain Actions ──────────────────────────────────────────────────────

/**
 * Grant a role to a wallet on-chain (called when admin approves a user)
 * Role: 1=MANUFACTURER, 2=DISTRIBUTOR, 3=DEALER
 */
async function grantRoleOnChain(walletAddress, roleNum) {
  const contract = getContract();
  const adminWallet = getAdminWallet();
  const connectedContract = contract.connect(adminWallet);

  const tx = await connectedContract.grantRole(walletAddress, roleNum);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: Number(receipt.blockNumber) };
}

/**
 * Revoke a role on-chain
 */
async function revokeRoleOnChain(walletAddress) {
  const contract = getContract();
  const adminWallet = getAdminWallet();
  const connectedContract = contract.connect(adminWallet);

  const tx = await connectedContract.revokeRole(walletAddress);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: Number(receipt.blockNumber) };
}

/**
 * Register a new battery on-chain
 */
async function registerBattery(userId, { serial, model, manufacturerName, manufactureDate, warrantyDays }) {
  const contract = getContract();
  const manufactureDateUnix = Math.floor(new Date(manufactureDate).getTime() / 1000);

  return await signAndSendTransaction(userId, contract, "registerBattery", [
    serial,
    model,
    manufacturerName,
    manufactureDateUnix,
    warrantyDays,
  ]);
}

/**
 * Manufacturer transfers battery to distributor
 */
async function transferToDistributor(userId, serial, distributorWalletAddress) {
  const contract = getContract();
  return await signAndSendTransaction(userId, contract, "transferToDistributor", [
    serial,
    distributorWalletAddress,
  ]);
}

/**
 * Distributor confirms receipt
 */
async function confirmDistributorReceipt(userId, serial) {
  const contract = getContract();
  return await signAndSendTransaction(userId, contract, "confirmDistributorReceipt", [serial]);
}

/**
 * Distributor transfers battery to dealer
 */
async function transferToDealer(userId, serial, dealerWalletAddress) {
  const contract = getContract();
  return await signAndSendTransaction(userId, contract, "transferToDealer", [
    serial,
    dealerWalletAddress,
  ]);
}

/**
 * Dealer confirms receipt
 */
async function confirmDealerReceipt(userId, serial) {
  const contract = getContract();
  return await signAndSendTransaction(userId, contract, "confirmDealerReceipt", [serial]);
}

/**
 * Dealer records customer sale and activates warranty
 */
async function recordCustomerSale(userId, serial, customerName, saleDate) {
  const contract = getContract();
  const saleDateUnix = Math.floor(new Date(saleDate).getTime() / 1000);
  return await signAndSendTransaction(userId, contract, "recordCustomerSale", [
    serial,
    customerName,
    saleDateUnix,
  ]);
}

// ─── Read Functions ──────────────────────────────────────────────────────────

/**
 * Get full battery data from blockchain
 */
async function getBattery(serial) {
  const contract = getContract();
  const b = await contract.getBattery(serial);
  if (!b.exists) return null;

  return {
    serialNumber: b.serialNumber,
    model: b.model,
    manufacturerName: b.manufacturerName,
    manufactureDate: Number(b.manufactureDate),
    warrantyDays: Number(b.warrantyDays),
    currentStage: stageName(Number(b.currentStage)),
    currentCustodian: b.currentCustodian,
    warrantyActive: b.warrantyActive,
    warrantyExpiry: Number(b.warrantyExpiry),
    customerName: b.customerName,
    saleDate: Number(b.saleDate),
    exists: b.exists,
  };
}

/**
 * Get full transfer history from blockchain
 */
async function getBatteryHistory(serial) {
  const contract = getContract();
  const h = await contract.getBatteryHistory(serial);

  const history = [];
  for (let i = 0; i < h.froms.length; i++) {
    history.push({
      from: h.froms[i],
      to: h.tos[i],
      stage: stageName(Number(h.stages[i])),
      timestamp: Number(h.timestamps[i]),
      notes: h.notes[i],
    });
  }
  return history;
}

/**
 * Check warranty status
 */
async function checkWarranty(serial) {
  const contract = getContract();
  const w = await contract.checkWarranty(serial);
  return {
    active: w.active,
    expiry: Number(w.expiry),
  };
}

module.exports = {
  getContract,
  resetContract,
  stageName,
  grantRoleOnChain,
  revokeRoleOnChain,
  registerBattery,
  transferToDistributor,
  confirmDistributorReceipt,
  transferToDealer,
  confirmDealerReceipt,
  recordCustomerSale,
  getBattery,
  getBatteryHistory,
  checkWarranty,
};
