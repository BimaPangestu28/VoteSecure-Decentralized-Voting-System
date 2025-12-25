/**
 * Merkle Tree Service
 * Manages voter commitment Merkle trees for elections
 */

import { poseidon2 } from "poseidon-lite";
import { logger } from "../config/logger";
import { environment } from "../config/environment";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Merkle tree node structure
 */
interface MerkleNode {
  value: bigint;
  left?: MerkleNode;
  right?: MerkleNode;
}

/**
 * Merkle proof for a leaf
 */
export interface MerkleProof {
  root: string;
  pathElements: string[];
  pathIndices: number[];
  leaf: string;
  leafIndex: number;
}

/**
 * In-memory Merkle tree implementation
 */
class MerkleTree {
  private depth: number;
  private leaves: bigint[];
  private zeros: bigint[];
  private root: bigint;
  private nodes: Map<string, bigint>; // level:index -> value

  constructor(depth: number, leaves: bigint[] = []) {
    this.depth = depth;
    this.leaves = [];
    this.zeros = this.calculateZeros();
    this.nodes = new Map();
    this.root = this.zeros[depth];

    // Insert initial leaves
    for (const leaf of leaves) {
      this.insert(leaf);
    }
  }

  /**
   * Calculate zero values for each level
   */
  private calculateZeros(): bigint[] {
    const zeros: bigint[] = [BigInt(0)];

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
   * Insert a new leaf
   */
  insert(leaf: bigint): number {
    const index = this.leaves.length;

    if (index >= 2 ** this.depth) {
      throw new Error("Merkle tree is full");
    }

    this.leaves.push(leaf);
    this.nodes.set(`0:${index}`, leaf);
    this.updatePath(index);

    return index;
  }

  /**
   * Update the path from leaf to root
   */
  private updatePath(leafIndex: number): void {
    let currentIndex = leafIndex;
    let currentValue = this.leaves[leafIndex];

    for (let level = 0; level < this.depth; level++) {
      const siblingIndex =
        currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
      const siblingValue = this.getNode(level, siblingIndex);

      const isLeft = currentIndex % 2 === 0;
      const [left, right] = isLeft
        ? [currentValue, siblingValue]
        : [siblingValue, currentValue];

      currentValue = this.hash(left, right);
      currentIndex = Math.floor(currentIndex / 2);

      this.nodes.set(`${level + 1}:${currentIndex}`, currentValue);
    }

    this.root = currentValue;
  }

  /**
   * Get node value at level and index
   */
  private getNode(level: number, index: number): bigint {
    const key = `${level}:${index}`;
    if (this.nodes.has(key)) {
      return this.nodes.get(key)!;
    }

    // Return zero value for empty nodes
    return this.zeros[level];
  }

  /**
   * Get Merkle proof for a leaf
   */
  getProof(leafIndex: number): MerkleProof | null {
    if (leafIndex < 0 || leafIndex >= this.leaves.length) {
      return null;
    }

    const pathElements: bigint[] = [];
    const pathIndices: number[] = [];
    let currentIndex = leafIndex;

    for (let level = 0; level < this.depth; level++) {
      const siblingIndex =
        currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
      const siblingValue = this.getNode(level, siblingIndex);

      pathElements.push(siblingValue);
      pathIndices.push(currentIndex % 2);

      currentIndex = Math.floor(currentIndex / 2);
    }

    return {
      root: this.root.toString(),
      pathElements: pathElements.map((e) => e.toString()),
      pathIndices,
      leaf: this.leaves[leafIndex].toString(),
      leafIndex,
    };
  }

  /**
   * Get the current root
   */
  getRoot(): bigint {
    return this.root;
  }

  /**
   * Get leaf count
   */
  getLeafCount(): number {
    return this.leaves.length;
  }

  /**
   * Verify a Merkle proof
   */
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

  /**
   * Get all leaves
   */
  getLeaves(): bigint[] {
    return [...this.leaves];
  }
}

/**
 * Merkle Tree Service for managing election voter trees
 */
export class MerkleTreeService {
  private trees: Map<string, MerkleTree>;
  private depth: number;

  constructor() {
    this.trees = new Map();
    this.depth = environment.merkleTree.depth;
  }

