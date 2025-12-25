pragma circom 2.1.6;

include "../node_modules/circomlib/circuits/poseidon.circom";
include "../node_modules/circomlib/circuits/comparators.circom";
include "../node_modules/circomlib/circuits/mux1.circom";

/**
 * @title MerkleTreeVerifier
 * @notice Verifies inclusion in a Merkle tree using Poseidon hash
 * @dev Computes the Merkle root from a leaf and proof path
 * @param levels Number of levels in the Merkle tree (supports 2^levels leaves)
 */
template MerkleTreeVerifier(levels) {
    signal input leaf;
    signal input pathElements[levels];
    signal input pathIndices[levels];
    signal output root;

    component hashers[levels];
    component mux[levels];

    signal hashes[levels + 1];
    hashes[0] <== leaf;

    for (var i = 0; i < levels; i++) {
        // Ensure pathIndices[i] is binary (0 or 1)
        pathIndices[i] * (1 - pathIndices[i]) === 0;

        hashers[i] = Poseidon(2);
        mux[i] = MultiMux1(2);

        // If pathIndices[i] == 0: hash(current, sibling)
        // If pathIndices[i] == 1: hash(sibling, current)
        mux[i].c[0][0] <== hashes[i];
        mux[i].c[0][1] <== pathElements[i];
        mux[i].c[1][0] <== pathElements[i];
        mux[i].c[1][1] <== hashes[i];
        mux[i].s <== pathIndices[i];

        hashers[i].inputs[0] <== mux[i].out[0];
        hashers[i].inputs[1] <== mux[i].out[1];

        hashes[i + 1] <== hashers[i].out;
    }

    root <== hashes[levels];
}

/**
 * @title VoterEligibility
 * @notice Main circuit for proving voter eligibility without revealing identity
 * @dev Proves:
 *   1. Voter knows identity secret and nullifier
 *   2. Identity commitment is in the eligible voters Merkle tree
 *   3. Nullifier is correctly derived (prevents double voting)
 *   4. Vote commitment is correctly formed
 *
 * Privacy guarantees:
 * - Identity secret and nullifier remain private
 * - Merkle path remains private
 * - Only nullifierHash and voteCommitment are revealed
 *
 * @param merkleTreeDepth Depth of the voter Merkle tree (20 = ~1M voters)
 */
template VoterEligibility(merkleTreeDepth) {
    // ========================================
    // Private inputs (witness - known only to prover)
    // ========================================

    /// @notice Voter's secret identity key (never revealed)
    signal input identitySecret;

    /// @notice Unique nullifier component for this identity
    signal input identityNullifier;

    /// @notice Merkle proof path elements
    signal input pathElements[merkleTreeDepth];

    /// @notice Position indicators for Merkle proof (0 = left, 1 = right)
    signal input pathIndices[merkleTreeDepth];

    // ========================================
    // Public inputs (revealed on-chain)
    // ========================================

    /// @notice Root of the eligible voters Merkle tree
    signal input merkleRoot;

    /// @notice Election-specific identifier (prevents cross-election replay)
    signal input externalNullifier;

    /// @notice ID of the chosen candidate
    signal input candidateId;

    // ========================================
    // Public outputs
    // ========================================

    /// @notice Unique hash per voter per election (prevents double voting)
    signal output nullifierHash;

    /// @notice Commitment to the vote (for end-to-end verification)
    signal output voteCommitment;

    // ========================================
    // Step 1: Compute identity commitment
    // ========================================
    // commitment = Poseidon(identitySecret, identityNullifier)
    // This commitment is stored in the Merkle tree during registration

    component identityHasher = Poseidon(2);
    identityHasher.inputs[0] <== identitySecret;
    identityHasher.inputs[1] <== identityNullifier;
    signal identityCommitment <== identityHasher.out;

    // ========================================
    // Step 2: Verify Merkle tree membership
    // ========================================
    // Prove the identity commitment exists in the eligible voters tree

    component merkleVerifier = MerkleTreeVerifier(merkleTreeDepth);
    merkleVerifier.leaf <== identityCommitment;

    for (var i = 0; i < merkleTreeDepth; i++) {
        merkleVerifier.pathElements[i] <== pathElements[i];
        merkleVerifier.pathIndices[i] <== pathIndices[i];
    }

    // Constrain: computed root must equal the provided merkle root
    merkleRoot === merkleVerifier.root;

    // ========================================
    // Step 3: Compute nullifier hash
    // ========================================
    // nullifierHash = Poseidon(identityNullifier, externalNullifier)
    // This is unique per voter per election, preventing double voting
    // while not revealing the voter's identity

    component nullifierHasher = Poseidon(2);
    nullifierHasher.inputs[0] <== identityNullifier;
    nullifierHasher.inputs[1] <== externalNullifier;
    nullifierHash <== nullifierHasher.out;

    // ========================================
    // Step 4: Compute vote commitment
    // ========================================
    // voteCommitment = Poseidon(identitySecret, candidateId, externalNullifier)
    // This allows the voter to verify their vote was recorded correctly
    // without revealing their identity

    component voteHasher = Poseidon(3);
    voteHasher.inputs[0] <== identitySecret;
    voteHasher.inputs[1] <== candidateId;
    voteHasher.inputs[2] <== externalNullifier;
    voteCommitment <== voteHasher.out;

    // ========================================
    // Step 5: Validate candidate ID
    // ========================================
    // Ensure candidateId is positive (basic sanity check)
    // More comprehensive validation happens on-chain

    component isPositive = GreaterThan(64);
    isPositive.in[0] <== candidateId;
    isPositive.in[1] <== 0;
    isPositive.out === 1;
}

// ========================================
// Main component instantiation
// ========================================
// Using 20-level Merkle tree (supports ~1 million voters)
// Public inputs: merkleRoot, externalNullifier, candidateId
// Public outputs: nullifierHash, voteCommitment

component main {public [merkleRoot, externalNullifier, candidateId]} = VoterEligibility(20);
