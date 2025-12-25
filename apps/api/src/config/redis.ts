/**
 * Redis client configuration
 *
 * Provides a configured Redis client with password authentication support.
 */

import { createClient, RedisClientType } from "redis";
import { config } from "./environment";

let redisClient: RedisClientType | null = null;

/**
 * Build Redis connection URL from config
 */
function buildRedisUrl(): string {
  // If REDIS_URL is explicitly set, use it
  if (config.redis.url) {
    return config.redis.url;
  }

  const { host, port, password, db } = config.redis;

  // Build URL with or without password
  if (password) {
    return `redis://:${encodeURIComponent(password)}@${host}:${port}/${db}`;
  }

  return `redis://${host}:${port}/${db}`;
}

/**
 * Get or create Redis client instance
 */
export async function getRedisClient(): Promise<RedisClientType> {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  const url = buildRedisUrl();

  redisClient = createClient({
    url,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          console.error("Redis: Max reconnection attempts reached");
          return new Error("Max reconnection attempts reached");
        }
        // Exponential backoff: 100ms, 200ms, 400ms, ...
        return Math.min(retries * 100, 3000);
      },
      connectTimeout: 10000,
    },
  });

  redisClient.on("error", (err) => {
    console.error("Redis Client Error:", err.message);
  });

  redisClient.on("connect", () => {
    console.log("Redis: Connecting...");
  });

  redisClient.on("ready", () => {
    console.log("Redis: Connected and ready");
  });

  redisClient.on("reconnecting", () => {
    console.log("Redis: Reconnecting...");
  });

  await redisClient.connect();

  return redisClient;
}

/**
 * Close Redis connection
 */
export async function closeRedisClient(): Promise<void> {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    redisClient = null;
    console.log("Redis: Connection closed");
  }
}

/**
 * Check if Redis is connected
 */
export function isRedisConnected(): boolean {
  return redisClient !== null && redisClient.isOpen;
}

/**
 * Redis cache helper functions
 */
export const cache = {
  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    const client = await getRedisClient();
    const value = await client.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as unknown as T;
    }
  },

  /**
   * Set value in cache with optional TTL (in seconds)
   */
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const client = await getRedisClient();
    const stringValue = typeof value === "string" ? value : JSON.stringify(value);

    if (ttlSeconds) {
      await client.setEx(key, ttlSeconds, stringValue);
    } else {
      await client.set(key, stringValue);
    }
  },

  /**
   * Delete key from cache
   */
  async del(key: string): Promise<void> {
    const client = await getRedisClient();
    await client.del(key);
  },

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    const client = await getRedisClient();
    const result = await client.exists(key);
    return result === 1;
  },

  /**
   * Set key expiration
   */
  async expire(key: string, seconds: number): Promise<void> {
    const client = await getRedisClient();
    await client.expire(key, seconds);
  },

  /**
   * Increment a counter
   */
  async incr(key: string): Promise<number> {
    const client = await getRedisClient();
    return await client.incr(key);
  },

  /**
   * Get remaining TTL of a key
   */
  async ttl(key: string): Promise<number> {
    const client = await getRedisClient();
    return await client.ttl(key);
  },
};

export default redisClient;
