// Deploys CoffeeRegistry (which deploys the CoffeeBatch implementation it clones)
// and updates its address and chain id in the frontend's local environment.
//
//   npx hardhat node                                       # terminal 1
//   npx hardhat run scripts/deploy.js --network localhost  # terminal 2

const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

async function main() {
  if (network.name === "hardhat") {
    console.warn(
      "You are deploying to the in-process Hardhat Network, which is destroyed when this script ends. " +
        "Use '--network localhost' with 'npx hardhat node' running."
    );
  }

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const Registry = await ethers.getContractFactory("CoffeeRegistry");
  const registry = await Registry.deploy();
  await registry.deployed();
  console.log("CoffeeRegistry deployed to:", registry.address);
  console.log("CoffeeBatch implementation:", await registry.batchImplementation());

  // Local development only: register a few step type ids so the flow can be
  // tried right away. Their meaning (e.g. 0 = Harvest, 1 = Sorting...) is
  // defined off-chain by the standards body; on a real network it registers them.
  const LOCAL_STEP_TYPES = 7;
  const { chainId } = await ethers.provider.getNetwork();
  if (chainId === 31337) {
    for (let i = 0; i < LOCAL_STEP_TYPES; i++) {
      await (await registry.addStepType()).wait();
    }
    console.log(`Registered step type ids 0..${LOCAL_STEP_TYPES - 1} (local chain).`);
  }

  saveFrontendEnvironment(registry.address, chainId);
}

function saveFrontendEnvironment(registryAddress, chainId) {
  const file = path.join(__dirname, "..", "frontend", ".env.local");
  let contents = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  contents = setEnvValue(contents, "VITE_COFFEE_REGISTRY_ADDRESS", registryAddress);
  contents = setEnvValue(contents, "VITE_COFFEE_CHAIN_ID", chainId);
  fs.writeFileSync(file, contents);
  console.log("Updated", path.relative(process.cwd(), file));
}

function setEnvValue(contents, key, value) {
  const lines = contents.replace(/\r?\n+$/, "").split(/\r?\n/);
  if (lines.length === 1 && lines[0] === "") lines.length = 0;
  const assignment = `${key}=${value}`;
  const matchingLine = lines.findIndex((line) => line.startsWith(`${key}=`));

  if (matchingLine === -1) lines.push(assignment);
  else lines[matchingLine] = assignment;

  return `${lines.join("\n")}\n`;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
