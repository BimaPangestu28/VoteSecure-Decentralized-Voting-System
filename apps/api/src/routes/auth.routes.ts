/**
 * Authentication routes
 */

import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database.js";
import { config } from "../config/environment.js";
import { ApiError } from "../middleware/error.middleware.js";
import { authenticate, AuthenticatedRequest } from "../middleware/auth.middleware.js";

const router = Router();

// Validation schemas
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  phoneNumber: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

/**
 * Register a new user
 * POST /api/auth/register
 */
router.post("/register", async (req, res, next) => {
  try {
    const { email, password, phoneNumber } = registerSchema.parse(req.body);

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw ApiError.conflict("Email already registered");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        phoneNumber,
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Login with email and password
 * POST /api/auth/login
 */
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw ApiError.unauthorized("Invalid credentials", "INVALID_CREDENTIALS");
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.passwordHash);

    if (!validPassword) {
      throw ApiError.unauthorized("Invalid credentials", "INVALID_CREDENTIALS");
    }

    // Generate tokens
    const roles = user.roles.map((r) => r.role.name);
    const accessToken = generateAccessToken(user.id, user.email, roles);
    const refreshToken = await generateRefreshToken(user.id);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        identityVerified: user.identityVerified,
        roles,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Refresh access token
 * POST /api/auth/refresh
 */
router.post("/refresh", async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw ApiError.badRequest("Refresh token required");
    }

    // Find token
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw ApiError.unauthorized("Invalid or expired refresh token");
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { id: storedToken.userId },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw ApiError.unauthorized("User not found");
    }

    // Delete old refresh token
    await prisma.refreshToken.delete({
      where: { id: storedToken.id },
    });

    // Generate new tokens
    const roles = user.roles.map((r) => r.role.name);
    const accessToken = generateAccessToken(user.id, user.email, roles);
    const newRefreshToken = await generateRefreshToken(user.id);

    res.json({
      accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get current user info
 * GET /api/auth/me
 */
router.get("/me", authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        phoneNumber: true,
        identityVerified: true,
        identityVerifiedAt: true,
        walletAddress: true,
        mfaEnabled: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw ApiError.notFound("User not found");
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
});

/**
 * Logout (invalidate refresh token)
 * POST /api/auth/logout
 */
router.post("/logout", authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await prisma.refreshToken.deleteMany({
        where: {
          token: refreshToken,
          userId: req.user!.userId,
        },
      });
    }

    res.json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
});

// Helper functions

function generateAccessToken(
  userId: string,
  email: string,
  roles: string[]
): string {
  return jwt.sign({ userId, email, roles }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

async function generateRefreshToken(userId: string): Promise<string> {
  const token = jwt.sign({ userId }, config.jwtSecret, {
    expiresIn: config.jwtRefreshExpiresIn,
  });

  // Parse expiration
  const decoded = jwt.decode(token) as { exp: number };
  const expiresAt = new Date(decoded.exp * 1000);

  // Store in database
  await prisma.refreshToken.create({
    data: {
      token,
      userId,
      expiresAt,
    },
  });

  return token;
}

export default router;
