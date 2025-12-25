// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./Election.sol";

/**
 * @title ElectionFactory
 * @notice Factory contract for deploying new election instances
 * @dev Implements role-based access control for election creation
 *
 * Key features:
 * - Centralized election deployment
 * - Role-based access for creating elections
 * - Registry of all deployed elections
 * - Shared ZK verifier and voter registry references
 */
contract ElectionFactory is AccessControl {
    bytes32 public constant ELECTION_CREATOR_ROLE =
        keccak256("ELECTION_CREATOR_ROLE");

    /// @notice Address of the ZK verifier contract
    address public immutable zkVerifier;

    /// @notice Address of the voter registry contract
    address public immutable voterRegistry;

    /// @notice Array of all deployed election addresses
    address[] private deployedElections;

    /// @notice Mapping to check if an address is a valid election
    mapping(address => bool) public isValidElection;

    /// @notice Mapping from election ID to address
    mapping(uint256 => address) public electionById;

    /// @notice Counter for election IDs
    uint256 private _electionIdCounter;

    event ElectionCreated(
        uint256 indexed electionId,
        address indexed electionAddress,
        string title,
        uint256 startTime,
        uint256 endTime,
        address creator
    );

    error InvalidAddress();
    error InvalidTimeConfiguration();

    /**
     * @notice Initialize the factory with shared contract references
     * @param zkVerifierAddress Address of the ZK verifier contract
     * @param voterRegistryAddress Address of the voter registry contract
     */
    constructor(address zkVerifierAddress, address voterRegistryAddress) {
        if (zkVerifierAddress == address(0)) revert InvalidAddress();
        if (voterRegistryAddress == address(0)) revert InvalidAddress();

        zkVerifier = zkVerifierAddress;
        voterRegistry = voterRegistryAddress;

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ELECTION_CREATOR_ROLE, msg.sender);
    }

    /**
     * @notice Create a new election
     * @param title Election title
     * @param startTime Voting start timestamp
     * @param endTime Voting end timestamp
     * @param registrationDeadline Voter registration deadline
     * @return electionAddress Address of the newly created election
     */
    function createElection(
        string calldata title,
        uint256 startTime,
        uint256 endTime,
        uint256 registrationDeadline
    )
        external
        onlyRole(ELECTION_CREATOR_ROLE)
        returns (address electionAddress)
    {
        if (startTime <= block.timestamp) revert InvalidTimeConfiguration();
        if (endTime <= startTime) revert InvalidTimeConfiguration();
        if (registrationDeadline >= startTime)
            revert InvalidTimeConfiguration();

        _electionIdCounter++;
        uint256 electionId = _electionIdCounter;

        Election newElection = new Election(
            zkVerifier,
            voterRegistry,
            msg.sender,
            title,
            startTime,
            endTime,
            registrationDeadline
        );

        electionAddress = address(newElection);
        deployedElections.push(electionAddress);
        isValidElection[electionAddress] = true;
        electionById[electionId] = electionAddress;

        emit ElectionCreated(
            electionId,
            electionAddress,
            title,
            startTime,
            endTime,
            msg.sender
        );

        return electionAddress;
    }

    /**
     * @notice Get all deployed election addresses
     * @return Array of election addresses
     */
    function getDeployedElections() external view returns (address[] memory) {
        return deployedElections;
    }

    /**
     * @notice Get the total number of elections created
     * @return count Number of elections
     */
    function getElectionCount() external view returns (uint256 count) {
        return deployedElections.length;
    }

    /**
     * @notice Get the current election ID counter
     * @return currentId The current counter value
     */
    function getCurrentElectionId() external view returns (uint256 currentId) {
        return _electionIdCounter;
    }

    /**
     * @notice Get election address by ID
     * @param electionId The election ID
     * @return electionAddress The election contract address
     */
    function getElectionById(
        uint256 electionId
    ) external view returns (address electionAddress) {
        return electionById[electionId];
    }

    /**
     * @notice Get elections in a paginated manner
     * @param offset Starting index
     * @param limit Maximum number of elections to return
     * @return elections Array of election addresses
     */
    function getElectionsPaginated(
        uint256 offset,
        uint256 limit
    ) external view returns (address[] memory elections) {
        uint256 totalElections = deployedElections.length;

        if (offset >= totalElections) {
            return new address[](0);
        }

        uint256 end = offset + limit;
        if (end > totalElections) {
            end = totalElections;
        }

        uint256 resultLength = end - offset;
        elections = new address[](resultLength);

        for (uint256 i = 0; i < resultLength; i++) {
            elections[i] = deployedElections[offset + i];
        }

        return elections;
    }

    /**
     * @notice Check if an address is an election created by this factory
     * @param electionAddress Address to check
     * @return valid True if the address is a valid election
     */
    function isElection(
        address electionAddress
    ) external view returns (bool valid) {
        return isValidElection[electionAddress];
    }
}
