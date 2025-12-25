/**
 * Admin routes
 */

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database.js";
import { ApiError } from "../middleware/error.middleware.js";
import {
  authenticate,
  requireRoles,
  AuthenticatedRequest,
} from "../middleware/auth.middleware.js";

const router = Router();

// All admin routes require authentication and ADMIN role
router.use(authenticate);
router.use(requireRoles("ADMIN", "ELECTION_CREATOR"));

// Validation schemas
const createElectionSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  registrationDeadline: z.string().datetime(),
  candidates: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        description: z.string().optional(),
      })
    )
    .optional(),
});

const addCandidateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
});

/**
 * Create a new election
 * POST /api/admin/elections
 */
router.post("/elections", async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = createElectionSchema.parse(req.body);

    const startTime = new Date(data.startTime);
    const endTime = new Date(data.endTime);
    const registrationDeadline = new Date(data.registrationDeadline);

    // Validate times
    const now = new Date();
    if (registrationDeadline <= now) {
      throw ApiError.badRequest("Registration deadline must be in the future");
    }
    if (startTime <= registrationDeadline) {
      throw ApiError.badRequest(
        "Start time must be after registration deadline"
      );
    }
    if (endTime <= startTime) {
      throw ApiError.badRequest("End time must be after start time");
    }

    // Create election with candidates
    const election = await prisma.election.create({
      data: {
        title: data.title,
        description: data.description,
        startTime,
        endTime,
        registrationDeadline,
        status: "REGISTRATION_OPEN",
        createdBy: req.user!.userId,
        candidates: data.candidates
          ? {
              create: data.candidates.map((c, index) => ({
                name: c.name,
                description: c.description,
                position: index + 1,
              })),
            }
          : undefined,
      },
      include: {
        candidates: true,
      },
    });

    res.status(201).json({
      message: "Election created successfully",
      election,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Update an election
 * PUT /api/admin/elections/:id
 */
router.put("/elections/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const { id } = req.params;

    const election = await prisma.election.findUnique({
      where: { id },
    });

    if (!election) {
      throw ApiError.notFound("Election not found");
    }

    if (election.status !== "DRAFT" && election.status !== "REGISTRATION_OPEN") {
      throw ApiError.badRequest(
        "Cannot modify election after registration closes"
      );
    }

    const updated = await prisma.election.update({
      where: { id },
      data: {
        title: req.body.title,
        description: req.body.description,
      },
    });

    res.json({ election: updated });
  } catch (error) {
    next(error);
  }
});

/**
 * Add candidate to election
 * POST /api/admin/elections/:id/candidates
 */
router.post(
  "/elections/:id/candidates",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { id } = req.params;
      const data = addCandidateSchema.parse(req.body);

      const election = await prisma.election.findUnique({
        where: { id },
        include: {
          candidates: {
            orderBy: { position: "desc" },
            take: 1,
          },
        },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      if (
        election.status !== "DRAFT" &&
        election.status !== "REGISTRATION_OPEN"
      ) {
        throw ApiError.badRequest("Cannot add candidates after voting starts");
      }

      const nextPosition = (election.candidates[0]?.position ?? 0) + 1;

      const candidate = await prisma.candidate.create({
        data: {
          electionId: id,
          name: data.name,
          description: data.description,
          imageUrl: data.imageUrl,
          position: nextPosition,
        },
      });

      res.status(201).json({ candidate });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Finalize voter registration and build Merkle tree
 * POST /api/admin/elections/:id/finalize
 */
router.post(
  "/elections/:id/finalize",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { id } = req.params;

      const election = await prisma.election.findUnique({
        where: { id },
        include: {
          voterRegistrations: {
            where: { status: "APPROVED" },
            select: { identityCommitment: true },
          },
        },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      if (election.status !== "REGISTRATION_OPEN") {
        throw ApiError.badRequest("Election registration is not open");
      }

      const commitments = election.voterRegistrations.map(
        (r) => r.identityCommitment
      );

      if (commitments.length === 0) {
        throw ApiError.badRequest("No approved voter registrations");
      }

      // In a real implementation:
      // 1. Build Merkle tree from commitments
      // 2. Store Merkle root
      // 3. Update each registration with Merkle index

      // For now, just update status
      await prisma.election.update({
        where: { id },
        data: {
          status: "REGISTRATION_CLOSED",
          merkleRoot: "0x" + "0".repeat(64), // Placeholder
        },
      });

      res.json({
        message: "Registration finalized",
        voterCount: commitments.length,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Deploy election to blockchain
 * POST /api/admin/elections/:id/deploy
 */
router.post(
  "/elections/:id/deploy",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { id } = req.params;

      const election = await prisma.election.findUnique({
        where: { id },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      if (election.contractAddress) {
        throw ApiError.badRequest("Election already deployed");
      }

      // In a real implementation:
      // 1. Connect to blockchain provider
      // 2. Deploy election contract via factory
      // 3. Add candidates
      // 4. Set Merkle root
      // 5. Store contract address

      res.json({
        message: "Deployment would happen here",
        electionId: id,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Reveal election results
 * POST /api/admin/elections/:id/reveal
 */
router.post(
  "/elections/:id/reveal",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { id } = req.params;

      const election = await prisma.election.findUnique({
        where: { id },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      if (election.status !== "VOTING_ENDED") {
        throw ApiError.badRequest("Election voting has not ended");
      }

      // In a real implementation:
      // 1. Call revealResults() on smart contract
      // 2. Fetch results from contract
      // 3. Update database

      await prisma.election.update({
        where: { id },
        data: { status: "RESULTS_REVEALED" },
      });

      res.json({ message: "Results revealed" });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
