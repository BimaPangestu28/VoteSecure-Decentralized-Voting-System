/**
 * Crypto utilities tests
 */

import { describe, it, expect } from "vitest";
import {
  generateVoterIdentity,
  computeIdentityCommitment,
  computeNullifierHash,
  toHex,
  fromHex,
} from "../src/utils/crypto";

describe("Crypto Utilities", () => {
  describe("generateVoterIdentity", () => {
    it("should generate unique identities", () => {
      const identity1 = generateVoterIdentity();
      const identity2 = generateVoterIdentity();

      expect(identity1.identitySecret).not.toBe(identity2.identitySecret);
      expect(identity1.identityNullifier).not.toBe(identity2.identityNullifier);
      expect(identity1.commitment).not.toBe(identity2.commitment);
    });

    it("should generate valid bigint values", () => {
      const identity = generateVoterIdentity();

      expect(typeof identity.identitySecret).toBe("bigint");
      expect(typeof identity.identityNullifier).toBe("bigint");
      expect(typeof identity.commitment).toBe("bigint");
    });

    it("should generate non-zero values", () => {
      const identity = generateVoterIdentity();

      expect(identity.identitySecret).not.toBe(0n);
      expect(identity.identityNullifier).not.toBe(0n);
      expect(identity.commitment).not.toBe(0n);
    });
  });

  describe("computeIdentityCommitment", () => {
    it("should compute deterministic commitment", () => {
      const secret = BigInt("12345678901234567890");
      const nullifier = BigInt("98765432109876543210");

      const commitment1 = computeIdentityCommitment(secret, nullifier);
      const commitment2 = computeIdentityCommitment(secret, nullifier);

      expect(commitment1).toBe(commitment2);
    });

    it("should produce different commitments for different inputs", () => {
      const secret = BigInt("12345678901234567890");
      const nullifier1 = BigInt("98765432109876543210");
      const nullifier2 = BigInt("11111111111111111111");

      const commitment1 = computeIdentityCommitment(secret, nullifier1);
      const commitment2 = computeIdentityCommitment(secret, nullifier2);

      expect(commitment1).not.toBe(commitment2);
    });
  });

  describe("computeNullifierHash", () => {
    it("should compute deterministic nullifier hash", () => {
      const nullifier = BigInt("12345678901234567890");
      const externalNullifier = BigInt("98765432109876543210");

      const hash1 = computeNullifierHash(nullifier, externalNullifier);
      const hash2 = computeNullifierHash(nullifier, externalNullifier);

      expect(hash1).toBe(hash2);
    });

    it("should produce different hashes for different external nullifiers", () => {
      const nullifier = BigInt("12345678901234567890");
      const external1 = BigInt("11111111111111111111");
      const external2 = BigInt("22222222222222222222");

      const hash1 = computeNullifierHash(nullifier, external1);
      const hash2 = computeNullifierHash(nullifier, external2);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("toHex / fromHex", () => {
    it("should convert bigint to hex and back", () => {
      const original = BigInt("12345678901234567890123456789");
      const hex = toHex(original);
      const converted = fromHex(hex);

      expect(converted).toBe(original);
    });

    it("should produce valid hex string", () => {
      const value = BigInt("255");
      const hex = toHex(value);

      expect(hex).toMatch(/^0x[0-9a-f]+$/i);
    });

    it("should handle zero", () => {
      const hex = toHex(0n);
      const converted = fromHex(hex);

      expect(converted).toBe(0n);
    });

    it("should handle large numbers", () => {
      const large = BigInt("115792089237316195423570985008687907853269984665640564039457584007913129639935");
      const hex = toHex(large);
      const converted = fromHex(hex);

      expect(converted).toBe(large);
    });
  });
});
