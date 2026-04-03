import hre from "hardhat";
const { ethers } = hre;
import { createRequire } from "module";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("┌─────────────────────────────────────────┐");
  console.log("│       BatteryChain v2 — Deployment      │");
  console.log("└─────────────────────────────────────────┘");
  console.log(`Deploying with account: ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Account balance: ${ethers.formatEther(balance)} ETH\n`);

  console.log("Deploying BatteryChain contract...");
  const BatteryChain = await ethers.getContractFactory("BatteryChain");
  const contract = await BatteryChain.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`✅ BatteryChain deployed to: ${address}`);

  const deployTx = contract.deploymentTransaction();
  if (deployTx) {
    const receipt = await deployTx.wait();
    console.log(`   Block number: ${receipt.blockNumber}`);
    console.log(`   Gas used:     ${receipt.gasUsed.toString()}`);
  }

  const network = await ethers.provider.getNetwork();
  const deploymentInfo = {
    contractAddress: address,
    deployerAddress: deployer.address,
    network: hre.network.name,
    deployedAt: new Date().toISOString(),
    chainId: network.chainId.toString(),
  };

  const outputPath = join(__dirname, "..", "deployment.json");
  writeFileSync(outputPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\n📄 Deployment info saved to: ${outputPath}`);

  const backendConfigPath = join(__dirname, "..", "..", "backend", "config", "deployment.json");
  try {
    mkdirSync(dirname(backendConfigPath), { recursive: true });
    writeFileSync(backendConfigPath, JSON.stringify(deploymentInfo, null, 2));
    console.log(`📄 Also saved to backend config: ${backendConfigPath}`);
  } catch (e) {
    console.warn("Could not save to backend config path:", e.message);
  }

  console.log("\n✅ Deployment complete!");
  console.log(`\n⚠️  Set in backend/.env:`);
  console.log(`   BATTERYCHAIN_CONTRACT_ADDRESS=${address}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
