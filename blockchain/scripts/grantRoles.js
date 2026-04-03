import hre from "hardhat";
const { ethers } = hre;
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const ROLE = { MANUFACTURER: 1, DISTRIBUTOR: 2, DEALER: 3 };

async function main() {
  const [admin] = await ethers.getSigners();
  console.log(`Admin: ${admin.address}`);

  const deploymentPath = join(__dirname, "..", "deployment.json");
  if (!existsSync(deploymentPath)) {
    throw new Error("deployment.json not found. Run deploy.js first.");
  }
  const deployment = JSON.parse(readFileSync(deploymentPath, "utf8"));
  console.log(`Contract: ${deployment.contractAddress}`);

  const BatteryChain = await ethers.getContractFactory("BatteryChain");
  const contract = BatteryChain.attach(deployment.contractAddress);

  const grants = [];

  if (process.env.GRANT_WALLET && process.env.GRANT_ROLE) {
    grants.push({ wallet: process.env.GRANT_WALLET, role: parseInt(process.env.GRANT_ROLE) });
  }

  if (grants.length === 0) {
    console.log("No grants configured. Set GRANT_WALLET and GRANT_ROLE env vars.");
    return;
  }

  for (const g of grants) {
    console.log(`\nGranting role ${g.role} to ${g.wallet}...`);
    const tx = await contract.grantRole(g.wallet, g.role);
    const receipt = await tx.wait();
    console.log(`✅ Done. Tx: ${receipt.hash}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  });
