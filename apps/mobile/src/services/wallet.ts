/**
 * Wallet Service
 * Handles blockchain wallet operations and transactions
 */

import * as Storage from "@/utils/storage";
import { ethers } from "ethers";

// Contract ABIs (simplified for mobile)
const ELECTION_ABI = [
  "function castVote(uint256 candidateId, bytes32 nullifierHash, bytes32 commitment, uint256[8] calldata proof, bytes32[] calldata merkleProofPath) external",
  "function verifyVote(bytes32 commitment) external view returns (bool)",
  "function getCandidateVotes(uint256 candidateId) external view returns (uint256)",
  "function getStatus() external view returns (uint8)",
  "function getTotalVotes() external view returns (uint256)",
  "event VoteCast(bytes32 indexed nullifierHash, bytes32 indexed commitment, uint256 candidateId)",
];

const VOTER_REGISTRY_ABI = [
  "function registerVoter(bytes32 identityCommitment) external",
  "function isVoterRegistered(bytes32 commitment) external view returns (bool)",
  "function getVoterCount() external view returns (uint256)",
  "function getMerkleRoot() external view returns (bytes32)",
];

// Storage keys
const WALLET_KEY = "votesecure_wallet";

// Network configuration
export const NETWORKS = {
  polygon: {
    name: "Polygon Mainnet",
    chainId: 137,
    rpcUrl: "https://polygon-rpc.com",
    explorer: "https://polygonscan.com",
    currency: "MATIC",
  },
  polygonAmoy: {
    name: "Polygon Amoy Testnet",
    chainId: 80002,
    rpcUrl: "https://rpc-amoy.polygon.technology",
    explorer: "https://amoy.polygonscan.com",
    currency: "MATIC",
  },
} as const;

export type NetworkName = keyof typeof NETWORKS;

/**
 * Get provider for specified network
 */
export function getProvider(network: NetworkName = "polygonAmoy"): ethers.JsonRpcProvider {
  const config = NETWORKS[network];
  return new ethers.JsonRpcProvider(config.rpcUrl, {
    name: config.name,
    chainId: config.chainId,
  });
}

/**
 * Get signer from stored wallet
 */
export async function getSigner(
  network: NetworkName = "polygonAmoy"
): Promise<ethers.Wallet | null> {
  try {
    const stored = await Storage.getItemAsync(WALLET_KEY);
    if (!stored) return null;

    const { encryptedMnemonic } = JSON.parse(stored);
    const provider = getProvider(network);
    return ethers.Wallet.fromPhrase(encryptedMnemonic).connect(provider);
  } catch (error) {
    console.error("Error getting signer:", error);
    return null;
  }
}

/**
 * Get wallet balance
 */
export async function getBalance(
  address: string,
  network: NetworkName = "polygonAmoy"
): Promise<string> {
  try {
    const provider = getProvider(network);
    const balance = await provider.getBalance(address);
    return ethers.formatEther(balance);
  } catch (error) {
    console.error("Error getting balance:", error);
    return "0";
  }
}

/**
 * Get Election contract instance
 */
export function getElectionContract(
  contractAddress: string,
  signerOrProvider: ethers.Signer | ethers.Provider
): ethers.Contract {
  return new ethers.Contract(contractAddress, ELECTION_ABI, signerOrProvider);
}

/**
 * Get VoterRegistry contract instance
 */
export function getVoterRegistryContract(
  contractAddress: string,
  signerOrProvider: ethers.Signer | ethers.Provider
): ethers.Contract {
  return new ethers.Contract(contractAddress, VOTER_REGISTRY_ABI, signerOrProvider);
}

/**
 * Cast vote on-chain
 */
