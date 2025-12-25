/**
 * Constants for the VoteSecure platform
 */

/**
 * BN128 scalar field size (used in ZK-SNARKs)
 */
export const SNARK_FIELD_SIZE =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/**
 * BN128 prime field size
 */
export const PRIME_Q =
  21888242871839275222246405745257275088696311157297823662689037894645226208583n;

/**
 * Default Merkle tree depth (supports 2^20 = ~1M voters)
 */
export const DEFAULT_MERKLE_TREE_DEPTH = 20;

/**
 * Supported chain configurations
 */
export const CHAIN_CONFIG = {
  // Polygon Mainnet
  polygon: {
    chainId: 137,
    name: "Polygon Mainnet",
    rpcUrl: "https://polygon-rpc.com",
    blockExplorer: "https://polygonscan.com",
    nativeCurrency: {
      name: "MATIC",
      symbol: "MATIC",
      decimals: 18,
    },
  },
  // Polygon Amoy Testnet
  polygonAmoy: {
    chainId: 80002,
    name: "Polygon Amoy",
    rpcUrl: "https://rpc-amoy.polygon.technology/",
    blockExplorer: "https://amoy.polygonscan.com",
    nativeCurrency: {
      name: "MATIC",
      symbol: "MATIC",
      decimals: 18,
    },
  },
  // Local Hardhat
  hardhat: {
    chainId: 31337,
    name: "Hardhat Local",
    rpcUrl: "http://127.0.0.1:8545",
    blockExplorer: "",
    nativeCurrency: {
      name: "ETH",
      symbol: "ETH",
      decimals: 18,
    },
  },
} as const;

/**
 * API endpoints
 */
export const API_ENDPOINTS = {
  // Authentication
  AUTH_REGISTER: "/api/auth/register",
  AUTH_LOGIN: "/api/auth/login",
  AUTH_REFRESH: "/api/auth/refresh",
  AUTH_WEBAUTHN_REGISTER: "/api/auth/webauthn/register",
  AUTH_WEBAUTHN_AUTHENTICATE: "/api/auth/webauthn/authenticate",

  // Voter
  VOTER_VERIFY_IDENTITY: "/api/voter/verify-identity",
  VOTER_REGISTER: "/api/voter/register",
  VOTER_ELIGIBILITY: "/api/voter/eligibility",
  VOTER_GENERATE_PROOF: "/api/voter/generate-proof",

  // Elections
  ELECTIONS_LIST: "/api/elections",
  ELECTIONS_GET: "/api/elections/:id",
  ELECTIONS_CANDIDATES: "/api/elections/:id/candidates",
  ELECTIONS_RESULTS: "/api/elections/:id/results",
  ELECTIONS_VERIFY_VOTE: "/api/elections/:id/verify-vote",

  // Admin
  ADMIN_CREATE_ELECTION: "/api/admin/elections",
  ADMIN_ADD_CANDIDATE: "/api/admin/elections/:id/candidates",
  ADMIN_FINALIZE_REGISTRATION: "/api/admin/elections/:id/finalize",
  ADMIN_DEPLOY: "/api/admin/elections/:id/deploy",
  ADMIN_REVEAL_RESULTS: "/api/admin/elections/:id/reveal",
} as const;

/**
 * Error codes
 */
export const ERROR_CODES = {
  // Authentication
  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  AUTH_TOKEN_EXPIRED: "AUTH_TOKEN_EXPIRED",
  AUTH_UNAUTHORIZED: "AUTH_UNAUTHORIZED",

  // Voter
  VOTER_NOT_VERIFIED: "VOTER_NOT_VERIFIED",
  VOTER_ALREADY_REGISTERED: "VOTER_ALREADY_REGISTERED",
  VOTER_NOT_ELIGIBLE: "VOTER_NOT_ELIGIBLE",
  VOTER_ALREADY_VOTED: "VOTER_ALREADY_VOTED",

  // Election
  ELECTION_NOT_FOUND: "ELECTION_NOT_FOUND",
  ELECTION_NOT_STARTED: "ELECTION_NOT_STARTED",
  ELECTION_ENDED: "ELECTION_ENDED",
  ELECTION_RESULTS_NOT_REVEALED: "ELECTION_RESULTS_NOT_REVEALED",

  // Proof
  PROOF_GENERATION_FAILED: "PROOF_GENERATION_FAILED",
  PROOF_VERIFICATION_FAILED: "PROOF_VERIFICATION_FAILED",
  PROOF_INVALID: "PROOF_INVALID",

  // Blockchain
  BLOCKCHAIN_CONNECTION_ERROR: "BLOCKCHAIN_CONNECTION_ERROR",
  BLOCKCHAIN_TRANSACTION_FAILED: "BLOCKCHAIN_TRANSACTION_FAILED",

  // General
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  RATE_LIMITED: "RATE_LIMITED",
} as const;

/**
 * Rate limiting configuration
 */
export const RATE_LIMITS = {
  // Default rate limit
  DEFAULT: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100,
  },
  // Authentication endpoints
  AUTH: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10,
  },
  // Proof generation (expensive operation)
  PROOF_GENERATION: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 5,
  },
  // Vote submission
  VOTE: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 3,
  },
} as const;

/**
 * JWT configuration
 */
export const JWT_CONFIG = {
  ACCESS_TOKEN_EXPIRES_IN: "1h",
  REFRESH_TOKEN_EXPIRES_IN: "7d",
  ISSUER: "votesecure",
  AUDIENCE: "votesecure-api",
} as const;
