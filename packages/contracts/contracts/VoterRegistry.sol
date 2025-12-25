// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "./interfaces/IVoterRegistry.sol";

/**
 * @title VoterRegistry
 * @notice Manages voter registration and eligibility commitments
 * @dev Stores identity commitments without revealing voter identity
 *
 * Key features:
 * - Stores voter identity commitments (Poseidon hash)
 * - Manages per-election Merkle trees of eligible voters
 * - Supports batch registration for efficiency
 * - Provides membership verification via Merkle proofs
 */
contract VoterRegistry is IVoterRegistry, Ownable {
    /// @notice Election ID => Merkle root of eligible voters
    mapping(uint256 => bytes32) private _electionMerkleRoots;

    /// @notice Commitment => VoterCommitment data
    mapping(bytes32 => VoterCommitment) private _commitments;

    /// @notice Election ID => Array of commitments for that election
    mapping(uint256 => bytes32[]) private _electionCommitments;

    /// @notice Authorized registrars who can register voters
    mapping(address => bool) public authorizedRegistrars;

    error AlreadyRegistered();
    error NotAuthorized();
    error InvalidCommitment();

    modifier onlyAuthorized() {
        if (!authorizedRegistrars[msg.sender] && msg.sender != owner())
            revert NotAuthorized();
        _;
    }

    constructor() Ownable(msg.sender) {
        authorizedRegistrars[msg.sender] = true;
    }

    /**
     * @notice Add an authorized registrar
     * @param registrar Address to authorize
     */
    function addRegistrar(address registrar) external onlyOwner {
        authorizedRegistrars[registrar] = true;
    }

    /**
     * @notice Remove an authorized registrar
     * @param registrar Address to remove authorization from
     */
    function removeRegistrar(address registrar) external onlyOwner {
        authorizedRegistrars[registrar] = false;
    }

    /**
     * @notice Register a voter commitment for an election
     * @param commitment Poseidon hash commitment of (identitySecret, identityNullifier)
     * @param electionId Election identifier
     */
    function registerVoter(
        bytes32 commitment,
        uint256 electionId
    ) external override onlyAuthorized {
        if (commitment == bytes32(0)) revert InvalidCommitment();
        if (_commitments[commitment].commitment != bytes32(0))
            revert AlreadyRegistered();

        _commitments[commitment] = VoterCommitment({
            commitment: commitment,
            registeredAt: block.timestamp,
            isRevoked: false
        });

        _electionCommitments[electionId].push(commitment);

        emit VoterRegistered(commitment, electionId);
    }

    /**
     * @notice Batch register multiple voter commitments
     * @param commitments Array of commitments
     * @param electionId Election identifier
     */
    function batchRegisterVoters(
        bytes32[] calldata commitments,
        uint256 electionId
    ) external override onlyAuthorized {
        uint256 length = commitments.length;
        for (uint256 i = 0; i < length; i++) {
            bytes32 commitment = commitments[i];
            if (
                commitment != bytes32(0) &&
                _commitments[commitment].commitment == bytes32(0)
            ) {
                _commitments[commitment] = VoterCommitment({
                    commitment: commitment,
                    registeredAt: block.timestamp,
                    isRevoked: false
                });
                _electionCommitments[electionId].push(commitment);
                emit VoterRegistered(commitment, electionId);
            }
        }
    }

    /**
     * @notice Revoke a voter's registration
     * @param commitment Voter commitment to revoke
     * @param electionId Election identifier
     */
    function revokeVoter(
        bytes32 commitment,
        uint256 electionId
    ) external onlyAuthorized {
        if (_commitments[commitment].commitment == bytes32(0))
            revert InvalidCommitment();

        _commitments[commitment].isRevoked = true;

        emit VoterRevoked(commitment, electionId);
    }

    /**
     * @notice Update the Merkle root for an election
     * @dev Called after voter registration closes to finalize eligible voters
     * @param electionId Election identifier
     * @param newRoot New Merkle root computed off-chain from all commitments
     */
    function updateMerkleRoot(
        uint256 electionId,
        bytes32 newRoot
    ) external override onlyAuthorized {
        _electionMerkleRoots[electionId] = newRoot;
        emit MerkleRootUpdated(electionId, newRoot);
    }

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
    ) external view override returns (bool isValid) {
        return
            MerkleProof.verify(
                proof,
                _electionMerkleRoots[electionId],
                commitment
            );
    }

    /**
     * @notice Get the Merkle root for an election
     * @param electionId Election identifier
     * @return root The Merkle root
     */
    function electionMerkleRoots(
        uint256 electionId
    ) external view override returns (bytes32 root) {
        return _electionMerkleRoots[electionId];
    }

    /**
     * @notice Get the number of registered voters for an election
     * @param electionId Election identifier
     * @return count Number of registered voters
     */
    function getCommitmentCount(
        uint256 electionId
    ) external view override returns (uint256 count) {
        return _electionCommitments[electionId].length;
    }

    /**
     * @notice Get voter commitment details
     * @param commitment The commitment to query
     * @return VoterCommitment struct
     */
    function getCommitment(
        bytes32 commitment
    ) external view returns (VoterCommitment memory) {
        return _commitments[commitment];
    }

    /**
     * @notice Check if a commitment is registered and not revoked
     * @param commitment The commitment to check
     * @return isActive True if registered and not revoked
     */
    function isActiveCommitment(
        bytes32 commitment
    ) external view returns (bool isActive) {
        VoterCommitment memory vc = _commitments[commitment];
        return vc.commitment != bytes32(0) && !vc.isRevoked;
    }

    /**
     * @notice Get all commitments for an election
     * @dev Use with caution on large elections due to gas costs
     * @param electionId Election identifier
     * @return Array of commitments
     */
    function getElectionCommitments(
        uint256 electionId
    ) external view returns (bytes32[] memory) {
        return _electionCommitments[electionId];
    }
}
