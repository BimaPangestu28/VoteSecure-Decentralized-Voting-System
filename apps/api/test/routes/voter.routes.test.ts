/**
 * Voter routes tests
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import {
  createMockUser,
  createMockElection,
  createMockVoterRegistration,
  generateTestToken,
} from "../utils/testHelpers";

// Create test app
const app = express();
app.use(express.json());

// Mock prisma
const prisma = new PrismaClient();

// Auth middleware
const authMiddleware = (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
};

// Voter routes
app.post("/api/voter/register/:electionId", authMiddleware, async (req, res) => {
  try {
    const { electionId } = req.params;
    const { identityCommitment } = req.body;

    if (!identityCommitment) {
      return res.status(400).json({ error: "Identity commitment is required" });
    }

    const election = await prisma.election.findUnique({
      where: { id: electionId },
    });

    if (!election) {
      return res.status(404).json({ error: "Election not found" });
    }

    if (new Date() > election.registrationDeadline) {
      return res.status(400).json({ error: "Registration deadline has passed" });
    }

    const existingRegistration = await prisma.voterRegistration.findUnique({
      where: {
        userId_electionId: {
          userId: req.user.userId,
          electionId,
        },
      },
    });

    if (existingRegistration) {
      return res.status(409).json({ error: "Already registered for this election" });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
    });

    if (!user?.identityVerified) {
      return res.status(403).json({ error: "Identity verification required" });
    }

    const registration = await prisma.voterRegistration.create({
      data: {
        userId: req.user.userId,
        electionId,
        identityCommitment,
        status: "APPROVED",
      },
    });

    res.status(201).json({ registration });
  } catch (error) {
    res.status(500).json({ error: "Failed to register for election" });
  }
});

app.get("/api/voter/registrations", authMiddleware, async (req, res) => {
  try {
    const registrations = await prisma.voterRegistration.findMany({
      where: { userId: req.user.userId },
      include: { election: true },
    });

    res.json({ registrations });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch registrations" });
  }
});

app.get("/api/voter/eligibility/:electionId", authMiddleware, async (req, res) => {
  try {
    const { electionId } = req.params;

    const registration = await prisma.voterRegistration.findUnique({
      where: {
        userId_electionId: {
          userId: req.user.userId,
          electionId,
        },
      },
    });

    const election = await prisma.election.findUnique({
      where: { id: electionId },
    });

    if (!election) {
      return res.status(404).json({ error: "Election not found" });
    }

    const isRegistered = registration?.status === "APPROVED";
    const isVotingOpen =
      new Date() >= election.startTime && new Date() <= election.endTime;

    res.json({
      isRegistered,
      isVotingOpen,
      canVote: isRegistered && isVotingOpen,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to check eligibility" });
  }
});

describe("Voter Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/voter/register/:electionId", () => {
    it("should register voter for election", async () => {
      const mockUser = createMockUser({ identityVerified: true });
      const mockElection = createMockElection({
        registrationDeadline: new Date(Date.now() + 86400000),
      });
      const mockRegistration = createMockVoterRegistration();

      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.voterRegistration.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(prisma.voterRegistration.create).mockResolvedValue(mockRegistration as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/test-election-id")
        .set("Authorization", `Bearer ${token}`)
        .send({
          identityCommitment: "0x123456789abcdef",
        });

      expect(response.status).toBe(201);
      expect(response.body.registration).toBeDefined();
    });

    it("should reject without identity commitment", async () => {
      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/test-election-id")
        .set("Authorization", `Bearer ${token}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Identity commitment is required");
    });

    it("should reject for non-existent election", async () => {
      vi.mocked(prisma.election.findUnique).mockResolvedValue(null);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/non-existent-id")
        .set("Authorization", `Bearer ${token}`)
        .send({
          identityCommitment: "0x123456789abcdef",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Election not found");
    });

    it("should reject after registration deadline", async () => {
      const mockElection = createMockElection({
        registrationDeadline: new Date(Date.now() - 86400000),
      });
      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/test-election-id")
        .set("Authorization", `Bearer ${token}`)
        .send({
          identityCommitment: "0x123456789abcdef",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Registration deadline has passed");
    });

    it("should reject duplicate registration", async () => {
      const mockElection = createMockElection({
        registrationDeadline: new Date(Date.now() + 86400000),
      });
      const existingRegistration = createMockVoterRegistration();

      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.voterRegistration.findUnique).mockResolvedValue(existingRegistration as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/test-election-id")
        .set("Authorization", `Bearer ${token}`)
        .send({
          identityCommitment: "0x123456789abcdef",
        });

      expect(response.status).toBe(409);
      expect(response.body.error).toBe("Already registered for this election");
    });

    it("should reject unverified user", async () => {
      const mockUser = createMockUser({ identityVerified: false });
      const mockElection = createMockElection({
        registrationDeadline: new Date(Date.now() + 86400000),
      });

      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.voterRegistration.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .post("/api/voter/register/test-election-id")
        .set("Authorization", `Bearer ${token}`)
        .send({
          identityCommitment: "0x123456789abcdef",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Identity verification required");
    });
  });

  describe("GET /api/voter/registrations", () => {
    it("should return user registrations", async () => {
      const mockRegistrations = [
        createMockVoterRegistration({ id: "1" }),
        createMockVoterRegistration({ id: "2" }),
      ];
      vi.mocked(prisma.voterRegistration.findMany).mockResolvedValue(mockRegistrations as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .get("/api/voter/registrations")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.registrations).toHaveLength(2);
    });

    it("should return empty array for user with no registrations", async () => {
      vi.mocked(prisma.voterRegistration.findMany).mockResolvedValue([]);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .get("/api/voter/registrations")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.registrations).toHaveLength(0);
    });
  });

  describe("GET /api/voter/eligibility/:electionId", () => {
    it("should return eligibility status for registered voter", async () => {
      const mockElection = createMockElection({
        startTime: new Date(Date.now() - 3600000),
        endTime: new Date(Date.now() + 86400000),
      });
      const mockRegistration = createMockVoterRegistration({ status: "APPROVED" });

      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.voterRegistration.findUnique).mockResolvedValue(mockRegistration as any);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .get("/api/voter/eligibility/test-election-id")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.isRegistered).toBe(true);
      expect(response.body.isVotingOpen).toBe(true);
      expect(response.body.canVote).toBe(true);
    });

    it("should return not eligible for unregistered voter", async () => {
      const mockElection = createMockElection({
        startTime: new Date(Date.now() - 3600000),
        endTime: new Date(Date.now() + 86400000),
      });

      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.voterRegistration.findUnique).mockResolvedValue(null);

      const token = generateTestToken("test-user-id");

      const response = await request(app)
        .get("/api/voter/eligibility/test-election-id")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.isRegistered).toBe(false);
      expect(response.body.canVote).toBe(false);
    });
  });
});
