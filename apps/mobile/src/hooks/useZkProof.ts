/**
 * Hook for generating zero-knowledge proofs
 * Uses snarkjs for proof generation with stored voter identity
 */

import { useState, useCallback } from "react";
import * as Storage from "@/utils/storage";
import { api } from "@/services/api";

interface ProofResult {
  proof: {
    pi_a: string[];
    pi_b: string[][];
    pi_c: string[];
  };
  publicSignals: string[];
  nullifierHash: string;
  voteCommitment: string;
}

interface UseZkProofReturn {
  generateProof: (electionId: string, candidateId: number) => Promise<ProofResult | null>;
  isGenerating: boolean;
  progress: number;
  error: string | null;
}

/**
 * Hook for generating ZK proofs for anonymous voting
 *
 * @returns Object with generateProof function and state
 */
export function useZkProof(): UseZkProofReturn {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const generateProof = useCallback(
    async (electionId: string, candidateId: number): Promise<ProofResult | null> => {
      setIsGenerating(true);
      setProgress(0);
      setError(null);

      try {
        // Step 1: Retrieve stored voter identity (10%)
        setProgress(10);
        const storedIdentity = await Storage.getItemAsync(`voter_identity_${electionId}`);

        if (!storedIdentity) {
          throw new Error("Voter identity not found. Please register for this election first.");
        }

        const identity = JSON.parse(storedIdentity);
        setProgress(20);

        // Step 2: Fetch Merkle proof from backend (30%)
        setProgress(30);
        const merkleResponse = await api.get<{
          merkleRoot: string;
          pathElements: string[];
          pathIndices: number[];
          externalNullifier: string;
        }>(`/voter/merkle-proof/${electionId}`);

        const { merkleRoot, pathElements, pathIndices, externalNullifier } = merkleResponse.data;
        setProgress(40);

        // Step 3: Prepare circuit inputs (50%)
        setProgress(50);
        const circuitInputs = {
          identitySecret: identity.identitySecret,
          identityNullifier: identity.identityNullifier,
          pathElements,
          pathIndices,
          merkleRoot,
          externalNullifier,
          candidateId: candidateId.toString(),
        };

        // Step 4: Generate proof via backend (60-90%)
        // In production, this would use snarkjs directly on device
        // For now, we delegate to backend for proof generation
        setProgress(60);

        const proofResponse = await api.post<{
          proof: ProofResult["proof"];
          publicSignals: string[];
          nullifierHash: string;
          voteCommitment: string;
        }>(`/voter/generate-proof/${electionId}`, {
          circuitInputs,
        });

        setProgress(90);

        const result: ProofResult = {
          proof: proofResponse.data.proof,
          publicSignals: proofResponse.data.publicSignals,
          nullifierHash: proofResponse.data.nullifierHash,
          voteCommitment: proofResponse.data.voteCommitment,
        };

        setProgress(100);
        return result;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to generate proof";
        setError(errorMessage);
        return null;
      } finally {
        setIsGenerating(false);
      }
    },
    []
  );

  return {
    generateProof,
    isGenerating,
    progress,
    error,
  };
}
