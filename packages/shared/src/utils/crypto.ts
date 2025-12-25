/**
 * Cryptographic utilities for voter identity and commitments
 *
 * Uses Poseidon hash for ZK-SNARK compatibility
 */

import { poseidon2, poseidon3 } from "poseidon-lite";
import { ethers } from "ethers";

/**
 * Generate a random field element for use as a secret
 * @returns A random bigint in the BN128 scalar field
 */
export function generateRandomFieldElement(): bigint {
  const SNARK_FIELD_SIZE =
    21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  const randomBytes = ethers.randomBytes(32);
  const randomBigInt = BigInt("0x" + ethers.hexlify(randomBytes).slice(2));
  return randomBigInt % SNARK_FIELD_SIZE;
}

/**
 * Generate a new voter identity
 * @returns Object containing identity secret, nullifier, and commitment
 */
export function generateVoterIdentity(): {
  identitySecret: bigint;
  identityNullifier: bigint;
  commitment: bigint;
} {
  const identitySecret = generateRandomFieldElement();
  const identityNullifier = generateRandomFieldElement();
  const commitment = computeIdentityCommitment(identitySecret, identityNullifier);

  return {
    identitySecret,
    identityNullifier,
    commitment,
  };
}

/**
 * Compute identity commitment from secret and nullifier
 * commitment = Poseidon(identitySecret, identityNullifier)
 *
 * @param identitySecret - The voter's secret key
 * @param identityNullifier - The voter's nullifier component
 * @returns The identity commitment
 */
export function computeIdentityCommitment(
  identitySecret: bigint,
  identityNullifier: bigint
): bigint {
  return poseidon2([identitySecret, identityNullifier]);
}

/**
 * Compute nullifier hash for an election
 * nullifierHash = Poseidon(identityNullifier, externalNullifier)
 *
 * This is unique per voter per election, preventing double voting
 * while not revealing the voter's identity.
 *
 * @param identityNullifier - The voter's nullifier component
 * @param externalNullifier - The election's external nullifier (usually election ID)
 * @returns The nullifier hash
 */
export function computeNullifierHash(
  identityNullifier: bigint,
  externalNullifier: bigint
): bigint {
  return poseidon2([identityNullifier, externalNullifier]);
}

/**
 * Compute vote commitment for verification
 * voteCommitment = Poseidon(identitySecret, candidateId, externalNullifier)
 *
 * This allows the voter to verify their vote was recorded correctly
 * without revealing their identity.
 *
 * @param identitySecret - The voter's secret key
 * @param candidateId - The ID of the chosen candidate
 * @param externalNullifier - The election's external nullifier
 * @returns The vote commitment
 */
export function computeVoteCommitment(
  identitySecret: bigint,
  candidateId: bigint,
  externalNullifier: bigint
): bigint {
  return poseidon3([identitySecret, candidateId, externalNullifier]);
}

/**
 * Convert an election ID to an external nullifier
 * @param electionId - The election ID (string or number)
 * @returns The external nullifier as bigint
 */
export function electionIdToExternalNullifier(
  electionId: string | number
): bigint {
  const idString = electionId.toString();
  const hash = ethers.keccak256(ethers.toUtf8Bytes(idString));
  return BigInt(hash) %
    21888242871839275222246405745257275088548364400416034343698204186575808495617n;
}

/**
 * Derive a deterministic identity from a seed
 * Useful for testing or recovery scenarios
 *
 * @param seed - A seed string (e.g., mnemonic phrase)
 * @returns Object containing identity secret, nullifier, and commitment
 */
export function deriveIdentityFromSeed(seed: string): {
  identitySecret: bigint;
  identityNullifier: bigint;
  commitment: bigint;
} {
  const SNARK_FIELD_SIZE =
    21888242871839275222246405745257275088548364400416034343698204186575808495617n;

  // Derive identity secret
  const secretHash = ethers.keccak256(
    ethers.toUtf8Bytes(seed + ":identity_secret")
  );
  const identitySecret = BigInt(secretHash) % SNARK_FIELD_SIZE;

  // Derive identity nullifier
  const nullifierHash = ethers.keccak256(
    ethers.toUtf8Bytes(seed + ":identity_nullifier")
  );
  const identityNullifier = BigInt(nullifierHash) % SNARK_FIELD_SIZE;

  // Compute commitment
  const commitment = computeIdentityCommitment(identitySecret, identityNullifier);

  return {
    identitySecret,
    identityNullifier,
    commitment,
  };
}

/**
 * Format a bigint as a hex string with 0x prefix
 * @param value - The bigint to format
 * @param padLength - Length to pad to (default 64 = 32 bytes)
 * @returns Hex string
 */
export function toHex(value: bigint, padLength = 64): string {
  return "0x" + value.toString(16).padStart(padLength, "0");
}

/**
 * Parse a hex string to bigint
 * @param hex - The hex string (with or without 0x prefix)
 * @returns The bigint value
 */
export function fromHex(hex: string): bigint {
  const cleanHex = hex.startsWith("0x") ? hex.slice(2) : hex;
  return BigInt("0x" + cleanHex);
}

/**
 * Convert bigint to bytes32 format for smart contracts
 * @param value - The bigint value
 * @returns Bytes32 hex string
 */
export function toBytes32(value: bigint): string {
  return toHex(value, 64);
}
