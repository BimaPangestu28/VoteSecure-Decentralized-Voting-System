/**
 * VoteSecure API Server
 *
 * Main entry point for the backend API server.
 * Provides RESTful endpoints for:
 * - User authentication (JWT + WebAuthn)
 * - Voter registration and verification
 * - Election management
 * - ZK proof generation
 * - Blockchain interaction
 */

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config/environment.js";
import { logger } from "./config/logger.js";
import { getRedisClient, closeRedisClient, isRedisConnected } from "./config/redis.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { requestLogger } from "./middleware/logging.middleware.js";
import { standardRateLimiter, strictRateLimiter } from "./middleware/rateLimit.middleware.js";

// Import routes
import authRoutes from "./routes/auth.routes.js";
import voterRoutes from "./routes/voter.routes.js";
import electionRoutes from "./routes/election.routes.js";
import adminRoutes from "./routes/admin.routes.js";

const app = express();

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
  })
);

// Rate limiting (Redis-backed)
app.use(standardRateLimiter);

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use(requestLogger);

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || "0.1.0",
    services: {
      redis: isRedisConnected() ? "connected" : "disconnected",
    },
  });
});

// API Routes
app.use("/api/auth", strictRateLimiter, authRoutes);
app.use("/api/voter", strictRateLimiter, voterRoutes);
app.use("/api/elections", electionRoutes);
app.use("/api/admin", adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handling
app.use(errorHandler);

// Start server
const PORT = config.port;

async function startServer() {
  try {
    // Initialize Redis connection
    if (config.redis.host || config.redis.url) {
      try {
        await getRedisClient();
        logger.info("Redis connected successfully");
      } catch (error) {
        logger.warn("Redis connection failed, rate limiting will be disabled:", error);
      }
    }

    const server = app.listen(PORT, () => {
      logger.info(`VoteSecure API server running on port ${PORT}`);
      logger.info(`Environment: ${config.nodeEnv}`);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully...`);

      server.close(async () => {
        logger.info("HTTP server closed");

        try {
          await closeRedisClient();
        } catch (error) {
          logger.error("Error closing Redis:", error);
        }

        process.exit(0);
      });

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.error("Forced shutdown after timeout");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();

export default app;
