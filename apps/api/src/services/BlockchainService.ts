/**
 * Blockchain Service
 * Handles all blockchain interactions for VoteSecure
 */

import { ethers } from "ethers";
import { logger } from "../config/logger";
import { environment } from "../config/environment";

// Contract ABIs
const ELECTION_ABI = [
  "function initialize(string memory _title, uint256 _startTime, uint256 _endTime, address _verifier, address _voterRegistry) external",
  "function addCandidate(string memory _name) external",
  "function startVoting() external",
  "function endVoting() external",
  "function castVote(uint256 candidateId, bytes32 nullifierHash, bytes32 commitment, uint256[8] calldata proof, bytes32[] calldata merkleProofPath) external",
  "function verifyVote(bytes32 commitment) external view returns (bool)",
  "function revealResults() external",
  "function getCandidateVotes(uint256 candidateId) external view returns (uint256)",
  "function getCandidateCount() external view returns (uint256)",
  "function getStatus() external view returns (uint8)",
  "function getTotalVotes() external view returns (uint256)",
  "function hasNullifierBeenUsed(bytes32 nullifierHash) external view returns (bool)",
  "event VoteCast(bytes32 indexed nullifierHash, bytes32 indexed commitment, uint256 candidateId)",
  "event ResultsRevealed(uint256[] voteCounts)",
];

const VOTER_REGISTRY_ABI = [
  "function registerVoter(bytes32 identityCommitment) external",
  "function registerVoters(bytes32[] calldata commitments) external",
  "function isVoterRegistered(bytes32 commitment) external view returns (bool)",
  "function getVoterCount() external view returns (uint256)",
  "function getMerkleRoot() external view returns (bytes32)",
  "function updateMerkleRoot(bytes32 newRoot) external",
  "event VoterRegistered(bytes32 indexed commitment, uint256 index)",
];

const ELECTION_FACTORY_ABI = [
  "function createElection(string memory title, uint256 startTime, uint256 endTime) external returns (address)",
  "function getElectionCount() external view returns (uint256)",
  "function getElection(uint256 index) external view returns (address)",
  "event ElectionCreated(address indexed electionAddress, string title, uint256 startTime, uint256 endTime)",
];

const ZK_VERIFIER_ABI = [
  "function verifyProof(uint256[2] calldata _pA, uint256[2][2] calldata _pB, uint256[2] calldata _pC, uint256[5] calldata _pubSignals) external view returns (bool)",
];

/**
 * Blockchain service for contract interactions
 */
