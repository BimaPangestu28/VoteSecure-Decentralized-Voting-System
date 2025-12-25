/**
 * Proof Service
 * Handles zero-knowledge proof generation and verification
 */

import * as snarkjs from "snarkjs";
import * as path from "path";
import * as fs from "fs";
import { logger } from "../config/logger";
import { environment } from "../config/environment";
import { blockchainService } from "./BlockchainService";

/**
 * Circuit inputs for voter eligibility proof
 */
export interface CircuitInputs {
  identitySecret: string;
  identityNullifier: string;
  pathElements: string[];
  pathIndices: number[];
  merkleRoot: string;
  externalNullifier: string;
  candidateId: string;
}

/**
 * Generated proof structure (Groth16)
 */
export interface Groth16Proof {
  pi_a: string[];
  pi_b: string[][];
  pi_c: string[];
  protocol: string;
  curve: string;
}

/**
 * Proof result with public signals
 */
export interface ProofResult {
  proof: Groth16Proof;
  publicSignals: string[];
  nullifierHash: string;
  voteCommitment: string;
}

/**
 * Proof service for ZK proof operations
 */
export class ProofService {
  private wasmPath: string;
  private zkeyPath: string;
  private vkeyPath: string;
  private circuitsReady: boolean = false;

  constructor() {
    const circuitsDir = environment.circuits.path;
    this.wasmPath = path.join(circuitsDir, "voterEligibility.wasm");
    this.zkeyPath = path.join(circuitsDir, "voterEligibility.zkey");
    this.vkeyPath = path.join(circuitsDir, "verification_key.json");
  }

  /**
   * Check if circuit files are available
   */
  async checkCircuitsReady(): Promise<boolean> {
    try {
      const wasmExists = fs.existsSync(this.wasmPath);
      const zkeyExists = fs.existsSync(this.zkeyPath);
      const vkeyExists = fs.existsSync(this.vkeyPath);

      this.circuitsReady = wasmExists && zkeyExists && vkeyExists;

      if (!this.circuitsReady) {
        logger.warn("Circuit files not found. Proof generation will be unavailable.");
        logger.warn(`Expected paths: ${this.wasmPath}, ${this.zkeyPath}, ${this.vkeyPath}`);
      }

      return this.circuitsReady;
    } catch (error) {
      logger.error("Error checking circuit files:", error);
      return false;
    }
  }

  /**
   * Generate zero-knowledge proof for voter eligibility
   */
  async generateProof(inputs: CircuitInputs): Promise<ProofResult> {
    if (!this.circuitsReady) {
      await this.checkCircuitsReady();
    }

    if (!this.circuitsReady) {
      throw new Error("Circuit files not available for proof generation");
    }

    try {
      logger.info("Generating ZK proof...");

      // Prepare circuit inputs
      const circuitInputs = {
        identitySecret: BigInt(inputs.identitySecret),
        identityNullifier: BigInt(inputs.identityNullifier),
        pathElements: inputs.pathElements.map((e) => BigInt(e)),
        pathIndices: inputs.pathIndices,
        merkleRoot: BigInt(inputs.merkleRoot),
        externalNullifier: BigInt(inputs.externalNullifier),
        candidateId: BigInt(inputs.candidateId),
      };

      // Generate proof using snarkjs
      const { proof, publicSignals } = await snarkjs.groth16.fullProve(
        circuitInputs,
        this.wasmPath,
        this.zkeyPath
      );

      logger.info("ZK proof generated successfully");

      // Extract nullifier hash and vote commitment from public signals
      // Public signals order: [merkleRoot, nullifierHash, voteCommitment, externalNullifier, candidateId]
      const nullifierHash = publicSignals[1];
      const voteCommitment = publicSignals[2];

      return {
        proof: {
          pi_a: proof.pi_a.map((x: bigint) => x.toString()),
          pi_b: proof.pi_b.map((row: bigint[]) =>
            row.map((x: bigint) => x.toString())
          ),
          pi_c: proof.pi_c.map((x: bigint) => x.toString()),
          protocol: proof.protocol,
          curve: proof.curve,
        },
        publicSignals: publicSignals.map((s: bigint) => s.toString()),
        nullifierHash,
        voteCommitment,
      };
    } catch (error) {
      logger.error("Error generating proof:", error);
      throw new Error("Failed to generate zero-knowledge proof");
    }
  }

