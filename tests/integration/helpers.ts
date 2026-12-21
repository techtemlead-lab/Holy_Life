import "dotenv/config";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";

let cachedDb: PrismaClient | null = null;

export function uniqueTag(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

export async function getLiveDb(): Promise<PrismaClient> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to run live PostgreSQL integration tests.");
  }
  const { db } = await import("@/lib/db");
  try {
    await db.$queryRaw`SELECT 1`;
  } catch (error) {
    throw new Error(
      `PostgreSQL database is unreachable at configured DATABASE_URL. Ensure Docker db is running. (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  cachedDb = db;
  return db;
}

export async function disconnectLiveDb(): Promise<void> {
  if (cachedDb) {
    await cachedDb.$disconnect();
    cachedDb = null;
  }
}

export function resolveE2eBaseUrl(): string {
  return (process.env.E2E_BASE_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function extractCookie(
  response: Response,
  cookieName: string,
): { pair: string; value: string; raw: string } | null {
  const headerBag = response.headers as unknown as {
    getSetCookie?: () => string[];
    get: (name: string) => string | null;
  };
  const rawCookies =
    typeof headerBag.getSetCookie === "function"
      ? headerBag.getSetCookie()
      : headerBag.get("set-cookie")
        ? [headerBag.get("set-cookie")!]
        : [];

  for (const raw of rawCookies) {
    const firstPart = raw.split(";")[0]?.trim() ?? "";
    const eqIndex = firstPart.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = firstPart.slice(0, eqIndex).trim();
    if (name !== cookieName) continue;
    const value = firstPart.slice(eqIndex + 1);
    return { pair: `${name}=${value}`, value, raw };
  }
  return null;
}

export async function cleanupUserResidue(db: PrismaClient, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  await db.dashboardNotification.deleteMany({ where: { userId: { in: userIds } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await db.session.deleteMany({ where: { userId: { in: userIds } } });
}
