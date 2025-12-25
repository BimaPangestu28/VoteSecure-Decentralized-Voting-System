/**
 * Voter-related type definitions
 */

/**
 * Voter registration status
 */
export enum RegistrationStatus {
  PENDING = "PENDING",
  VERIFIED = "VERIFIED",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  REVOKED = "REVOKED",
}

/**
 * Voter identity verification status
 */
export enum IdentityStatus {
  UNVERIFIED = "UNVERIFIED",
  PENDING = "PENDING",
  VERIFIED = "VERIFIED",
  REJECTED = "REJECTED",
}

/**
 * User account information
 */
export interface User {
  /** Unique user ID */
  id: string;
  /** Email address */
  email: string;
  /** Phone number (optional) */
  phoneNumber?: string;
  /** Whether identity has been verified */
  identityVerified: boolean;
  /** When identity was verified */
  identityVerifiedAt?: Date;
  /** Associated wallet address */
  walletAddress?: string;
  /** Whether MFA is enabled */
  mfaEnabled: boolean;
  /** Account creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
}

/**
 * Voter registration for a specific election
 */
export interface VoterRegistration {
  /** Registration ID */
  id: string;
  /** User ID */
  userId: string;
  /** Election ID */
  electionId: string;
  /** Identity commitment (Poseidon hash) */
  identityCommitment: string;
  /** Registration status */
  status: RegistrationStatus;
  /** When registration was created */
  createdAt: Date;
  /** When registration was last updated */
  updatedAt: Date;
}

/**
 * Voter identity commitment data
 * This is the off-chain data needed to generate proofs
 */
export interface VoterIdentity {
  /** Secret identity key (stored securely on device) */
  identitySecret: bigint;
  /** Identity nullifier component */
  identityNullifier: bigint;
  /** Computed identity commitment */
  commitment: string;
}

/**
 * Merkle proof for voter eligibility
 */
export interface VoterMerkleProof {
  /** The voter's commitment (leaf) */
  leaf: string;
  /** Sibling hashes for the proof path */
  pathElements: string[];
  /** Position indicators (0 = left, 1 = right) */
  pathIndices: number[];
  /** The root of the tree */
  root: string;
}

/**
 * Vote record (stored locally for verification)
 */
export interface VoteRecord {
  /** Election ID */
  electionId: string;
  /** Chosen candidate ID */
  candidateId: number;
  /** Nullifier hash (used to prevent double voting) */
  nullifierHash: string;
  /** Vote commitment (for verification) */
  voteCommitment: string;
  /** Transaction hash on blockchain */
  transactionHash: string;
  /** When vote was cast */
  votedAt: Date;
}

/**
 * Parameters for registering a voter
 */
export interface RegisterVoterParams {
  /** User ID */
  userId: string;
  /** Election ID */
  electionId: string;
  /** Identity commitment */
  identityCommitment: string;
}

/**
 * Parameters for identity verification
 */
export interface VerifyIdentityParams {
  /** Base64-encoded government ID image */
  governmentIdImage: string;
  /** Base64-encoded selfie image */
  selfieImage: string;
}
