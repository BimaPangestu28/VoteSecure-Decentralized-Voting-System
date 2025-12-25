/**
 * Zero-Knowledge Proof Service
 * Handles ZK proof generation and verification
 */

import * as Storage from "@/utils/storage";
import { api } from "./api";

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
}

/**
 * Vote proof with all necessary data
 */
export interface VoteProof {
  proof: Groth16Proof;
  publicSignals: string[];
  nullifierHash: string;
  voteCommitment: string;
}

/**
 * Voter identity stored on device
 */
export interface StoredIdentity {
  identitySecret: string;
  identityNullifier: string;
  commitment: string;
}

/**
 * Get stored voter identity for an election
 */
export async function getStoredIdentity(electionId: string): Promise<StoredIdentity | null> {
  try {
    const stored = await Storage.getItemAsync(`voter_identity_${electionId}`);
    if (!stored) return null;
    return JSON.parse(stored);
  } catch (error) {
    console.error("Error getting stored identity:", error);
    return null;
  }
}

/**
 * Store voter identity for an election
 */
export async function storeVoterIdentity(
  electionId: string,
  identity: StoredIdentity
): Promise<boolean> {
  try {
    await Storage.setItemAsync(
      `voter_identity_${electionId}`,
      JSON.stringify(identity)
    );
    return true;
  } catch (error) {
    console.error("Error storing identity:", error);
    return false;
  }
}

/**
 * Delete stored voter identity
 */
export async function deleteStoredIdentity(electionId: string): Promise<boolean> {
  try {
    await Storage.deleteItemAsync(`voter_identity_${electionId}`);
    return true;
  } catch (error) {
    console.error("Error deleting identity:", error);
    return false;
  }
}

/**
 * Fetch Merkle proof from backend
 */
export async function fetchMerkleProof(
  electionId: string
): Promise<{
  merkleRoot: string;
  pathElements: string[];
  pathIndices: number[];
  externalNullifier: string;
} | null> {
  try {
    const response = await api.get<{
      merkleRoot: string;
      pathElements: string[];
      pathIndices: number[];
      externalNullifier: string;
    }>(`/voter/merkle-proof/${electionId}`);

    return response.data;
  } catch (error) {
    console.error("Error fetching Merkle proof:", error);
    return null;
  }
}

/**
 * Generate ZK proof via backend
 * In production, this could be done on-device with snarkjs
 */
export async function generateProof(
  electionId: string,
  circuitInputs: CircuitInputs
): Promise<VoteProof | null> {
  try {
    const response = await api.post<VoteProof>(
      `/voter/generate-proof/${electionId}`,
      { circuitInputs }
    );

    return response.data;
  } catch (error) {
    console.error("Error generating proof:", error);
    return null;
  }
}

/**
 * Verify a proof on-chain
 */
export async function verifyProof(
  electionId: string,
  proof: VoteProof
): Promise<boolean> {
  try {
    const response = await api.post<{ valid: boolean }>(
      `/elections/${electionId}/verify-proof`,
      proof
    );

    return response.data.valid;
  } catch (error) {
    console.error("Error verifying proof:", error);
    return false;
  }
}

/**
 * Submit vote with ZK proof to blockchain
 */
export async function submitVoteWithProof(
  electionId: string,
  candidateId: number,
  proof: VoteProof
): Promise<{
  success: boolean;
  transactionHash?: string;
  error?: string;
}> {
  try {
    const response = await api.post<{
      success: boolean;
      transactionHash: string;
    }>(`/elections/${electionId}/vote`, {
      candidateId,
      proof: proof.proof,
      publicSignals: proof.publicSignals,
      nullifierHash: proof.nullifierHash,
      voteCommitment: proof.voteCommitment,
    });

    return {
      success: true,
      transactionHash: response.data.transactionHash,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Failed to submit vote";
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Check if user has already voted in an election
 */
export async function hasVoted(electionId: string): Promise<boolean> {
  try {
    const identity = await getStoredIdentity(electionId);
    if (!identity) return false;

    const response = await api.get<{ hasVoted: boolean }>(
      `/elections/${electionId}/has-voted`,
      {
        params: { commitment: identity.commitment },
      }
    );

    return response.data.hasVoted;
  } catch (error) {
    console.error("Error checking vote status:", error);
    return false;
  }
}

/**
 * Get list of elections user is registered for
 */
export async function getRegisteredElections(): Promise<string[]> {
  const registeredElections: string[] = [];

  try {
    // Check for stored identities
    // This is a simplified version - in production, you'd track this better
    const response = await api.get<{ registrations: Array<{ electionId: string }> }>(
      "/voter/registrations"
    );

    return response.data.registrations.map((r) => r.electionId);
  } catch (error) {
    console.error("Error getting registered elections:", error);
    return registeredElections;
  }
}
