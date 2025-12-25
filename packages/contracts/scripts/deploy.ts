import { ethers } from "hardhat";

/**
 * Deployment script for VoteSecure contracts
 *
 * Deploys in order:
 * 1. ZKVerifier - Proof verification contract
 * 2. VoterRegistry - Voter commitment management
 * 3. ElectionFactory - Factory for creating elections
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with account:", deployer.address);
  console.log(
    "Account balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address))
  );
  console.log("");

  // Deploy ZKVerifier
  console.log("Deploying ZKVerifier...");
  const ZKVerifier = await ethers.getContractFactory("ZKVerifier");
  const zkVerifier = await ZKVerifier.deploy();
  await zkVerifier.waitForDeployment();
  const zkVerifierAddress = await zkVerifier.getAddress();
  console.log("ZKVerifier deployed to:", zkVerifierAddress);

  // Deploy VoterRegistry
  console.log("\nDeploying VoterRegistry...");
  const VoterRegistry = await ethers.getContractFactory("VoterRegistry");
  const voterRegistry = await VoterRegistry.deploy();
  await voterRegistry.waitForDeployment();
  const voterRegistryAddress = await voterRegistry.getAddress();
  console.log("VoterRegistry deployed to:", voterRegistryAddress);

  // Deploy ElectionFactory
  console.log("\nDeploying ElectionFactory...");
  const ElectionFactory = await ethers.getContractFactory("ElectionFactory");
  const electionFactory = await ElectionFactory.deploy(
    zkVerifierAddress,
    voterRegistryAddress
  );
  await electionFactory.waitForDeployment();
  const electionFactoryAddress = await electionFactory.getAddress();
  console.log("ElectionFactory deployed to:", electionFactoryAddress);

  // Add ElectionFactory as authorized registrar in VoterRegistry
  console.log("\nConfiguring VoterRegistry...");
  await voterRegistry.addRegistrar(electionFactoryAddress);
  console.log("ElectionFactory added as authorized registrar");

  console.log("\n========================================");
  console.log("Deployment Complete!");
  console.log("========================================");
  console.log("\nContract Addresses:");
  console.log("  ZKVerifier:       ", zkVerifierAddress);
  console.log("  VoterRegistry:    ", voterRegistryAddress);
  console.log("  ElectionFactory:  ", electionFactoryAddress);
  console.log("\nSave these addresses to your .env file:");
  console.log(`  ZK_VERIFIER_ADDRESS=${zkVerifierAddress}`);
  console.log(`  VOTER_REGISTRY_ADDRESS=${voterRegistryAddress}`);
  console.log(`  ELECTION_FACTORY_ADDRESS=${electionFactoryAddress}`);

  // Verify contracts on block explorer (if not local network)
  const network = await ethers.provider.getNetwork();
  if (network.chainId !== 31337n) {
    console.log("\nWaiting for block confirmations...");
    await new Promise((resolve) => setTimeout(resolve, 30000)); // Wait 30 seconds

    console.log("\nVerifying contracts on block explorer...");
    console.log("Run the following commands:");
    console.log(
      `  npx hardhat verify --network ${network.name} ${zkVerifierAddress}`
    );
    console.log(
      `  npx hardhat verify --network ${network.name} ${voterRegistryAddress}`
    );
    console.log(
      `  npx hardhat verify --network ${network.name} ${electionFactoryAddress} ${zkVerifierAddress} ${voterRegistryAddress}`
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
