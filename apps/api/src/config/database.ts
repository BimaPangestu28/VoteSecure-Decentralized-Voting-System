/**
 * Database configuration using Prisma
 */

import { PrismaClient } from "@prisma/client";
import { logger } from "./logger.js";

// Create Prisma client with logging
export const prisma = new PrismaClient({
  log: [
    { level: "query", emit: "event" },
    { level: "error", emit: "stdout" },
    { level: "info", emit: "stdout" },
    { level: "warn", emit: "stdout" },
  ],
});

// Log queries in development
prisma.$on("query" as never, (e: { query: string; duration: number }) => {
  logger.debug(`Query: ${e.query} (${e.duration}ms)`);
});

// Graceful shutdown
process.on("beforeExit", async () => {
  await prisma.$disconnect();
});

export default prisma;
