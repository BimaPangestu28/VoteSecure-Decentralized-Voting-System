/**
 * Merkle tree utilities tests
 */

import { describe, it, expect } from "vitest";
import { MerkleTree } from "../src/utils/merkle";

describe("MerkleTree", () => {
  describe("constructor", () => {
    it("should create empty tree with default depth", () => {
      const tree = new MerkleTree(10);
      expect(tree.getLeafCount()).toBe(0);
    });

    it("should create tree with initial leaves", () => {
      const leaves = [BigInt(1), BigInt(2), BigInt(3)];
      const tree = new MerkleTree(10, leaves);
      expect(tree.getLeafCount()).toBe(3);
    });
  });

  describe("insert", () => {
    it("should insert leaves and return correct index", () => {
      const tree = new MerkleTree(10);

      const index1 = tree.insert(BigInt(100));
      expect(index1).toBe(0);

      const index2 = tree.insert(BigInt(200));
      expect(index2).toBe(1);

      const index3 = tree.insert(BigInt(300));
      expect(index3).toBe(2);
    });

    it("should throw when tree is full", () => {
      const tree = new MerkleTree(2); // Max 4 leaves

      tree.insert(BigInt(1));
      tree.insert(BigInt(2));
      tree.insert(BigInt(3));
      tree.insert(BigInt(4));

      expect(() => tree.insert(BigInt(5))).toThrow();
    });

    it("should update root after each insert", () => {
      const tree = new MerkleTree(10);

      const root1 = tree.getRoot();
      tree.insert(BigInt(1));
      const root2 = tree.getRoot();
      tree.insert(BigInt(2));
      const root3 = tree.getRoot();

      expect(root1).not.toBe(root2);
      expect(root2).not.toBe(root3);
    });
  });

  describe("getRoot", () => {
    it("should return consistent root for same leaves", () => {
      const leaves = [BigInt(1), BigInt(2), BigInt(3)];

      const tree1 = new MerkleTree(10, leaves);
      const tree2 = new MerkleTree(10, leaves);

      expect(tree1.getRoot()).toBe(tree2.getRoot());
    });

    it("should return different roots for different leaves", () => {
      const tree1 = new MerkleTree(10, [BigInt(1), BigInt(2)]);
      const tree2 = new MerkleTree(10, [BigInt(3), BigInt(4)]);

      expect(tree1.getRoot()).not.toBe(tree2.getRoot());
    });
  });

  describe("getProof", () => {
    it("should generate valid proof", () => {
      const tree = new MerkleTree(4, [
        BigInt(10),
        BigInt(20),
        BigInt(30),
        BigInt(40),
      ]);

      const proof = tree.getProof(0);

      expect(proof).not.toBeNull();
      expect(proof?.pathElements).toHaveLength(4);
      expect(proof?.pathIndices).toHaveLength(4);
      expect(proof?.leaf).toBe(BigInt(10).toString());
    });

    it("should return null for invalid index", () => {
      const tree = new MerkleTree(10, [BigInt(1), BigInt(2)]);

      expect(tree.getProof(-1)).toBeNull();
      expect(tree.getProof(100)).toBeNull();
    });

    it("should generate verifiable proof", () => {
      const tree = new MerkleTree(4, [
        BigInt(10),
        BigInt(20),
        BigInt(30),
        BigInt(40),
      ]);

      const proof = tree.getProof(2);
      expect(proof).not.toBeNull();

      const isValid = MerkleTree.verifyProof(
        proof!.root,
        proof!.leaf,
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(true);
    });
  });

  describe("verifyProof", () => {
    it("should verify valid proof", () => {
      const tree = new MerkleTree(5, [
        BigInt(100),
        BigInt(200),
        BigInt(300),
        BigInt(400),
        BigInt(500),
      ]);

      const proof = tree.getProof(3);
      expect(proof).not.toBeNull();

      const isValid = MerkleTree.verifyProof(
        proof!.root,
        proof!.leaf,
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(true);
    });

    it("should reject proof with wrong leaf", () => {
      const tree = new MerkleTree(4, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const isValid = MerkleTree.verifyProof(
        proof!.root,
        BigInt(999).toString(), // Wrong leaf
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });

    it("should reject proof with wrong root", () => {
      const tree = new MerkleTree(4, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const isValid = MerkleTree.verifyProof(
        BigInt(12345).toString(), // Wrong root
        proof!.leaf,
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });

    it("should reject proof with modified path", () => {
      const tree = new MerkleTree(4, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const modifiedPath = proof!.pathElements.map(() => BigInt(0).toString());

      const isValid = MerkleTree.verifyProof(
        proof!.root,
        proof!.leaf,
        modifiedPath,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });
  });

  describe("indexOf", () => {
    it("should find leaf index", () => {
      const tree = new MerkleTree(10, [
        BigInt(100),
        BigInt(200),
        BigInt(300),
      ]);

      expect(tree.indexOf(BigInt(100))).toBe(0);
      expect(tree.indexOf(BigInt(200))).toBe(1);
      expect(tree.indexOf(BigInt(300))).toBe(2);
    });

    it("should return -1 for non-existent leaf", () => {
      const tree = new MerkleTree(10, [BigInt(1), BigInt(2)]);

      expect(tree.indexOf(BigInt(999))).toBe(-1);
    });
  });
});
