/**
 * Merkle tree utilities for voter eligibility verification
 *
 * Uses Poseidon hash function for ZK-SNARK compatibility
 */

import { poseidon2 } from "poseidon-lite";

/**
 * Merkle proof for a leaf
 */
export interface MerkleProof {
  leaf: bigint;
  pathElements: bigint[];
  pathIndices: number[];
  root: bigint;
}

/**
 * Simple Merkle tree implementation using Poseidon hash
 */
export class MerkleTree {
  private readonly depth: number;
  private readonly zeroValues: bigint[];
  private leaves: bigint[];
  private layers: bigint[][];

  /**
   * Create a new Merkle tree
   * @param depth - Number of levels in the tree (supports 2^depth leaves)
   * @param leaves - Initial leaves (optional)
   */
  constructor(depth: number, leaves: bigint[] = []) {
    this.depth = depth;
    this.zeroValues = this.computeZeroValues();
    this.leaves = [];
    this.layers = [];

    // Initialize with provided leaves
    for (const leaf of leaves) {
      this.insert(leaf);
    }
  }

  /**
   * Compute zero values for each level of the tree
   * These are used for empty nodes
   */
  private computeZeroValues(): bigint[] {
    const zeros: bigint[] = [0n];
    for (let i = 1; i <= this.depth; i++) {
      zeros[i] = poseidon2([zeros[i - 1], zeros[i - 1]]);
    }
    return zeros;
  }

  /**
   * Hash two nodes together
   */
  private hash(left: bigint, right: bigint): bigint {
    return poseidon2([left, right]);
  }

  /**
   * Rebuild all layers of the tree from leaves
   */
  private rebuild(): void {
    this.layers = [this.leaves.slice()];

    // Pad leaves to power of 2
    const targetSize = Math.pow(2, this.depth);
    while (this.layers[0].length < targetSize) {
      this.layers[0].push(this.zeroValues[0]);
    }

    // Build each layer
    for (let level = 0; level < this.depth; level++) {
      const currentLayer = this.layers[level];
      const nextLayer: bigint[] = [];

      for (let i = 0; i < currentLayer.length; i += 2) {
        const left = currentLayer[i];
        const right = currentLayer[i + 1] ?? this.zeroValues[level];
        nextLayer.push(this.hash(left, right));
      }

      this.layers.push(nextLayer);
    }
  }

  /**
   * Insert a leaf into the tree
   * @param leaf - The leaf value to insert
   * @returns The index of the inserted leaf
   */
  insert(leaf: bigint): number {
    const maxLeaves = Math.pow(2, this.depth);
    if (this.leaves.length >= maxLeaves) {
      throw new Error(`Tree is full (max ${maxLeaves} leaves)`);
    }

    const index = this.leaves.length;
    this.leaves.push(leaf);
    this.rebuild();
    return index;
  }

  /**
   * Get the root of the tree
   */
  getRoot(): bigint {
    if (this.layers.length === 0) {
      return this.zeroValues[this.depth];
    }
    return this.layers[this.layers.length - 1][0];
  }

  /**
   * Get a Merkle proof for a leaf at the given index
   * @param index - The index of the leaf
   * @returns The Merkle proof
   */
  getProof(index: number): MerkleProof {
    if (index < 0 || index >= this.leaves.length) {
      throw new Error(`Invalid leaf index: ${index}`);
    }

    const pathElements: bigint[] = [];
    const pathIndices: number[] = [];

    let currentIndex = index;

    for (let level = 0; level < this.depth; level++) {
      const layer = this.layers[level];
      const isRight = currentIndex % 2 === 1;
      const siblingIndex = isRight ? currentIndex - 1 : currentIndex + 1;

      pathIndices.push(isRight ? 1 : 0);
      pathElements.push(layer[siblingIndex] ?? this.zeroValues[level]);

      currentIndex = Math.floor(currentIndex / 2);
    }

    return {
      leaf: this.leaves[index],
      pathElements,
      pathIndices,
      root: this.getRoot(),
    };
  }

  /**
   * Verify a Merkle proof
   * @param proof - The proof to verify
   * @returns True if the proof is valid
   */
  static verifyProof(proof: MerkleProof): boolean {
    let currentHash = proof.leaf;

    for (let i = 0; i < proof.pathElements.length; i++) {
      const sibling = proof.pathElements[i];
      const isRight = proof.pathIndices[i] === 1;

      if (isRight) {
        currentHash = poseidon2([sibling, currentHash]);
      } else {
        currentHash = poseidon2([currentHash, sibling]);
      }
    }

    return currentHash === proof.root;
  }

  /**
   * Get the index of a leaf in the tree
   * @param leaf - The leaf to find
   * @returns The index, or -1 if not found
   */
  indexOf(leaf: bigint): number {
    return this.leaves.findIndex((l) => l === leaf);
  }

  /**
   * Get all leaves in the tree
   */
  getLeaves(): bigint[] {
    return [...this.leaves];
  }

  /**
   * Get the number of leaves in the tree
   */
  get leafCount(): number {
    return this.leaves.length;
  }

  /**
   * Get the depth of the tree
   */
  getDepth(): number {
    return this.depth;
  }
}

/**
 * Convert a hex string to bigint
 */
export function hexToBigInt(hex: string): bigint {
  const cleanHex = hex.startsWith("0x") ? hex.slice(2) : hex;
  return BigInt("0x" + cleanHex);
}

/**
 * Convert a bigint to a hex string
 */
export function bigIntToHex(value: bigint): string {
  return "0x" + value.toString(16).padStart(64, "0");
}
