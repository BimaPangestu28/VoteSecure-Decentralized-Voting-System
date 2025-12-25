/**
 * Voter routes
 */

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database.js";
import { ApiError } from "../middleware/error.middleware.js";
import {
  authenticate,
  requireVerifiedIdentity,
  AuthenticatedRequest,
} from "../middleware/auth.middleware.js";

const router = Router();

// All voter routes require authentication
router.use(authenticate);

// Validation schemas
const registerForElectionSchema = z.object({
  identityCommitment: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
});

/**
 * Get voter's registrations
 * GET /api/voter/registrations
 */
router.get("/registrations", async (req: AuthenticatedRequest, res, next) => {
  try {
    const registrations = await prisma.voterRegistration.findMany({
      where: { userId: req.user!.userId },
      include: {
        election: {
          select: {
            id: true,
            title: true,
            status: true,
            startTime: true,
            endTime: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ registrations });
  } catch (error) {
    next(error);
  }
});

/**
 * Register for an election
 * POST /api/voter/register/:electionId
 */
router.post(
  "/register/:electionId",
  requireVerifiedIdentity,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { electionId } = req.params;
      const { identityCommitment } = registerForElectionSchema.parse(req.body);

      // Check election exists and is open for registration
      const election = await prisma.election.findUnique({
        where: { id: electionId },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      if (election.status !== "REGISTRATION_OPEN") {
        throw ApiError.badRequest(
          "Election is not open for registration",
          "REGISTRATION_CLOSED"
        );
      }

      if (new Date() > election.registrationDeadline) {
        throw ApiError.badRequest(
          "Registration deadline has passed",
          "REGISTRATION_DEADLINE_PASSED"
        );
      }

      // Check if already registered
      const existingRegistration = await prisma.voterRegistration.findUnique({
        where: {
          userId_electionId: {
            userId: req.user!.userId,
            electionId,
          },
        },
      });

      if (existingRegistration) {
        throw ApiError.conflict(
          "Already registered for this election",
          "ALREADY_REGISTERED"
        );
      }

      // Check if commitment already used
      const commitmentExists = await prisma.voterRegistration.findUnique({
        where: { identityCommitment },
      });

      if (commitmentExists) {
        throw ApiError.conflict(
          "Identity commitment already registered",
          "COMMITMENT_EXISTS"
        );
      }

      // Create registration
      const registration = await prisma.voterRegistration.create({
        data: {
          userId: req.user!.userId,
          electionId,
          identityCommitment,
          status: "APPROVED", // Auto-approve for verified users
        },
        select: {
          id: true,
          identityCommitment: true,
          status: true,
          createdAt: true,
        },
      });

      res.status(201).json({
        message: "Successfully registered for election",
        registration,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Check eligibility for an election
 * GET /api/voter/eligibility/:electionId
 */
router.get(
  "/eligibility/:electionId",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { electionId } = req.params;

      // Check election exists
      const election = await prisma.election.findUnique({
        where: { id: electionId },
        select: {
          id: true,
          status: true,
          merkleRoot: true,
        },
      });

      if (!election) {
        throw ApiError.notFound("Election not found");
      }

      // Check registration
      const registration = await prisma.voterRegistration.findUnique({
        where: {
          userId_electionId: {
            userId: req.user!.userId,
            electionId,
          },
        },
      });

      if (!registration) {
        return res.json({
          eligible: false,
          reason: "Not registered for this election",
        });
      }

      if (registration.status !== "APPROVED") {
        return res.json({
          eligible: false,
          reason: `Registration status: ${registration.status}`,
        });
      }

      // Return eligibility with Merkle proof if available
      res.json({
        eligible: true,
        registration: {
          id: registration.id,
          identityCommitment: registration.identityCommitment,
          merkleIndex: registration.merkleIndex,
        },
        merkleRoot: election.merkleRoot,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Submit identity for verification (mock implementation)
 * POST /api/voter/verify-identity
 */
router.post("/verify-identity", async (req: AuthenticatedRequest, res, next) => {
  try {
    // In a real implementation, this would:
    // 1. Accept government ID and selfie images
    // 2. Send to KYC provider (Onfido, Jumio, etc.)
    // 3. Verify identity and face match
    // 4. Store hashed ID for deduplication

    // Mock: Auto-verify for development
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: {
        identityVerified: true,
        identityVerifiedAt: new Date(),
      },
    });

    res.json({
      message: "Identity verified successfully",
      verified: true,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