  /**
   * Verify proof locally using snarkjs
   */
  async verifyProofLocally(
    proof: Groth16Proof,
    publicSignals: string[]
  ): Promise<boolean> {
    if (!this.circuitsReady) {
      await this.checkCircuitsReady();
    }

    if (!fs.existsSync(this.vkeyPath)) {
      throw new Error("Verification key not available");
    }

    try {
      const vkey = JSON.parse(fs.readFileSync(this.vkeyPath, "utf8"));

      const proofForVerification = {
        pi_a: proof.pi_a,
        pi_b: proof.pi_b,
        pi_c: proof.pi_c,
        protocol: proof.protocol || "groth16",
        curve: proof.curve || "bn128",
      };

      const isValid = await snarkjs.groth16.verify(
        vkey,
        publicSignals,
        proofForVerification
      );

      logger.info(`Proof verification result: ${isValid}`);

      return isValid;
    } catch (error) {
      logger.error("Error verifying proof locally:", error);
      return false;
    }
  }

  /**
   * Verify proof on-chain
   */
  async verifyProofOnChain(
    proof: Groth16Proof,
    publicSignals: string[]
  ): Promise<boolean> {
    try {
      return await blockchainService.verifyProof(
        {
          pi_a: proof.pi_a,
          pi_b: proof.pi_b,
          pi_c: proof.pi_c,
        },
        publicSignals
      );
    } catch (error) {
      logger.error("Error verifying proof on-chain:", error);
      return false;
    }
  }

  /**
   * Convert proof to format for smart contract
   */
  formatProofForContract(proof: Groth16Proof): bigint[] {
    return [
      BigInt(proof.pi_a[0]),
      BigInt(proof.pi_a[1]),
      BigInt(proof.pi_b[0][0]),
      BigInt(proof.pi_b[0][1]),
      BigInt(proof.pi_b[1][0]),
      BigInt(proof.pi_b[1][1]),
      BigInt(proof.pi_c[0]),
      BigInt(proof.pi_c[1]),
    ];
  }

  /**
   * Generate proof and submit vote in one call
   */
  async generateAndSubmitVote(
    electionAddress: string,
    inputs: CircuitInputs,
    merkleProofPath: string[]
  ): Promise<{
    success: boolean;
    transactionHash?: string;
    nullifierHash?: string;
    voteCommitment?: string;
    error?: string;
  }> {
    try {
      // Generate proof
      const proofResult = await this.generateProof(inputs);

      // Verify proof locally first
      const isValidLocally = await this.verifyProofLocally(
        proofResult.proof,
        proofResult.publicSignals
      );

      if (!isValidLocally) {
        return {
          success: false,
          error: "Proof verification failed locally",
        };
      }

      // Format proof for contract
      const contractProof = this.formatProofForContract(proofResult.proof);

      // Submit vote on-chain
      const result = await blockchainService.castVote(
        electionAddress,
        parseInt(inputs.candidateId),
        proofResult.nullifierHash,
        proofResult.voteCommitment,
        contractProof,
        merkleProofPath
      );

      return {
        success: result.success,
        transactionHash: result.hash,
        nullifierHash: proofResult.nullifierHash,
        voteCommitment: proofResult.voteCommitment,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      logger.error("Error in generateAndSubmitVote:", error);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get verification key for client-side verification
   */
  getVerificationKey(): object | null {
    try {
      if (!fs.existsSync(this.vkeyPath)) {
        return null;
      }
      return JSON.parse(fs.readFileSync(this.vkeyPath, "utf8"));
    } catch (error) {
      logger.error("Error reading verification key:", error);
      return null;
    }
  }

  /**
   * Validate circuit inputs before proof generation
   */
  validateInputs(inputs: CircuitInputs): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check required fields
    if (!inputs.identitySecret) {
      errors.push("identitySecret is required");
    }
    if (!inputs.identityNullifier) {
      errors.push("identityNullifier is required");
    }
    if (!inputs.merkleRoot) {
      errors.push("merkleRoot is required");
    }
    if (!inputs.externalNullifier) {
      errors.push("externalNullifier is required");
    }
    if (!inputs.candidateId) {
      errors.push("candidateId is required");
    }

    // Validate path elements match expected tree depth
    const expectedDepth = environment.merkleTree.depth;
    if (inputs.pathElements.length !== expectedDepth) {
      errors.push(
        `pathElements should have ${expectedDepth} elements, got ${inputs.pathElements.length}`
      );
    }
    if (inputs.pathIndices.length !== expectedDepth) {
      errors.push(
        `pathIndices should have ${expectedDepth} elements, got ${inputs.pathIndices.length}`
      );
    }

    // Validate path indices are 0 or 1
    for (const index of inputs.pathIndices) {
      if (index !== 0 && index !== 1) {
        errors.push("pathIndices must be 0 or 1");
        break;
      }
    }

    // Try to parse as BigInt to validate format
    try {
      BigInt(inputs.identitySecret);
      BigInt(inputs.identityNullifier);
      BigInt(inputs.merkleRoot);
      BigInt(inputs.externalNullifier);
      BigInt(inputs.candidateId);
    } catch {
      errors.push("Invalid number format in inputs");
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

// Export singleton instance
export const proofService = new ProofService();
