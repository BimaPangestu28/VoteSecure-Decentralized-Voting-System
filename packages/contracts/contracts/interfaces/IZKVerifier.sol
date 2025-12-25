// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IZKVerifier
 * @notice Interface for ZK-SNARK proof verification
 * @dev Implementations verify Groth16 proofs for voter eligibility
 */
interface IZKVerifier {
    /**
     * @notice Verify a Groth16 ZK-SNARK proof
     * @param proof Array of 8 uint256 values representing the proof [a[0], a[1], b[0][0], b[0][1], b[1][0], b[1][1], c[0], c[1]]
     * @param publicSignals Public inputs to the circuit [merkleRoot, nullifierHash, commitment, candidateId]
     * @return valid True if the proof is valid, false otherwise
     */
    function verifyProof(
        uint256[8] calldata proof,
        uint256[4] memory publicSignals
    ) external view returns (bool valid);
}
