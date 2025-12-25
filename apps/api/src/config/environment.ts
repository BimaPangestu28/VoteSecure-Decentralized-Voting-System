/**
 * Environment configuration
 *
 * Loads and validates environment variables with sensible defaults.
 */

import dotenv from "dotenv";
import { z } from "zod";

// Load environment variables
dotenv.config({ path: "../../.env" });

// Environment schema
const envSchema = z.object({
  // Server
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.string().default("3000").transform(Number),
  API_URL: z.string().default("http://localhost:3000"),

  // Database
  DATABASE_URL: z.string().default("postgresql://postgres:password@localhost:5432/votesecure"),

  // Redis
  REDIS_HOST: z.string().default("localhost"),
  REDIS_PORT: z.string().default("6379").transform(Number),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.string().default("0").transform(Number),
  REDIS_URL: z.string().optional(),

  // JWT
  JWT_SECRET: z.string().default("dev-secret-change-in-production"),
  JWT_EXPIRES_IN: z.string().default("1h"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

  // Encryption
  ENCRYPTION_KEY: z.string().optional(),

  // Blockchain
  POLYGON_AMOY_RPC_URL: z
    .string()
    .default("https://rpc-amoy.polygon.technology/"),
  POLYGON_MAINNET_RPC_URL: z.string().default("https://polygon-rpc.com"),
  PRIVATE_KEY: z.string().optional(),

  // Contract addresses
  ZK_VERIFIER_ADDRESS: z.string().optional(),
  VOTER_REGISTRY_ADDRESS: z.string().optional(),
  ELECTION_FACTORY_ADDRESS: z.string().optional(),

  // KYC
  KYC_PROVIDER: z.enum(["mock", "onfido", "jumio"]).default("mock"),
  KYC_API_KEY: z.string().optional(),
  KYC_API_SECRET: z.string().optional(),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.string().default("60000").transform(Number),
  RATE_LIMIT_MAX_REQUESTS: z.string().default("100").transform(Number),

  // CORS
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:8081"),

  // Logging
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

// Parse and validate environment
const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.format());
  process.exit(1);
}

const env = parsedEnv.data;

// Export configuration object
export const config = {
  // Server
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  apiUrl: env.API_URL,
  isDevelopment: env.NODE_ENV === "development",
  isProduction: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",

  // Database
  databaseUrl: env.DATABASE_URL,

  // Redis
  redis: {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    db: env.REDIS_DB,
    url: env.REDIS_URL,
  },

  // JWT
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,

  // Encryption
  encryptionKey: env.ENCRYPTION_KEY,

  // Blockchain
  polygonAmoyRpcUrl: env.POLYGON_AMOY_RPC_URL,
  polygonMainnetRpcUrl: env.POLYGON_MAINNET_RPC_URL,
  privateKey: env.PRIVATE_KEY,

  // Contract addresses
  zkVerifierAddress: env.ZK_VERIFIER_ADDRESS,
  voterRegistryAddress: env.VOTER_REGISTRY_ADDRESS,
  electionFactoryAddress: env.ELECTION_FACTORY_ADDRESS,

  // KYC
  kycProvider: env.KYC_PROVIDER,
  kycApiKey: env.KYC_API_KEY,
  kycApiSecret: env.KYC_API_SECRET,

  // Rate limiting
  rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
  rateLimitMaxRequests: env.RATE_LIMIT_MAX_REQUESTS,

  // CORS
  corsOrigins: env.CORS_ORIGINS.split(",").map((origin) => origin.trim()),

  // Logging
  logLevel: env.LOG_LEVEL,
} as const;

export type Config = typeof config;

// Environment object for services (structured format)
export const environment = {
  blockchain: {
    rpcUrl: env.NODE_ENV === "production"
      ? env.POLYGON_MAINNET_RPC_URL
      : env.POLYGON_AMOY_RPC_URL,
    privateKey: env.PRIVATE_KEY || "",
    factoryAddress: env.ELECTION_FACTORY_ADDRESS || "",
    verifierAddress: env.ZK_VERIFIER_ADDRESS || "",
    registryAddress: env.VOTER_REGISTRY_ADDRESS || "",
  },
  merkleTree: {
    depth: 20, // Supports 2^20 = 1,048,576 voters
  },
  circuits: {
    path: process.env.CIRCUITS_PATH || "../../packages/circuits/build",
  },
};
