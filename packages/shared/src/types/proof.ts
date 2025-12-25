/**
 * ZK proof-related type definitions
 */

/**
 * Groth16 proof structure
 */
export interface Groth16Proof {
  /** Point A (G1) */
  pi_a: [string, string, string];
  /** Point B (G2) */
  pi_b: [[string, string], [string, string], [string, string]];
  /** Point C (G1) */
  pi_c: [string, string, string];
  /** Proof protocol */
  protocol: "groth16";
  /** Curve used */
  curve: "bn128";
}

/**
 * Public signals for the voter eligibility circuit
 */
export interface VoterEligibilityPublicSignals {
  /** Merkle root of eligible voters */
  merkleRoot: string;
  /** Election-specific external nullifier */
  externalNullifier: string;
  /** Chosen candidate ID */
  candidateId: string;
  /** Computed nullifier hash (output) */
  nullifierHash: string;
  /** Vote commitment (output) */
  voteCommitment: string;
}

/**
 * Private inputs for generating a proof
 */
export interface VoterEligibilityPrivateInputs {
  /** Voter's secret identity key */
  identitySecret: bigint;
  /** Voter's nullifier component */
  identityNullifier: bigint;
  /** Merkle proof path elements */
  pathElements: bigint[];
  /** Merkle proof path indices */
  pathIndices: number[];
}

/**
 * All inputs for the voter eligibility circuit
 */
export interface VoterEligibilityCircuitInputs {
  // Private inputs
  identitySecret: string;
  identityNullifier: string;
  pathElements: string[];
  pathIndices: string[];
  // Public inputs
  merkleRoot: string;
  externalNullifier: string;
  candidateId: string;
}

/**
 * Complete vote proof ready for submission
 */
export interface VoteProof {
  /** The Groth16 proof */
  proof: Groth16Proof;
  /** Public signals array (for contract) */
  publicSignals: string[];
  /** Candidate being voted for */
  candidateId: number;
  /** Nullifier hash (prevents double voting) */
  nullifierHash: string;
  /** Vote commitment (for verification) */
  voteCommitment: string;
}

/**
 * Formatted proof for smart contract submission
 * Array format matching the contract interface
 */
export interface ContractProof {
  /** Proof elements [a0, a1, b00, b01, b10, b11, c0, c1] */
  proof: [
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
  ];
  /** Public signals [merkleRoot, nullifierHash, commitment, candidateId] */
  publicSignals: [bigint, bigint, bigint, bigint];
}

/**
 * Proof generation result
 */
export interface ProofGenerationResult {
  /** Whether proof generation was successful */
  success: boolean;
  /** The generated proof (if successful) */
  proof?: VoteProof;
  /** Error message (if failed) */
  error?: string;
  /** Time taken to generate proof (ms) */
  generationTimeMs?: number;
}

/**
 * Proof verification result
 */
export interface ProofVerificationResult {
  /** Whether the proof is valid */
  valid: boolean;
  /** Error message (if invalid) */
  error?: string;
}

/**
 * Verification key structure (from snarkjs export)
 */
export interface VerificationKey {
  protocol: "groth16";
  curve: "bn128";
  nPublic: number;
  vk_alpha_1: string[];
  vk_beta_2: string[][];
  vk_gamma_2: string[][];
  vk_delta_2: string[][];
  vk_alphabeta_12: string[][][];
  IC: string[][];
}
