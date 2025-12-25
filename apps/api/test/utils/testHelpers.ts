/**
 * Test helper utilities
 */

import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

/**
 * Generate a test JWT token
 */
export function generateTestToken(
  userId: string,
  role: "VOTER" | "ADMIN" = "VOTER"
): string {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET || "test-secret",
    { expiresIn: "1h" }
  );
}

/**
 * Generate a test admin token
 */
export function generateAdminToken(userId: string): string {
  return generateTestToken(userId, "ADMIN");
}

/**
 * Hash a password for testing
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Create a mock user object
 */
export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
  return {
    id: "test-user-id",
    email: "test@example.com",
    passwordHash: "$2a$10$test-hash",
    role: "VOTER",
    identityVerified: false,
    walletAddress: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a mock election object
 */
export function createMockElection(overrides: Partial<MockElection> = {}): MockElection {
  const now = new Date();
  const startTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // +1 day
  const endTime = new Date(now.getTime() + 48 * 60 * 60 * 1000); // +2 days
  const registrationDeadline = new Date(now.getTime() + 12 * 60 * 60 * 1000); // +12 hours

  return {
    id: "test-election-id",
    title: "Test Election 2024",
    description: "A test election for unit testing",
    startTime,
    endTime,
    registrationDeadline,
    merkleRoot: null,
    contractAddress: null,
    createdBy: "admin-user-id",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/**
 * Create a mock candidate object
 */
export function createMockCandidate(overrides: Partial<MockCandidate> = {}): MockCandidate {
  return {
    id: "test-candidate-id",
    name: "Test Candidate",
    description: "A test candidate",
    electionId: "test-election-id",
    createdAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a mock voter registration object
 */
export function createMockVoterRegistration(
  overrides: Partial<MockVoterRegistration> = {}
): MockVoterRegistration {
  return {
    id: "test-registration-id",
    userId: "test-user-id",
    electionId: "test-election-id",
    identityCommitment: "0x1234567890abcdef",
    status: "APPROVED",
    createdAt: new Date(),
    ...overrides,
  };
}

// Type definitions for mock objects
interface MockUser {
  id: string;
  email: string;
  passwordHash: string;
  role: "VOTER" | "ADMIN";
  identityVerified: boolean;
  walletAddress: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockElection {
  id: string;
  title: string;
  description: string;
  startTime: Date;
  endTime: Date;
  registrationDeadline: Date;
  merkleRoot: string | null;
  contractAddress: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockCandidate {
  id: string;
  name: string;
  description: string;
  electionId: string;
  createdAt: Date;
}

interface MockVoterRegistration {
  id: string;
  userId: string;
  electionId: string;
  identityCommitment: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: Date;
}

export type { MockUser, MockElection, MockCandidate, MockVoterRegistration };