export class BlockchainService {
  private provider: ethers.JsonRpcProvider;
  private signer: ethers.Wallet;
  private factoryAddress: string;
  private verifierAddress: string;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(environment.blockchain.rpcUrl);
    this.signer = new ethers.Wallet(
      environment.blockchain.privateKey,
      this.provider
    );
    this.factoryAddress = environment.blockchain.factoryAddress;
    this.verifierAddress = environment.blockchain.verifierAddress;
  }

  /**
   * Get the current signer's address
   */
  getSignerAddress(): string {
    return this.signer.address;
  }

  /**
   * Get current network info
   */
  async getNetworkInfo(): Promise<{ chainId: bigint; name: string }> {
    const network = await this.provider.getNetwork();
    return {
      chainId: network.chainId,
      name: network.name,
    };
  }

  /**
   * Create a new election on-chain
   */
  async createElection(
    title: string,
    startTime: Date,
    endTime: Date
  ): Promise<{ address: string; transactionHash: string }> {
    try {
      const factory = new ethers.Contract(
        this.factoryAddress,
        ELECTION_FACTORY_ABI,
        this.signer
      );

      const startTimestamp = Math.floor(startTime.getTime() / 1000);
      const endTimestamp = Math.floor(endTime.getTime() / 1000);

      const tx = await factory.createElection(title, startTimestamp, endTimestamp);
      const receipt = await tx.wait();

      // Find the ElectionCreated event
      const event = receipt.logs.find(
        (log: ethers.Log) =>
          log.topics[0] === ethers.id("ElectionCreated(address,string,uint256,uint256)")
      );

      if (!event) {
        throw new Error("ElectionCreated event not found");
      }

      const electionAddress = ethers.getAddress("0x" + event.topics[1].slice(26));

      logger.info(`Election created at ${electionAddress}`);

      return {
        address: electionAddress,
        transactionHash: receipt.hash,
      };
    } catch (error) {
      logger.error("Error creating election:", error);
      throw error;
    }
  }

  /**
   * Add candidate to election
   */
  async addCandidate(
    electionAddress: string,
    name: string
  ): Promise<string> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.signer
      );

      const tx = await election.addCandidate(name);
      const receipt = await tx.wait();

      logger.info(`Candidate "${name}" added to election ${electionAddress}`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error adding candidate:", error);
      throw error;
    }
  }

  /**
   * Start voting phase
   */
  async startVoting(electionAddress: string): Promise<string> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.signer
      );

      const tx = await election.startVoting();
      const receipt = await tx.wait();

      logger.info(`Voting started for election ${electionAddress}`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error starting voting:", error);
      throw error;
    }
  }

  /**
   * End voting phase
   */
  async endVoting(electionAddress: string): Promise<string> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.signer
      );

      const tx = await election.endVoting();
      const receipt = await tx.wait();

      logger.info(`Voting ended for election ${electionAddress}`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error ending voting:", error);
      throw error;
    }
  }

  /**
   * Register voter commitment
   */
  async registerVoter(
    registryAddress: string,
    commitment: string
  ): Promise<string> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.signer
      );

      const tx = await registry.registerVoter(commitment);
      const receipt = await tx.wait();

      logger.info(`Voter registered with commitment ${commitment.slice(0, 10)}...`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error registering voter:", error);
      throw error;
    }
  }

  /**
   * Register multiple voter commitments in batch
   */
  async registerVotersBatch(
    registryAddress: string,
    commitments: string[]
  ): Promise<string> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.signer
      );

      const tx = await registry.registerVoters(commitments);
      const receipt = await tx.wait();

      logger.info(`${commitments.length} voters registered in batch`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error registering voters batch:", error);
      throw error;
    }
  }

  /**
   * Update Merkle root
   */
  async updateMerkleRoot(
    registryAddress: string,
    merkleRoot: string
  ): Promise<string> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.signer
      );

      const tx = await registry.updateMerkleRoot(merkleRoot);
      const receipt = await tx.wait();

      logger.info(`Merkle root updated to ${merkleRoot.slice(0, 10)}...`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error updating Merkle root:", error);
      throw error;
    }
  }

  /**
   * Check if voter is registered
   */
  async isVoterRegistered(
    registryAddress: string,
    commitment: string
  ): Promise<boolean> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.provider
      );

      return await registry.isVoterRegistered(commitment);
    } catch (error) {
      logger.error("Error checking voter registration:", error);
      return false;
    }
  }

  /**
   * Get Merkle root from registry
   */
  async getMerkleRoot(registryAddress: string): Promise<string> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.provider
      );

      return await registry.getMerkleRoot();
    } catch (error) {
      logger.error("Error getting Merkle root:", error);
      throw error;
    }
  }

  /**
   * Verify ZK proof on-chain
   */
  async verifyProof(
    proof: {
      pi_a: string[];
      pi_b: string[][];
      pi_c: string[];
    },
    publicSignals: string[]
  ): Promise<boolean> {
    try {
      const verifier = new ethers.Contract(
        this.verifierAddress,
        ZK_VERIFIER_ABI,
        this.provider
      );

      const pA: [bigint, bigint] = [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])];
      const pB: [[bigint, bigint], [bigint, bigint]] = [
        [BigInt(proof.pi_b[0][0]), BigInt(proof.pi_b[0][1])],
        [BigInt(proof.pi_b[1][0]), BigInt(proof.pi_b[1][1])],
      ];
      const pC: [bigint, bigint] = [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])];
      const pubSignals = publicSignals.map((s) => BigInt(s));

      return await verifier.verifyProof(pA, pB, pC, pubSignals);
    } catch (error) {
      logger.error("Error verifying proof:", error);
      return false;
    }
  }

  /**
   * Cast vote with ZK proof
   */
  async castVote(
    electionAddress: string,
    candidateId: number,
    nullifierHash: string,
    commitment: string,
    proof: bigint[],
    merkleProofPath: string[]
  ): Promise<{ hash: string; success: boolean }> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.signer
      );

      const tx = await election.castVote(
        candidateId,
        nullifierHash,
        commitment,
        proof,
        merkleProofPath
      );

      const receipt = await tx.wait();

      logger.info(`Vote cast in election ${electionAddress}`);

      return {
        hash: receipt.hash,
        success: true,
      };
    } catch (error) {
      logger.error("Error casting vote:", error);
      throw error;
    }
  }

  /**
   * Check if nullifier has been used
   */
  async hasNullifierBeenUsed(
    electionAddress: string,
    nullifierHash: string
  ): Promise<boolean> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.provider
      );

      return await election.hasNullifierBeenUsed(nullifierHash);
    } catch (error) {
      logger.error("Error checking nullifier:", error);
      return false;
    }
  }

  /**
   * Verify vote on-chain
   */
  async verifyVote(
    electionAddress: string,
    commitment: string
  ): Promise<boolean> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.provider
      );

      return await election.verifyVote(commitment);
    } catch (error) {
      logger.error("Error verifying vote:", error);
      return false;
    }
  }

  /**
   * Get election status
   */
  async getElectionStatus(electionAddress: string): Promise<number> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.provider
      );

      return await election.getStatus();
    } catch (error) {
      logger.error("Error getting election status:", error);
      throw error;
    }
  }

  /**
   * Get election results
   */
  async getElectionResults(
    electionAddress: string,
    candidateCount: number
  ): Promise<Map<number, bigint>> {
    const results = new Map<number, bigint>();

    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.provider
      );

      for (let i = 0; i < candidateCount; i++) {
        const votes = await election.getCandidateVotes(i);
        results.set(i, votes);
      }

      return results;
    } catch (error) {
      logger.error("Error getting election results:", error);
      throw error;
    }
  }

  /**
   * Reveal election results
   */
  async revealResults(electionAddress: string): Promise<string> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.signer
      );

      const tx = await election.revealResults();
      const receipt = await tx.wait();

      logger.info(`Results revealed for election ${electionAddress}`);

      return receipt.hash;
    } catch (error) {
      logger.error("Error revealing results:", error);
      throw error;
    }
  }

  /**
   * Get total votes in election
   */
  async getTotalVotes(electionAddress: string): Promise<bigint> {
    try {
      const election = new ethers.Contract(
        electionAddress,
        ELECTION_ABI,
        this.provider
      );

      return await election.getTotalVotes();
    } catch (error) {
      logger.error("Error getting total votes:", error);
      throw error;
    }
  }

  /**
   * Get voter count from registry
   */
  async getVoterCount(registryAddress: string): Promise<bigint> {
    try {
      const registry = new ethers.Contract(
        registryAddress,
        VOTER_REGISTRY_ABI,
        this.provider
      );

      return await registry.getVoterCount();
    } catch (error) {
      logger.error("Error getting voter count:", error);
      throw error;
    }
  }

  /**
   * Listen for vote cast events
   */
  onVoteCast(
    electionAddress: string,
    callback: (nullifierHash: string, commitment: string, candidateId: bigint) => void
  ): void {
    const election = new ethers.Contract(
      electionAddress,
      ELECTION_ABI,
      this.provider
    );

    election.on("VoteCast", (nullifierHash, commitment, candidateId) => {
      callback(nullifierHash, commitment, candidateId);
    });
  }

  /**
   * Stop listening for events
   */
  removeAllListeners(electionAddress: string): void {
    const election = new ethers.Contract(
      electionAddress,
      ELECTION_ABI,
      this.provider
    );

    election.removeAllListeners();
  }
}

// Export singleton instance
export const blockchainService = new BlockchainService();