  /**
   * Initialize or get tree for an election
   */
  async getOrCreateTree(electionId: string): Promise<MerkleTree> {
    if (this.trees.has(electionId)) {
      return this.trees.get(electionId)!;
    }

    // Load existing commitments from database
    const registrations = await prisma.voterRegistration.findMany({
      where: {
        electionId,
        status: "APPROVED",
      },
      select: {
        identityCommitment: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    const leaves = registrations.map((r) => BigInt(r.identityCommitment));
    const tree = new MerkleTree(this.depth, leaves);

    this.trees.set(electionId, tree);

    logger.info(
      `Merkle tree initialized for election ${electionId} with ${leaves.length} leaves`
    );

    return tree;
  }

  /**
   * Add voter commitment to tree
   */
  async addCommitment(
    electionId: string,
    commitment: string
  ): Promise<{ index: number; root: string }> {
    const tree = await this.getOrCreateTree(electionId);

    const commitmentBigInt = BigInt(commitment);
    const index = tree.insert(commitmentBigInt);
    const root = tree.getRoot().toString();

    logger.info(
      `Added commitment to election ${electionId}: index=${index}, new root=${root.slice(0, 10)}...`
    );

    // Update election with new Merkle root
    await prisma.election.update({
      where: { id: electionId },
      data: { merkleRoot: root },
    });

    return { index, root };
  }

  /**
   * Get Merkle proof for a commitment
   */
  async getProof(
    electionId: string,
    commitment: string
  ): Promise<MerkleProof | null> {
    const tree = await this.getOrCreateTree(electionId);
    const leaves = tree.getLeaves();

    const commitmentBigInt = BigInt(commitment);
    const leafIndex = leaves.findIndex((l) => l === commitmentBigInt);

    if (leafIndex === -1) {
      logger.warn(
        `Commitment not found in tree for election ${electionId}: ${commitment.slice(0, 10)}...`
      );
      return null;
    }

    return tree.getProof(leafIndex);
  }

  /**
   * Get current Merkle root for election
   */
  async getRoot(electionId: string): Promise<string> {
    const tree = await this.getOrCreateTree(electionId);
    return tree.getRoot().toString();
  }

  /**
   * Get voter count for election
   */
  async getVoterCount(electionId: string): Promise<number> {
    const tree = await this.getOrCreateTree(electionId);
    return tree.getLeafCount();
  }

  /**
   * Verify a Merkle proof
   */
  verifyProof(proof: MerkleProof): boolean {
    return MerkleTree.verifyProof(
      proof.root,
      proof.leaf,
      proof.pathElements,
      proof.pathIndices
    );
  }

  /**
   * Check if commitment exists in tree
   */
  async isCommitmentRegistered(
    electionId: string,
    commitment: string
  ): Promise<boolean> {
    const tree = await this.getOrCreateTree(electionId);
    const leaves = tree.getLeaves();
    const commitmentBigInt = BigInt(commitment);

    return leaves.some((l) => l === commitmentBigInt);
  }

  /**
   * Rebuild tree from database
   */
  async rebuildTree(electionId: string): Promise<string> {
    // Remove cached tree
    this.trees.delete(electionId);

    // Recreate tree from database
    const tree = await this.getOrCreateTree(electionId);
    const root = tree.getRoot().toString();

    // Update election with rebuilt root
    await prisma.election.update({
      where: { id: electionId },
      data: { merkleRoot: root },
    });

    logger.info(
      `Rebuilt Merkle tree for election ${electionId}: ${tree.getLeafCount()} leaves, root=${root.slice(0, 10)}...`
    );

    return root;
  }

  /**
   * Get external nullifier for election (used in proof generation)
   */
  async getExternalNullifier(electionId: string): Promise<string> {
    // Use poseidon hash of election ID as external nullifier
    const election = await prisma.election.findUnique({
      where: { id: electionId },
    });

    if (!election) {
      throw new Error("Election not found");
    }

    // Combine election ID and contract address for uniqueness
    const nullifierInput = BigInt(
      "0x" + Buffer.from(electionId + (election.contractAddress || "")).toString("hex").slice(0, 62)
    );

    return poseidon2([nullifierInput, BigInt(0)]).toString();
  }

  /**
   * Clear tree cache for an election
   */
  clearCache(electionId: string): void {
    this.trees.delete(electionId);
  }

  /**
   * Clear all tree caches
   */
  clearAllCaches(): void {
    this.trees.clear();
  }

  /**
   * Get tree statistics
   */
  async getTreeStats(electionId: string): Promise<{
    leafCount: number;
    root: string;
    depth: number;
    maxCapacity: number;
  }> {
    const tree = await this.getOrCreateTree(electionId);

    return {
      leafCount: tree.getLeafCount(),
      root: tree.getRoot().toString(),
      depth: this.depth,
      maxCapacity: 2 ** this.depth,
    };
  }
}

// Export singleton instance
export const merkleTreeService = new MerkleTreeService();
