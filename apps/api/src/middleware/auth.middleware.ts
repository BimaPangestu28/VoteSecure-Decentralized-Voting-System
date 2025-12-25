/**
 * Authentication middleware
 */

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config/environment.js";
import { prisma } from "../config/database.js";
import { ApiError } from "./error.middleware.js";

/**
 * JWT payload structure
 */
export interface JwtPayload {
  userId: string;
  email: string;
  roles: string[];
  iat: number;
  exp: number;
}

/**
 * Extended request with user info
 */
export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

/**
 * Verify JWT token and attach user to request
 */
export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      throw ApiError.unauthorized("No token provided");
    }

    const token = authHeader.slice(7);

    // Verify token
    const payload = jwt.verify(token, config.jwtSecret) as JwtPayload;

    // Check if user still exists
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true },
    });

    if (!user) {
      throw ApiError.unauthorized("User not found");
    }

    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      next(ApiError.unauthorized("Token expired", "TOKEN_EXPIRED"));
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(ApiError.unauthorized("Invalid token", "INVALID_TOKEN"));
    } else {
      next(error);
    }
  }
}

/**
 * Require specific roles
 */
export function requireRoles(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }

    const hasRole = roles.some((role) => req.user!.roles.includes(role));

    if (!hasRole) {
      return next(ApiError.forbidden("Insufficient permissions"));
    }

    next();
  };
}

/**
 * Require verified identity
 */
export async function requireVerifiedIdentity(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized();
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { identityVerified: true },
    });

    if (!user?.identityVerified) {
      throw ApiError.forbidden(
        "Identity verification required",
        "IDENTITY_NOT_VERIFIED"
      );
    }

    next();
  } catch (error) {
    next(error);
  }
}
