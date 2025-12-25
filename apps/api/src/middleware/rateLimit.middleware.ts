/**
 * Rate limiting middleware using Redis
 *
 * Implements sliding window rate limiting with Redis backend.
 */

import { Request, Response, NextFunction } from "express";
import { cache, isRedisConnected } from "../config/redis";
import { config } from "../config/environment";

interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
  skipFailedRequests?: boolean;
  message?: string;
}

interface RateLimitInfo {
  count: number;
  resetTime: number;
}

/**
 * Create rate limiter middleware
 */
export function createRateLimiter(options: RateLimitOptions = {}) {
  const {
    windowMs = config.rateLimitWindowMs,
    maxRequests = config.rateLimitMaxRequests,
    keyPrefix = "rl",
    skipFailedRequests = false,
    message = "Too many requests, please try again later",
  } = options;

  const windowSeconds = Math.ceil(windowMs / 1000);

  return async (req: Request, res: Response, next: NextFunction) => {
    // Skip rate limiting if Redis is not connected
    if (!isRedisConnected()) {
      console.warn("Rate limiter: Redis not connected, skipping rate limit check");
      return next();
    }

    // Generate key based on IP address
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;

    try {
      // Get current count
      const currentCount = await cache.incr(key);

      // Set expiration on first request
      if (currentCount === 1) {
        await cache.expire(key, windowSeconds);
      }

      // Get remaining TTL
      const ttl = await cache.ttl(key);
      const resetTime = Date.now() + ttl * 1000;

      // Set rate limit headers
      res.setHeader("X-RateLimit-Limit", maxRequests);
      res.setHeader("X-RateLimit-Remaining", Math.max(0, maxRequests - currentCount));
      res.setHeader("X-RateLimit-Reset", Math.ceil(resetTime / 1000));

      // Check if over limit
      if (currentCount > maxRequests) {
        res.setHeader("Retry-After", ttl);

        return res.status(429).json({
          error: "Too Many Requests",
          message,
          retryAfter: ttl,
        });
      }

      // Track failed requests if configured
      if (skipFailedRequests) {
        res.on("finish", async () => {
          if (res.statusCode >= 400) {
            // Decrement count for failed requests
            const client = await import("../config/redis").then(m => m.getRedisClient());
            await client.decr(key);
          }
        });
      }

      next();
    } catch (error) {
      console.error("Rate limiter error:", error);
      // Don't block requests if rate limiting fails
      next();
    }
  };
}

/**
 * Strict rate limiter for sensitive endpoints (auth, voting)
 */
export const strictRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 10,
  keyPrefix: "rl:strict",
  message: "Too many attempts, please wait before trying again",
});

/**
 * Standard rate limiter for general API endpoints
 */
export const standardRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  keyPrefix: "rl:standard",
});

/**
 * Lenient rate limiter for public/read-only endpoints
 */
export const lenientRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 300,
  keyPrefix: "rl:lenient",
});

/**
 * Get rate limit info for a specific IP
 */
export async function getRateLimitInfo(
  ip: string,
  keyPrefix: string = "rl"
): Promise<RateLimitInfo | null> {
  const key = `${keyPrefix}:${ip}`;

  try {
    const count = await cache.get<number>(key);
    const ttl = await cache.ttl(key);

    if (count === null) {
      return null;
    }

    return {
      count: typeof count === "number" ? count : parseInt(count, 10),
      resetTime: Date.now() + ttl * 1000,
    };
  } catch {
    return null;
  }
}

/**
 * Reset rate limit for a specific IP
 */
export async function resetRateLimit(
  ip: string,
  keyPrefix: string = "rl"
): Promise<void> {
  const key = `${keyPrefix}:${ip}`;
  await cache.del(key);
}
