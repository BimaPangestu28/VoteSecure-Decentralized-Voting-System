// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IVoterRegistry
 * @notice Interface for voter registration and eligibility management
 * @dev Manages voter identity commitments without revealing actual identities
 */
interface IVoterRegistry {
    /**
     * @notice Voter commitment data structure
     * @param commitment Poseidon hash commitment of voter identity
     * @param registeredAt Timestamp when voter was registered
     * @param isRevoked Whether the voter registration has been revoked
     */
    struct VoterCommitment {
        bytes32 commitment;
        uint256 registeredAt;
        bool isRevoked;
    }

    /**
     * @notice Emitted when a voter is registered for an election
     * @param commitment The voter's identity commitment
     * @param electionId The election identifier
     */
    event VoterRegistered(bytes32 indexed commitment, uint256 indexed electionId);

    /**
     * @notice Emitted when a voter registration is revoked
     * @param commitment The voter's identity commitment
     * @param electionId The election identifier
     */
    event VoterRevoked(bytes32 indexed commitment, uint256 indexed electionId);

    /**
     * @notice Emitted when Merkle root is updated for an election
     * @param electionId The election identifier
     * @param newRoot The new Merkle root
     */
    event MerkleRootUpdated(uint256 indexed electionId, bytes32 newRoot);

    /**
     * @notice Register a voter commitment for an election
     * @param commitment Poseidon hash commitment
     * @param electionId Election identifier
     */
    function registerVoter(bytes32 commitment, uint256 electionId) external;

    /**
     * @notice Batch register multiple voter commitments
     * @param commitments Array of commitments
     * @param electionId Election identifier
     */
    function batchRegisterVoters(
        bytes32[] calldata commitments,
        uint256 electionId
    ) external;

    /**
     * @notice Update the Merkle root for an election
     * @param electionId Election identifier
     * @param newRoot New Merkle root
     */
    function updateMerkleRoot(uint256 electionId, bytes32 newRoot) external;

    /**
     * @notice Verify a commitment is in the Merkle tree
     * @param electionId Election identifier
     * @param commitment Voter commitment
     * @param proof Merkle proof
     * @return isValid True if the commitment is in the tree
     */
    function verifyMembership(
        uint256 electionId,
        bytes32 commitment,
        bytes32[] calldata proof
    ) external view returns (bool isValid);

    /**
     * @notice Get the Merkle root for an election
     * @param electionId Election identifier
     * @return root The Merkle root
     */
    function electionMerkleRoots(
        uint256 electionId
    ) external view returns (bytes32 root);

    /**
     * @notice Get the number of registered voters for an election
     * @param electionId Election identifier
     * @return count Number of registered voters
     */
    function getCommitmentCount(
        uint256 electionId
    ) external view returns (uint256 count);
}
