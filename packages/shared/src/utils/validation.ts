/**
 * Validation utilities for VoteSecure
 */

import { ElectionStatus } from "../types/election.js";

/**
 * Validate an email address format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate an Ethereum address format
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate a bytes32 hex string
 */
export function isValidBytes32(hex: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(hex);
}

/**
 * Validate a transaction hash
 */
export function isValidTxHash(hash: string): boolean {
  return isValidBytes32(hash);
}

/**
 * Check if an election is in a votable state
 */
export function isVotableStatus(status: ElectionStatus): boolean {
  return status === ElectionStatus.VOTING_ACTIVE;
}

/**
 * Check if an election accepts voter registrations
 */
export function isRegistrationOpen(status: ElectionStatus): boolean {
  return status === ElectionStatus.REGISTRATION_OPEN;
}

/**
 * Validate election time configuration
 */
export function validateElectionTimes(
  registrationDeadline: Date,
  startTime: Date,
  endTime: Date
): { valid: boolean; error?: string } {
  const now = new Date();

  if (registrationDeadline <= now) {
    return { valid: false, error: "Registration deadline must be in the future" };
  }

  if (startTime <= registrationDeadline) {
    return {
      valid: false,
      error: "Start time must be after registration deadline",
    };
  }

  if (endTime <= startTime) {
    return { valid: false, error: "End time must be after start time" };
  }

  // Minimum voting period of 1 hour
  const votingPeriodMs = endTime.getTime() - startTime.getTime();
  const oneHourMs = 60 * 60 * 1000;
  if (votingPeriodMs < oneHourMs) {
    return {
      valid: false,
      error: "Voting period must be at least 1 hour",
    };
  }

  return { valid: true };
}

/**
 * Validate candidate ID
 */
export function isValidCandidateId(
  candidateId: number,
  maxCandidates: number
): boolean {
  return (
    Number.isInteger(candidateId) &&
    candidateId >= 1 &&
    candidateId <= maxCandidates
  );
}

/**
 * Validate a phone number (basic international format)
 */
export function isValidPhoneNumber(phone: string): boolean {
  // Basic international phone number format
  const phoneRegex = /^\+[1-9]\d{1,14}$/;
  return phoneRegex.test(phone.replace(/\s/g, ""));
}

/**
 * Sanitize a string for safe display
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/[<>]/g, "") // Remove potential HTML tags
    .trim()
    .slice(0, 1000); // Limit length
}

/**
 * Validate password strength
 */
export function validatePassword(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push("Password must be at least 8 characters");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter");
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Password must contain at least one number");
  }
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push("Password must contain at least one special character");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Check if a value is within the BN128 scalar field
 */
export function isInField(value: bigint): boolean {
  const SNARK_FIELD_SIZE =
    21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  return value >= 0n && value < SNARK_FIELD_SIZE;
}
