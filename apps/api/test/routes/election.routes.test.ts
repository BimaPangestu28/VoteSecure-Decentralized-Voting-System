/**
 * Election routes tests
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import {
  createMockElection,
  createMockCandidate,
  generateTestToken,
  generateAdminToken,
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

// Admin middleware
const adminMiddleware = (req: any, res: any, next: any) => {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
};

// Election routes
app.get("/api/elections", async (req, res) => {
  try {
    const elections = await prisma.election.findMany({
      include: { candidates: true },
    });
    res.json({ elections });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch elections" });
  }
});

app.get("/api/elections/:id", async (req, res) => {
  try {
    const election = await prisma.election.findUnique({
      where: { id: req.params.id },
      include: { candidates: true },
    });

    if (!election) {
      return res.status(404).json({ error: "Election not found" });
    }

    res.json({ election });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch election" });
  }
});

app.post("/api/admin/elections", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, description, startTime, endTime, registrationDeadline } = req.body;

    if (!title || !startTime || !endTime || !registrationDeadline) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const election = await prisma.election.create({
      data: {
        title,
        description,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        registrationDeadline: new Date(registrationDeadline),
        createdBy: req.user.userId,
      },
    });

    res.status(201).json({ election });
  } catch (error) {
    res.status(500).json({ error: "Failed to create election" });
  }
});

app.post(
  "/api/admin/elections/:id/candidates",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Candidate name is required" });
      }

      const election = await prisma.election.findUnique({
        where: { id: req.params.id },
      });

      if (!election) {
        return res.status(404).json({ error: "Election not found" });
      }

      const candidate = await prisma.candidate.create({
        data: {
          name,
          description,
          electionId: req.params.id,
        },
      });

      res.status(201).json({ candidate });
    } catch (error) {
      res.status(500).json({ error: "Failed to add candidate" });
    }
  }
);

describe("Election Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/elections", () => {
    it("should return list of elections", async () => {
      const mockElections = [
        createMockElection({ id: "1", title: "Election 1" }),
        createMockElection({ id: "2", title: "Election 2" }),
      ];
      vi.mocked(prisma.election.findMany).mockResolvedValue(mockElections as any);

      const response = await request(app).get("/api/elections");

      expect(response.status).toBe(200);
      expect(response.body.elections).toHaveLength(2);
      expect(response.body.elections[0].title).toBe("Election 1");
    });

    it("should return empty array when no elections exist", async () => {
      vi.mocked(prisma.election.findMany).mockResolvedValue([]);

      const response = await request(app).get("/api/elections");

      expect(response.status).toBe(200);
      expect(response.body.elections).toHaveLength(0);
    });
  });

  describe("GET /api/elections/:id", () => {
    it("should return election by id", async () => {
      const mockElection = createMockElection();
      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);

      const response = await request(app).get("/api/elections/test-election-id");

      expect(response.status).toBe(200);
      expect(response.body.election.id).toBe(mockElection.id);
      expect(response.body.election.title).toBe(mockElection.title);
    });

    it("should return 404 for non-existent election", async () => {
      vi.mocked(prisma.election.findUnique).mockResolvedValue(null);

      const response = await request(app).get("/api/elections/non-existent-id");

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Election not found");
    });
  });

  describe("POST /api/admin/elections", () => {
    it("should create election with admin token", async () => {
      const mockElection = createMockElection();
      vi.mocked(prisma.election.create).mockResolvedValue(mockElection as any);

      const adminToken = generateAdminToken("admin-id");

      const response = await request(app)
        .post("/api/admin/elections")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "New Election",
          description: "Test description",
          startTime: new Date(Date.now() + 86400000).toISOString(),
          endTime: new Date(Date.now() + 172800000).toISOString(),
          registrationDeadline: new Date(Date.now() + 43200000).toISOString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.election).toBeDefined();
    });

    it("should reject without token", async () => {
      const response = await request(app)
        .post("/api/admin/elections")
        .send({
          title: "New Election",
        });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("No token provided");
    });

    it("should reject with non-admin token", async () => {
      const voterToken = generateTestToken("voter-id", "VOTER");

      const response = await request(app)
        .post("/api/admin/elections")
        .set("Authorization", `Bearer ${voterToken}`)
        .send({
          title: "New Election",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Admin access required");
    });

    it("should reject with missing required fields", async () => {
      const adminToken = generateAdminToken("admin-id");

      const response = await request(app)
        .post("/api/admin/elections")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "New Election",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Missing required fields");
    });
  });

  describe("POST /api/admin/elections/:id/candidates", () => {
    it("should add candidate to election", async () => {
      const mockElection = createMockElection();
      const mockCandidate = createMockCandidate();
      vi.mocked(prisma.election.findUnique).mockResolvedValue(mockElection as any);
      vi.mocked(prisma.candidate.create).mockResolvedValue(mockCandidate as any);

      const adminToken = generateAdminToken("admin-id");

      const response = await request(app)
        .post("/api/admin/elections/test-election-id/candidates")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Candidate Name",
          description: "Candidate description",
        });

      expect(response.status).toBe(201);
      expect(response.body.candidate.name).toBe(mockCandidate.name);
    });

    it("should reject candidate without name", async () => {
      const adminToken = generateAdminToken("admin-id");

      const response = await request(app)
        .post("/api/admin/elections/test-election-id/candidates")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          description: "No name provided",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Candidate name is required");
    });

    it("should reject for non-existent election", async () => {
      vi.mocked(prisma.election.findUnique).mockResolvedValue(null);

      const adminToken = generateAdminToken("admin-id");

      const response = await request(app)
        .post("/api/admin/elections/non-existent-id/candidates")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Candidate Name",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Election not found");
    });
  });
});
