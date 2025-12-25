/**
 * Election routes (public endpoints)
 */

import { Router } from "express";
import { prisma } from "../config/database.js";
import { ApiError } from "../middleware/error.middleware.js";

const router = Router();

/**
 * List all elections
 * GET /api/elections
 */
router.get("/", async (req, res, next) => {
  try {
    const { status, page = "1", limit = "10" } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const where = status
      ? { status: status as string }
      : {
          status: {
            in: [
              "REGISTRATION_OPEN",
              "REGISTRATION_CLOSED",
              "VOTING_ACTIVE",
              "VOTING_ENDED",
              "RESULTS_REVEALED",
            ],
          },
        };

    const [elections, total] = await Promise.all([
      prisma.election.findMany({
        where,
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          startTime: true,
          endTime: true,
          registrationDeadline: true,
          contractAddress: true,
          chainId: true,
          _count: {
            select: {
              candidates: true,
              voterRegistrations: true,
            },
          },
        },
        orderBy: { startTime: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.election.count({ where }),
    ]);

    res.json({
      elections: elections.map((e) => ({
        ...e,
        candidateCount: e._count.candidates,
        voterCount: e._count.voterRegistrations,
        _count: undefined,
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get election details
 * GET /api/elections/:id
 */
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    const election = await prisma.election.findUnique({
      where: { id },
      include: {
        candidates: {
          orderBy: { position: "asc" },
        },
        _count: {
          select: {
            voterRegistrations: true,
          },
        },
      },
    });

    if (!election) {
      throw ApiError.notFound("Election not found");
    }

    res.json({
      election: {
        ...election,
        voterCount: election._count.voterRegistrations,
        _count: undefined,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get election candidates
 * GET /api/elections/:id/candidates
 */
router.get("/:id/candidates", async (req, res, next) => {
  try {
    const { id } = req.params;

    const election = await prisma.election.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!election) {
      throw ApiError.notFound("Election not found");
    }

    const candidates = await prisma.candidate.findMany({
      where: { electionId: id },
      orderBy: { position: "asc" },
    });

    res.json({ candidates });
  } catch (error) {
    next(error);
  }
});

/**
 * Get election results (only after reveal)
 * GET /api/elections/:id/results
 */
router.get("/:id/results", async (req, res, next) => {
  try {
    const { id } = req.params;

    const election = await prisma.election.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        contractAddress: true,
      },
    });

    if (!election) {
      throw ApiError.notFound("Election not found");
    }

    if (election.status !== "RESULTS_REVEALED") {
      throw ApiError.badRequest(
        "Results have not been revealed yet",
        "RESULTS_NOT_REVEALED"
      );
    }

    // In a real implementation, fetch results from blockchain
    // For now, return placeholder
    res.json({
      election: {
        id: election.id,
        title: election.title,
      },
      results: {
        message:
          "Results should be fetched from blockchain at " +
          election.contractAddress,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Verify a vote was recorded
 * POST /api/elections/:id/verify-vote
 */
router.post("/:id/verify-vote", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { commitment } = req.body;

    if (!commitment) {
      throw ApiError.badRequest("Vote commitment required");
    }

    const election = await prisma.election.findUnique({
      where: { id },
      select: {
        contractAddress: true,
        status: true,
      },
    });

    if (!election) {
      throw ApiError.notFound("Election not found");
    }

    if (!election.contractAddress) {
      throw ApiError.badRequest("Election not yet deployed to blockchain");
    }

    // In a real implementation, call the smart contract's verifyVote function
    // For now, return placeholder
    res.json({
      message:
        "Vote verification should call contract at " + election.contractAddress,
      commitment,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
