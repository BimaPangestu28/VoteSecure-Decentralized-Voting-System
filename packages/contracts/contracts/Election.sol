// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./interfaces/IElection.sol";
import "./interfaces/IZKVerifier.sol";
import "./interfaces/IVoterRegistry.sol";

/**
 * @title Election
 * @notice Manages a single election with ZK-SNARK voter anonymity
 * @dev Uses Groth16 proofs for voter eligibility verification without revealing identity
 *
 * Key features:
 * - Zero-knowledge proof verification for voter eligibility
 * - Nullifier-based double voting prevention
 * - Vote commitment for end-to-end verifiability
 * - Time-locked voting periods
 * - Role-based access control for administration
 */
contract Election is IElection, AccessControl, ReentrancyGuard, Pausable {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    ElectionConfig private _config;
    IZKVerifier public immutable zkVerifier;
    IVoterRegistry public immutable voterRegistry;

    mapping(uint256 => Candidate) private _candidates;
    mapping(bytes32 => bool) private _usedNullifiers;
    mapping(bytes32 => bytes32) public voteCommitments;

    uint256 private _candidateCount;
    uint256 private _totalVotes;

    bytes32[] private encryptedVotes;

    error ElectionNotStarted();
    error ElectionEnded();
    error ElectionNotEnded();
    error InvalidCandidate();
    error VoteAlreadyCast();
    error InvalidProof();
    error ResultsAlreadyRevealed();
    error ResultsNotRevealed();
    error CannotModifyAfterStart();
    error InvalidTimeConfiguration();
    error RegistrationDeadlineMustBeBeforeStart();

    /**
     * @notice Initialize a new election
     * @param zkVerifierAddress Address of the ZK proof verifier contract
     * @param voterRegistryAddress Address of the voter registry contract
     * @param admin Address of the election admin
     * @param title Election title
     * @param startTime Voting start timestamp
     * @param endTime Voting end timestamp
     * @param registrationDeadline Voter registration deadline
     */
    constructor(
        address zkVerifierAddress,
        address voterRegistryAddress,
        address admin,
        string memory title,
        uint256 startTime,
        uint256 endTime,
        uint256 registrationDeadline
    ) {
        if (startTime <= block.timestamp) revert InvalidTimeConfiguration();
        if (endTime <= startTime) revert InvalidTimeConfiguration();
        if (registrationDeadline >= startTime)
            revert RegistrationDeadlineMustBeBeforeStart();

        zkVerifier = IZKVerifier(zkVerifierAddress);
        voterRegistry = IVoterRegistry(voterRegistryAddress);

        _config = ElectionConfig({
            title: title,
            description: "",
            startTime: startTime,
            endTime: endTime,
            registrationDeadline: registrationDeadline,
            resultsRevealed: false,
            merkleRoot: bytes32(0)
        });

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ADMIN_ROLE, admin);
    }

    /**
     * @notice Cast a vote using ZK proof for eligibility
     * @param candidateId The ID of the chosen candidate
     * @param nullifierHash Hash to prevent double voting
     * @param commitment Vote commitment for verification
     * @param proof ZK-SNARK proof of eligibility
     * @param merkleProofPath Merkle proof elements (included for interface compliance)
     */
    function castVote(
        uint256 candidateId,
        bytes32 nullifierHash,
        bytes32 commitment,
        uint256[8] calldata proof,
        bytes32[] calldata merkleProofPath
    ) external override nonReentrant whenNotPaused {
        if (block.timestamp < _config.startTime) revert ElectionNotStarted();
        if (block.timestamp > _config.endTime) revert ElectionEnded();
        if (!_candidates[candidateId].isActive) revert InvalidCandidate();
        if (_usedNullifiers[nullifierHash]) revert VoteAlreadyCast();

        // Prepare public signals for ZK verification
        // [merkleRoot, nullifierHash, commitment, candidateId]
        uint256[4] memory publicSignals = [
            uint256(_config.merkleRoot),
            uint256(nullifierHash),
            uint256(commitment),
            candidateId
        ];

        // Verify the ZK proof
        if (!zkVerifier.verifyProof(proof, publicSignals)) revert InvalidProof();

        // Mark nullifier as used to prevent double voting
        _usedNullifiers[nullifierHash] = true;

        // Store vote commitment for verification
        voteCommitments[nullifierHash] = commitment;
        encryptedVotes.push(commitment);

        // Increment vote count
        _candidates[candidateId].voteCount++;
        _totalVotes++;

        // Suppress unused parameter warning
        merkleProofPath;

        emit VoteCast(nullifierHash, commitment, block.timestamp);
    }

    /**
     * @notice Verify a vote was recorded correctly
     * @param commitment The vote commitment to verify
     * @return exists True if the vote commitment exists
     */
    function verifyVote(
        bytes32 commitment
    ) external view override returns (bool exists) {
        uint256 length = encryptedVotes.length;
        for (uint256 i = 0; i < length; i++) {
            if (encryptedVotes[i] == commitment) {
                return true;
            }
        }
        return false;
    }

    /**
     * @notice Reveal election results after election ends
     * @dev Only callable by admin after election end time
     */
    function revealResults() external override onlyRole(ADMIN_ROLE) {
        if (block.timestamp <= _config.endTime) revert ElectionNotEnded();
        if (_config.resultsRevealed) revert ResultsAlreadyRevealed();

        _config.resultsRevealed = true;

        uint256 count = _candidateCount;
        uint256[] memory voteCounts = new uint256[](count);
        for (uint256 i = 1; i <= count; i++) {
            voteCounts[i - 1] = _candidates[i].voteCount;
        }

        emit ResultsRevealed(voteCounts);
    }

    /**
     * @notice Add a candidate to the election
     * @param name Candidate name
     * @param description Candidate description
     */
    function addCandidate(
        string calldata name,
        string calldata description
    ) external override onlyRole(ADMIN_ROLE) {
        if (block.timestamp >= _config.startTime)
            revert CannotModifyAfterStart();

        _candidateCount++;
        _candidates[_candidateCount] = Candidate({
            id: _candidateCount,
            name: name,
            description: description,
            voteCount: 0,
            isActive: true
        });

        emit CandidateAdded(_candidateCount, name);
    }

    /**
     * @notice Remove a candidate from the election
     * @param candidateId The candidate ID to remove
     */
    function removeCandidate(
        uint256 candidateId
    ) external onlyRole(ADMIN_ROLE) {
        if (block.timestamp >= _config.startTime)
            revert CannotModifyAfterStart();
        if (!_candidates[candidateId].isActive) revert InvalidCandidate();

        _candidates[candidateId].isActive = false;
    }

    /**
     * @notice Update the Merkle root of eligible voters
     * @param newRoot New Merkle root
     */
    function updateMerkleRoot(
        bytes32 newRoot
    ) external override onlyRole(ADMIN_ROLE) {
        if (block.timestamp >= _config.startTime)
            revert CannotModifyAfterStart();

        _config.merkleRoot = newRoot;
        emit MerkleRootUpdated(newRoot);
    }

    /**
     * @notice Update election description
     * @param description New description
     */
    function setDescription(
        string calldata description
    ) external onlyRole(ADMIN_ROLE) {
        if (block.timestamp >= _config.startTime)
            revert CannotModifyAfterStart();

        _config.description = description;
    }

    /**
     * @notice Pause the election in case of emergency
     */
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    /**
     * @notice Unpause the election
     */
    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    // View functions

    /**
     * @notice Get election results after reveal
     * @return result Array of candidates with vote counts
     */
    function getResults()
        external
        view
        override
        returns (Candidate[] memory result)
    {
        if (!_config.resultsRevealed) revert ResultsNotRevealed();

        result = new Candidate[](_candidateCount);
        for (uint256 i = 1; i <= _candidateCount; i++) {
            result[i - 1] = _candidates[i];
        }
        return result;
    }

    /**
     * @notice Check if voting is currently open
     * @return isOpen True if voting is active
     */
    function isVotingOpen() external view override returns (bool isOpen) {
        return
            block.timestamp >= _config.startTime &&
            block.timestamp <= _config.endTime &&
            !paused();
    }

    /**
     * @notice Get current election configuration
     * @return ElectionConfig struct
     */
    function config()
        external
        view
        override
        returns (ElectionConfig memory)
    {
        return _config;
    }

    /**
     * @notice Get candidate information
     * @param candidateId The candidate ID
     * @return Candidate struct
     */
    function candidates(
        uint256 candidateId
    ) external view override returns (Candidate memory) {
        return _candidates[candidateId];
    }

    /**
     * @notice Check if a nullifier has been used
     * @param nullifierHash The nullifier hash to check
     * @return used True if already used
     */
    function usedNullifiers(
        bytes32 nullifierHash
    ) external view override returns (bool used) {
        return _usedNullifiers[nullifierHash];
    }

    /**
     * @notice Get total number of candidates
     * @return count Number of candidates
     */
    function candidateCount() external view override returns (uint256 count) {
        return _candidateCount;
    }

    /**
     * @notice Get total number of votes cast
     * @return count Number of votes
     */
    function totalVotes() external view override returns (uint256 count) {
        return _totalVotes;
    }

    /**
     * @notice Get all active candidates
     * @return result Array of active candidates
     */
    function getActiveCandidates()
        external
        view
        returns (Candidate[] memory result)
    {
        uint256 activeCount = 0;
        for (uint256 i = 1; i <= _candidateCount; i++) {
            if (_candidates[i].isActive) activeCount++;
        }

        result = new Candidate[](activeCount);
        uint256 index = 0;
        for (uint256 i = 1; i <= _candidateCount; i++) {
            if (_candidates[i].isActive) {
                result[index] = _candidates[i];
                index++;
            }
        }
        return result;
    }

    /**
     * @notice Get election status
     * @return status String representing current status
     */
    function getStatus() external view returns (string memory status) {
        if (_config.resultsRevealed) return "RESULTS_REVEALED";
        if (block.timestamp > _config.endTime) return "VOTING_ENDED";
        if (block.timestamp >= _config.startTime) return "VOTING_ACTIVE";
        if (block.timestamp > _config.registrationDeadline)
            return "REGISTRATION_CLOSED";
        return "REGISTRATION_OPEN";
    }
}
