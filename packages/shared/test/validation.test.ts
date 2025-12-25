/**
 * Validation utilities tests
 */

import { describe, it, expect } from "vitest";
import {
  isValidEmail,
  isValidPassword,
  isValidHexString,
  isValidElectionDates,
  sanitizeInput,
} from "../src/utils/validation";

describe("Validation Utilities", () => {
  describe("isValidEmail", () => {
    it("should accept valid emails", () => {
      expect(isValidEmail("test@example.com")).toBe(true);
      expect(isValidEmail("user.name@domain.co.uk")).toBe(true);
      expect(isValidEmail("user+tag@gmail.com")).toBe(true);
    });

    it("should reject invalid emails", () => {
      expect(isValidEmail("")).toBe(false);
      expect(isValidEmail("notanemail")).toBe(false);
      expect(isValidEmail("missing@domain")).toBe(false);
      expect(isValidEmail("@nodomain.com")).toBe(false);
      expect(isValidEmail("spaces in@email.com")).toBe(false);
    });
  });

  describe("isValidPassword", () => {
    it("should accept valid passwords", () => {
      expect(isValidPassword("password123")).toBe(true);
      expect(isValidPassword("VeryLongPassword123!")).toBe(true);
      expect(isValidPassword("12345678")).toBe(true);
    });

    it("should reject short passwords", () => {
      expect(isValidPassword("short")).toBe(false);
      expect(isValidPassword("1234567")).toBe(false);
      expect(isValidPassword("")).toBe(false);
    });
  });

  describe("isValidHexString", () => {
    it("should accept valid hex strings", () => {
      expect(isValidHexString("0x1234567890abcdef")).toBe(true);
      expect(isValidHexString("0xABCDEF")).toBe(true);
      expect(isValidHexString("0x0")).toBe(true);
    });

    it("should reject invalid hex strings", () => {
      expect(isValidHexString("1234567890")).toBe(false); // No 0x prefix
      expect(isValidHexString("0xGHIJKL")).toBe(false); // Invalid chars
      expect(isValidHexString("")).toBe(false);
      expect(isValidHexString("0x")).toBe(false); // Empty after prefix
    });
  });

  describe("isValidElectionDates", () => {
    it("should accept valid date configuration", () => {
      const now = new Date();
      const registrationDeadline = new Date(now.getTime() + 86400000); // +1 day
      const startTime = new Date(now.getTime() + 172800000); // +2 days
      const endTime = new Date(now.getTime() + 259200000); // +3 days

      expect(
        isValidElectionDates(registrationDeadline, startTime, endTime)
      ).toBe(true);
    });

    it("should reject when registration is after start", () => {
      const now = new Date();
      const registrationDeadline = new Date(now.getTime() + 172800000); // +2 days
      const startTime = new Date(now.getTime() + 86400000); // +1 day
      const endTime = new Date(now.getTime() + 259200000); // +3 days

      expect(
        isValidElectionDates(registrationDeadline, startTime, endTime)
      ).toBe(false);
    });

    it("should reject when start is after end", () => {
      const now = new Date();
      const registrationDeadline = new Date(now.getTime() + 86400000);
      const startTime = new Date(now.getTime() + 259200000); // +3 days
      const endTime = new Date(now.getTime() + 172800000); // +2 days

      expect(
        isValidElectionDates(registrationDeadline, startTime, endTime)
      ).toBe(false);
    });

    it("should reject past registration deadline", () => {
      const now = new Date();
      const registrationDeadline = new Date(now.getTime() - 86400000); // -1 day
      const startTime = new Date(now.getTime() + 86400000);
      const endTime = new Date(now.getTime() + 172800000);

      expect(
        isValidElectionDates(registrationDeadline, startTime, endTime)
      ).toBe(false);
    });
  });

  describe("sanitizeInput", () => {
    it("should trim whitespace", () => {
      expect(sanitizeInput("  hello  ")).toBe("hello");
      expect(sanitizeInput("\n\ttest\n\t")).toBe("test");
    });

    it("should remove potential XSS", () => {
      expect(sanitizeInput("<script>alert('xss')</script>")).not.toContain(
        "<script>"
      );
      expect(sanitizeInput("onclick='evil()'")).not.toContain("onclick");
    });

    it("should handle empty strings", () => {
      expect(sanitizeInput("")).toBe("");
      expect(sanitizeInput("   ")).toBe("");
    });

    it("should preserve safe content", () => {
      expect(sanitizeInput("Hello World 123")).toBe("Hello World 123");
      expect(sanitizeInput("email@example.com")).toBe("email@example.com");
    });
  });
});
