// Deploys CoffeeRegistry. Its constructor deploys the CoffeeBatch implementation
// that every batch is cloned from, so this is the only contract to deploy.
//
//   npx hardhat ignition deploy ignition/modules/CoffeeRegistry.js --network localhost
//
// To also point the frontend at the new registry, use scripts/deploy.js instead.

const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("CoffeeRegistryModule", (m) => {
  const registry = m.contract("CoffeeRegistry");
  return { registry };
});
