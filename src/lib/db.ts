import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured.");
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg(
      {
        connectionString: databaseUrl,
        max: 15,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10_000,
      },
      {
        onPoolError: (err) => {
          console.error("PostgreSQL pool error", err);
        },
        onConnectionError: (err) => {
          console.error("PostgreSQL connection error", err);
        },
      },
    ),
  });

globalForPrisma.prisma = db;

const TRANSIENT_ERROR_CODES = new Set([
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "57P01",
  "57P02",
  "57P03",
  "08000",
  "08003",
  "08006",
  "P1001",
  "P1002",
  "P1017",
]);

const TRANSIENT_ERROR_MESSAGES = [
  "connection terminated",
  "connection error",
  "server closed the connection",
];

function extractTransientMatch(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const record = value as { code?: unknown; message?: unknown };
  if (typeof record.code === "string" && TRANSIENT_ERROR_CODES.has(record.code)) {
    return true;
  }
  if (typeof record.message === "string") {
    const lower = record.message.toLowerCase();
    if (TRANSIENT_ERROR_MESSAGES.some((needle) => lower.includes(needle))) {
      return true;
    }
  }
  return false;
}

export function isTransientDbError(error: unknown): boolean {
  if (extractTransientMatch(error)) return true;
  if (error && typeof error === "object" && "cause" in error) {
    return extractTransientMatch((error as { cause?: unknown }).cause);
  }
  return false;
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 2,
  baseDelayMs = 120,
): Promise<T> {
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      return await operation();
    } catch (error) {
      if (attempt >= maxAttempts || !isTransientDbError(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    }
  }
}
