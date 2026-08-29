import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../config/env";

// ─── Prisma v7 + PostgreSQL adapter ──────────────────────
// v7 requires an explicit driver adapter; we use PrismaPg (node-pg).

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
  });

  return new PrismaClient({
    adapter,
    log:
      env.NODE_ENV === "development"
        ? ["query", "warn", "error"]
        : ["warn", "error"],
  });
}

// ─── Singleton — prevents connection pool exhaustion in dev ──
// ts-node-dev creates fresh module instances on every reload;
// storing the client on `globalThis` keeps a single instance alive.

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma;
}
