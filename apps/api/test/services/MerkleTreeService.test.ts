/**
 * MerkleTree Service tests
 */

import { describe, it, expect } from "vitest";
import { poseidon2 } from "poseidon-lite";

// Simple MerkleTree implementation for testing
class TestMerkleTree {
  private depth: number;
  private leaves: bigint[];
  private zeros: bigint[];

  constructor(depth: number, leaves: bigint[] = []) {
    this.depth = depth;
    this.leaves = [];
    this.zeros = this.calculateZeros();

    for (const leaf of leaves) {
      this.insert(leaf);
    }
  }

  private calculateZeros(): bigint[] {
    const zeros: bigint[] = [BigInt(0)];
    for (let i = 1; i <= this.depth; i++) {
      zeros[i] = poseidon2([zeros[i - 1], zeros[i - 1]]);
    }
    return zeros;
  }

  private hash(left: bigint, right: bigint): bigint {
    return poseidon2([left, right]);
  }

  insert(leaf: bigint): number {
    if (this.leaves.length >= 2 ** this.depth) {
      throw new Error("Merkle tree is full");
    }
    const index = this.leaves.length;
    this.leaves.push(leaf);
    return index;
  }

  getRoot(): bigint {
    if (this.leaves.length === 0) {
      return this.zeros[this.depth];
    }

    let layer = [...this.leaves];

    while (layer.length < 2 ** this.depth) {
      layer.push(this.zeros[0]);
    }

    for (let level = 0; level < this.depth; level++) {
      const newLayer: bigint[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = layer[i + 1] ?? this.zeros[level];
        newLayer.push(this.hash(left, right));
      }
      layer = newLayer;
    }

    return layer[0];
  }

  getProof(leafIndex: number): {
    root: string;
    pathElements: string[];
    pathIndices: number[];
    leaf: string;
  } | null {
    if (leafIndex < 0 || leafIndex >= this.leaves.length) {
      return null;
    }

    let layer = [...this.leaves];
    while (layer.length < 2 ** this.depth) {
      layer.push(this.zeros[0]);
    }

    const pathElements: bigint[] = [];
    const pathIndices: number[] = [];
    let currentIndex = leafIndex;

    for (let level = 0; level < this.depth; level++) {
      const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
      pathElements.push(layer[siblingIndex] ?? this.zeros[level]);
      pathIndices.push(currentIndex % 2);

      const newLayer: bigint[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = layer[i + 1] ?? this.zeros[level];
        newLayer.push(this.hash(left, right));
      }
      layer = newLayer;
      currentIndex = Math.floor(currentIndex / 2);
    }

    return {
      root: this.getRoot().toString(),
      pathElements: pathElements.map((e) => e.toString()),
      pathIndices,
      leaf: this.leaves[leafIndex].toString(),
    };
  }

  static verifyProof(
    root: string,
    leaf: string,
    pathElements: string[],
    pathIndices: number[]
  ): boolean {
    let currentValue = BigInt(leaf);

    for (let i = 0; i < pathElements.length; i++) {
      const siblingValue = BigInt(pathElements[i]);
      const isLeft = pathIndices[i] === 0;
      const [left, right] = isLeft
        ? [currentValue, siblingValue]
        : [siblingValue, currentValue];
      currentValue = poseidon2([left, right]);
    }

    return currentValue.toString() === root;
  }

  getLeafCount(): number {
    return this.leaves.length;
  }
}

describe("MerkleTree Service", () => {
  describe("Tree Construction", () => {
    it("should create empty tree with correct zero root", () => {
      const tree = new TestMerkleTree(3);
      expect(tree.getLeafCount()).toBe(0);
      expect(tree.getRoot()).toBeDefined();
    });

    it("should insert leaves correctly", () => {
      const tree = new TestMerkleTree(3);

      const index1 = tree.insert(BigInt(1));
      expect(index1).toBe(0);

      const index2 = tree.insert(BigInt(2));
      expect(index2).toBe(1);

      expect(tree.getLeafCount()).toBe(2);
    });

    it("should throw error when tree is full", () => {
      const tree = new TestMerkleTree(2);

      tree.insert(BigInt(1));
      tree.insert(BigInt(2));
      tree.insert(BigInt(3));
      tree.insert(BigInt(4));

      expect(() => tree.insert(BigInt(5))).toThrow("Merkle tree is full");
    });

    it("should compute different roots for different leaves", () => {
      const tree1 = new TestMerkleTree(3, [BigInt(1), BigInt(2)]);
      const tree2 = new TestMerkleTree(3, [BigInt(3), BigInt(4)]);

      expect(tree1.getRoot().toString()).not.toBe(tree2.getRoot().toString());
    });

    it("should compute same root for same leaves", () => {
      const tree1 = new TestMerkleTree(3, [BigInt(1), BigInt(2), BigInt(3)]);
      const tree2 = new TestMerkleTree(3, [BigInt(1), BigInt(2), BigInt(3)]);

      expect(tree1.getRoot().toString()).toBe(tree2.getRoot().toString());
    });
  });

  describe("Merkle Proofs", () => {
    it("should generate valid proof for leaf", () => {
      const tree = new TestMerkleTree(3, [
        BigInt(100),
        BigInt(200),
        BigInt(300),
      ]);

      const proof = tree.getProof(0);

      expect(proof).not.toBeNull();
      expect(proof!.leaf).toBe(BigInt(100).toString());
      expect(proof!.pathElements).toHaveLength(3);
      expect(proof!.pathIndices).toHaveLength(3);
    });

    it("should return null for invalid leaf index", () => {
      const tree = new TestMerkleTree(3, [BigInt(1), BigInt(2)]);

      expect(tree.getProof(-1)).toBeNull();
      expect(tree.getProof(10)).toBeNull();
    });

    it("should verify valid proof", () => {
      const tree = new TestMerkleTree(4, [
        BigInt(10),
        BigInt(20),
        BigInt(30),
        BigInt(40),
      ]);

      const proof = tree.getProof(2);
      expect(proof).not.toBeNull();

      const isValid = TestMerkleTree.verifyProof(
        proof!.root,
        proof!.leaf,
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(true);
    });

    it("should reject proof with wrong leaf", () => {
      const tree = new TestMerkleTree(3, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const isValid = TestMerkleTree.verifyProof(
        proof!.root,
        BigInt(999).toString(),
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });

    it("should reject proof with wrong root", () => {
      const tree = new TestMerkleTree(3, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const isValid = TestMerkleTree.verifyProof(
        BigInt(12345).toString(),
        proof!.leaf,
        proof!.pathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });

    it("should reject proof with wrong path elements", () => {
      const tree = new TestMerkleTree(3, [BigInt(1), BigInt(2), BigInt(3)]);

      const proof = tree.getProof(0);
      expect(proof).not.toBeNull();

      const wrongPathElements = proof!.pathElements.map(() => BigInt(0).toString());

      const isValid = TestMerkleTree.verifyProof(
        proof!.root,
        proof!.leaf,
        wrongPathElements,
        proof!.pathIndices
      );

      expect(isValid).toBe(false);
    });
  });

  describe("Poseidon Hash", () => {
    it("should produce deterministic hash", () => {
      const hash1 = poseidon2([BigInt(1), BigInt(2)]);
      const hash2 = poseidon2([BigInt(1), BigInt(2)]);

      expect(hash1).toBe(hash2);
    });

    it("should produce different hashes for different inputs", () => {
      const hash1 = poseidon2([BigInt(1), BigInt(2)]);
      const hash2 = poseidon2([BigInt(2), BigInt(1)]);

      expect(hash1).not.toBe(hash2);
    });
  });
});
