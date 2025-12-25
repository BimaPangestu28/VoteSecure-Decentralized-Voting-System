/**
 * Election-related type definitions
 */

/**
 * Election status enum matching the smart contract states
 */
export enum ElectionStatus {
  DRAFT = "DRAFT",
  REGISTRATION_OPEN = "REGISTRATION_OPEN",
  REGISTRATION_CLOSED = "REGISTRATION_CLOSED",
  VOTING_ACTIVE = "VOTING_ACTIVE",
  VOTING_ENDED = "VOTING_ENDED",
  RESULTS_REVEALED = "RESULTS_REVEALED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Candidate information
 */
export interface Candidate {
  /** Unique candidate identifier */
  id: number;
  /** Candidate display name */
  name: string;
  /** Candidate description or platform */
  description: string;
  /** Number of votes received (only visible after results revealed) */
  voteCount?: number;
  /** Whether the candidate is active */
  isActive: boolean;
  /** Optional image URL */
  imageUrl?: string;
}

/**
 * Election configuration from the smart contract
 */
export interface ElectionConfig {
  /** Election title */
  title: string;
  /** Election description */
  description: string;
  /** Voting start timestamp (Unix seconds) */
  startTime: number;
  /** Voting end timestamp (Unix seconds) */
  endTime: number;
  /** Voter registration deadline (Unix seconds) */
  registrationDeadline: number;
  /** Whether results have been revealed */
  resultsRevealed: boolean;
  /** Root of eligible voters Merkle tree */
  merkleRoot: string;
}

/**
 * Full election data including on-chain and off-chain information
 */
export interface Election {
  /** Database ID */
  id: string;
  /** Smart contract address */
  contractAddress: string;
  /** Election title */
  title: string;
  /** Election description */
  description?: string;
  /** Current status */
  status: ElectionStatus;
  /** Voting start time */
  startTime: Date;
  /** Voting end time */
  endTime: Date;
  /** Registration deadline */
  registrationDeadline: Date;
  /** List of candidates */
  candidates: Candidate[];
  /** Total votes cast */
  totalVotes: number;
  /** Total registered voters */
  totalRegisteredVoters: number;
  /** Whether results have been revealed */
  resultsRevealed: boolean;
  /** Merkle root of eligible voters */
  merkleRoot?: string;
  /** Chain ID where contract is deployed */
  chainId: number;
  /** Creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
}

/**
 * Parameters for creating a new election
 */
export interface CreateElectionParams {
  /** Election title */
  title: string;
  /** Election description */
  description?: string;
  /** Voting start timestamp */
  startTime: Date;
  /** Voting end timestamp */
  endTime: Date;
  /** Voter registration deadline */
  registrationDeadline: Date;
  /** Initial candidates */
  candidates: Array<{ name: string; description?: string }>;
}

/**
 * Election results after reveal
 */
export interface ElectionResults {
  /** Election ID */
  electionId: string;
  /** Results per candidate */
  candidates: Array<{
    id: number;
    name: string;
    voteCount: number;
    percentage: number;
  }>;
  /** Total votes cast */
  totalVotes: number;
  /** Winner(s) - could be tie */
  winners: number[];
  /** When results were revealed */
  revealedAt: Date;
}
