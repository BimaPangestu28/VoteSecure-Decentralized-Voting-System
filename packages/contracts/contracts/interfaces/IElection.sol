// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IElection
 * @notice Interface for election management with ZK-SNARK voter anonymity
 * @dev Defines the core functionality for a single election instance
 */
interface IElection {
    /**
     * @notice Candidate information structure
     * @param id Unique candidate identifier
     * @param name Candidate display name
     * @param description Candidate description or platform
     * @param voteCount Number of votes received
     * @param isActive Whether the candidate is active
     */
    struct Candidate {
        uint256 id;
        string name;
        string description;
        uint256 voteCount;
        bool isActive;
    }

    /**
     * @notice Election configuration structure
     * @param title Election title
     * @param description Election description
     * @param startTime Voting start timestamp
     * @param endTime Voting end timestamp
     * @param registrationDeadline Voter registration deadline
     * @param resultsRevealed Whether results have been revealed
     * @param merkleRoot Root of eligible voters Merkle tree
     */
    struct ElectionConfig {
        string title;
        string description;
        uint256 startTime;
        uint256 endTime;
        uint256 registrationDeadline;
        bool resultsRevealed;
        bytes32 merkleRoot;
    }

    /**
     * @notice Emitted when a vote is successfully cast
     * @param nullifierHash Unique hash preventing double voting
     * @param commitment Vote commitment for verification
     * @param timestamp When the vote was cast
     */
    event VoteCast(
        bytes32 indexed nullifierHash,
        bytes32 commitment,
        uint256 timestamp
    );

    /**
     * @notice Emitted when a candidate is added
     * @param candidateId The candidate's ID
     * @param name The candidate's name
     */
    event CandidateAdded(uint256 indexed candidateId, string name);

    /**
     * @notice Emitted when election results are revealed
     * @param voteCounts Array of vote counts per candidate
     */
    event ResultsRevealed(uint256[] voteCounts);

    /**
     * @notice Emitted when Merkle root is updated
     * @param newRoot The new Merkle root
     */
    event MerkleRootUpdated(bytes32 newRoot);

    /**
     * @notice Cast a vote using ZK proof for eligibility
     * @param candidateId The ID of the chosen candidate
     * @param nullifierHash Hash to prevent double voting
     * @param commitment Vote commitment for verification
     * @param proof ZK-SNARK proof of eligibility
     * @param merkleProofPath Merkle proof elements (unused in some implementations)
     */
    function castVote(
        uint256 candidateId,
        bytes32 nullifierHash,
        bytes32 commitment,
        uint256[8] calldata proof,
        bytes32[] calldata merkleProofPath
    ) external;

    /**
     * @notice Verify a vote was recorded correctly
     * @param commitment The vote commitment to verify
     * @return exists Whether the vote exists
     */
    function verifyVote(bytes32 commitment) external view returns (bool exists);

    /**
     * @notice Reveal election results after election ends
     */
    function revealResults() external;

    /**
     * @notice Add a candidate to the election
     * @param name Candidate name
     * @param description Candidate description
     */
    function addCandidate(
        string calldata name,
        string calldata description
    ) external;

    /**
     * @notice Update the Merkle root of eligible voters
     * @param newRoot New Merkle root
     */
    function updateMerkleRoot(bytes32 newRoot) external;

    /**
     * @notice Get election results after reveal
     * @return candidates Array of candidates with vote counts
     */
    function getResults() external view returns (Candidate[] memory candidates);

    /**
     * @notice Check if voting is currently open
     * @return isOpen True if voting is active
     */
    function isVotingOpen() external view returns (bool isOpen);

    /**
     * @notice Get current election configuration
     * @return config The election configuration
     */
    function config() external view returns (ElectionConfig memory);

    /**
     * @notice Get candidate information
     * @param candidateId The candidate ID
     * @return candidate The candidate data
     */
    function candidates(
        uint256 candidateId
    ) external view returns (Candidate memory candidate);

    /**
     * @notice Check if a nullifier has been used
     * @param nullifierHash The nullifier hash to check
     * @return used True if already used
     */
    function usedNullifiers(
        bytes32 nullifierHash
    ) external view returns (bool used);

    /**
     * @notice Get total number of candidates
     * @return count Number of candidates
     */
    function candidateCount() external view returns (uint256 count);

    /**
     * @notice Get total number of votes cast
     * @return count Number of votes
     */
    function totalVotes() external view returns (uint256 count);
}