export async function castVoteOnChain(
  electionAddress: string,
  candidateId: number,
  nullifierHash: string,
  commitment: string,
  proof: string[],
  merkleProofPath: string[],
  network: NetworkName = "polygonAmoy"
): Promise<{ hash: string; success: boolean }> {
  const signer = await getSigner(network);
  if (!signer) {
    throw new Error("Wallet not connected");
  }

  const contract = getElectionContract(electionAddress, signer);

  try {
    // Convert proof array to uint256[8]
    const proofArray = proof.map((p) => BigInt(p));

    const tx = await contract.castVote(
      candidateId,
      nullifierHash,
      commitment,
      proofArray,
      merkleProofPath
    );

    const receipt = await tx.wait();

    return {
      hash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error("Error casting vote:", error);
    throw error;
  }
}

/**
 * Verify vote on-chain
 */
export async function verifyVoteOnChain(
  electionAddress: string,
  commitment: string,
  network: NetworkName = "polygonAmoy"
): Promise<boolean> {
  try {
    const provider = getProvider(network);
    const contract = getElectionContract(electionAddress, provider);
    return await contract.verifyVote(commitment);
  } catch (error) {
    console.error("Error verifying vote:", error);
    return false;
  }
}

/**
 * Get election results from chain
 */
export async function getElectionResults(
  electionAddress: string,
  candidateIds: number[],
  network: NetworkName = "polygonAmoy"
): Promise<Map<number, bigint>> {
  const results = new Map<number, bigint>();

  try {
    const provider = getProvider(network);
    const contract = getElectionContract(electionAddress, provider);

    for (const candidateId of candidateIds) {
      const votes = await contract.getCandidateVotes(candidateId);
      results.set(candidateId, votes);
    }

    return results;
  } catch (error) {
    console.error("Error getting election results:", error);
    return results;
  }
}

/**
 * Get election status from chain
 */
export async function getElectionStatus(
  electionAddress: string,
  network: NetworkName = "polygonAmoy"
): Promise<number> {
  try {
    const provider = getProvider(network);
    const contract = getElectionContract(electionAddress, provider);
    return await contract.getStatus();
  } catch (error) {
    console.error("Error getting election status:", error);
    return 0;
  }
}

/**
 * Register voter commitment on-chain
 */
export async function registerVoterOnChain(
  registryAddress: string,
  commitment: string,
  network: NetworkName = "polygonAmoy"
): Promise<{ hash: string; success: boolean }> {
  const signer = await getSigner(network);
  if (!signer) {
    throw new Error("Wallet not connected");
  }

  const contract = getVoterRegistryContract(registryAddress, signer);

  try {
    const tx = await contract.registerVoter(commitment);
    const receipt = await tx.wait();

    return {
      hash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error("Error registering voter:", error);
    throw error;
  }
}

/**
 * Check if voter is registered on-chain
 */
export async function isVoterRegisteredOnChain(
  registryAddress: string,
  commitment: string,
  network: NetworkName = "polygonAmoy"
): Promise<boolean> {
  try {
    const provider = getProvider(network);
    const contract = getVoterRegistryContract(registryAddress, provider);
    return await contract.isVoterRegistered(commitment);
  } catch (error) {
    console.error("Error checking voter registration:", error);
    return false;
  }
}

/**
 * Get transaction explorer URL
 */
export function getTransactionUrl(
  hash: string,
  network: NetworkName = "polygonAmoy"
): string {
  const config = NETWORKS[network];
  return `${config.explorer}/tx/${hash}`;
}

/**
 * Get address explorer URL
 */
export function getAddressUrl(
  address: string,
  network: NetworkName = "polygonAmoy"
): string {
  const config = NETWORKS[network];
  return `${config.explorer}/address/${address}`;
}

/**
 * Estimate gas for vote transaction
 */
export async function estimateVoteGas(
  electionAddress: string,
  candidateId: number,
  nullifierHash: string,
  commitment: string,
  proof: string[],
  merkleProofPath: string[],
  network: NetworkName = "polygonAmoy"
): Promise<bigint> {
  const signer = await getSigner(network);
  if (!signer) {
    throw new Error("Wallet not connected");
  }

  const contract = getElectionContract(electionAddress, signer);
  const proofArray = proof.map((p) => BigInt(p));

  return await contract.castVote.estimateGas(
    candidateId,
    nullifierHash,
    commitment,
    proofArray,
    merkleProofPath
  );
}
