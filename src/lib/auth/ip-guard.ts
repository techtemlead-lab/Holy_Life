import { writeAuditLog } from "@/lib/auth/audit";
import { hashSensitiveValue } from "@/lib/auth/crypto";
import { db } from "@/lib/db";

export const IP_RATE_LIMITS = {
  registerMaxPerWindow: 5,
  verifyMaxPerWindow: 12,
  resendMaxPerWindow: 8,
  recoveryMaxPerWindow: 8,
  loginIpAutoBlockThreshold: 12,
  adminLoginIpAutoBlockThreshold: 8,
  windowMinutes: 15,
} as const;

export function normalizeIpAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let clean = raw.trim();
  if (!clean) return null;
  if (clean.toLowerCase().startsWith("::ffff:")) {
    clean = clean.slice(7);
  }
  if (clean.length > 64) return null;
  if (!/^[a-fA-F0-9:.]+$/.test(clean)) return null;
  return clean.toLowerCase();
}

export function isValidIpFormat(raw: string): boolean {
  const normalized = normalizeIpAddress(raw);
  if (!normalized) return false;
  // IPv4
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalized)) {
    return normalized.split(".").every((part) => {
      const n = Number(part);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
  }
  // IPv6 (basic structural check)
  return normalized.includes(":") && normalized.length >= 2 && normalized.length <= 45;
}

export function computeAutoBlockMinutes(previousHits: number): number {
  if (previousHits >= 2) return 1440; // 24 hours
  if (previousHits >= 1) return 360;  // 6 hours
  return 60;                          // 1 hour
}

export function isBotHoneypotTriggered(value: FormDataEntryValue | null): boolean {
  if (typeof value !== "string") return false;
  return value.trim().length > 0;
}

export type IpBlockState =
  | { blocked: false; retryAfterSeconds: 0; reason: null; blockedUntil: null }
  | { blocked: true; retryAfterSeconds: number; reason: string; blockedUntil: Date | null };

export async function getActiveIpBlock(rawIp: string | null | undefined): Promise<IpBlockState> {
  const ip = normalizeIpAddress(rawIp);
  if (!ip) {
    return { blocked: false, retryAfterSeconds: 0, reason: null, blockedUntil: null };
  }

  try {
    const record = await db.blockedIp.findUnique({ where: { ipAddress: ip } });
    if (!record) {
      return { blocked: false, retryAfterSeconds: 0, reason: null, blockedUntil: null };
    }
    if (record.blockedUntil === null) {
      return {
        blocked: true,
        retryAfterSeconds: 86_400,
        reason: record.reason,
        blockedUntil: null,
      };
    }
    const remainingMs = record.blockedUntil.getTime() - Date.now();
    if (remainingMs <= 0) {
      return { blocked: false, retryAfterSeconds: 0, reason: null, blockedUntil: null };
    }
    return {
      blocked: true,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
      reason: record.reason,
      blockedUntil: record.blockedUntil,
    };
  } catch {
    return { blocked: false, retryAfterSeconds: 0, reason: null, blockedUntil: null };
  }
}

export async function blockIpAddress(input: {
  ip: string | null | undefined;
  reason: string;
  source?: "AUTO" | "MANUAL";
  durationMinutes?: number | null;
  blockedById?: string | null;
  userAgent?: string | null;
}): Promise<{ blocked: boolean; blockedUntil: Date | null }> {
  const ip = normalizeIpAddress(input.ip);
  if (!ip) return { blocked: false, blockedUntil: null };

  const source = input.source ?? "AUTO";
  const existing = await db.blockedIp.findUnique({ where: { ipAddress: ip } });
  const durationMinutes =
    input.durationMinutes === null
      ? null
      : typeof input.durationMinutes === "number" && input.durationMinutes > 0
        ? input.durationMinutes
        : computeAutoBlockMinutes(existing?.hitCount ?? 0);

  const blockedUntil =
    durationMinutes === null ? null : new Date(Date.now() + durationMinutes * 60_000);

  const saved = await db.blockedIp.upsert({
    where: { ipAddress: ip },
    update: {
      reason: input.reason.slice(0, 300),
      source,
      hitCount: { increment: 1 },
      blockedUntil,
      blockedById: input.blockedById ?? existing?.blockedById ?? null,
    },
    create: {
      ipAddress: ip,
      reason: input.reason.slice(0, 300),
      source,
      hitCount: 1,
      blockedUntil,
      blockedById: input.blockedById ?? null,
    },
  });

  await writeAuditLog({
    actorId: input.blockedById ?? null,
    action: "ACCOUNT_LOCKED",
    department: "SYSTEM",
    targetType: "BlockedIp",
    targetId: saved.id,
    ipAddress: ip,
    userAgent: input.userAgent ?? null,
    metadata: {
      source,
      reason: saved.reason,
      durationMinutes: durationMinutes ?? "PERMANENT",
      hitCount: saved.hitCount,
    },
  }).catch(() => undefined);

  return { blocked: true, blockedUntil: saved.blockedUntil };
}

export async function unblockIpAddress(ipIdOrAddress: string, actorId: string): Promise<boolean> {
  const trimmed = ipIdOrAddress.trim();
  const normalized = normalizeIpAddress(trimmed);
  const existing = await db.blockedIp.findFirst({
    where: normalized
      ? { OR: [{ id: trimmed }, { ipAddress: normalized }] }
      : { id: trimmed },
  });
  if (!existing) return false;

  await db.blockedIp.delete({ where: { id: existing.id } });

  // Clear associated rate-limit buckets so the unblocked user can immediately proceed
  const buckets = [
    "register",
    "verify",
    "resend",
    "recovery",
    "login-ip",
    "admin-login-ip",
    "super-admin-login-ip",
    "login-autoban",
    "admin-login-autoban",
    "super-admin-login-autoban",
  ];
  for (const bucket of buckets) {
    const key = bucket.endsWith("-ip") || bucket.endsWith("-autoban")
      ? `${bucket}:${existing.ipAddress}`
      : `ip-rate:${bucket}:${existing.ipAddress}`;
    await db.loginThrottle
      .delete({ where: { identifierHash: hashSensitiveValue(key) } })
      .catch(() => undefined);
  }

  await writeAuditLog({
    actorId,
    action: "UPDATE",
    department: "SYSTEM",
    targetType: "BlockedIp",
    targetId: existing.id,
    ipAddress: existing.ipAddress,
    metadata: { action: "UNBLOCK", ipAddress: existing.ipAddress },
  }).catch(() => undefined);

  return true;
}

export async function enforceIpRateLimit(input: {
  ip: string | null | undefined;
  bucket: "register" | "verify" | "resend" | "recovery";
  maxAttempts: number;
  windowMinutes?: number;
  blockReason: string;
  userAgent?: string | null;
}): Promise<{ allowed: boolean; blocked: boolean; retryAfterSeconds: number; reason: string | null }> {
  const ip = normalizeIpAddress(input.ip);
  if (!ip) {
    return { allowed: true, blocked: false, retryAfterSeconds: 0, reason: null };
  }

  const activeBlock = await getActiveIpBlock(ip);
  if (activeBlock.blocked) {
    return {
      allowed: false,
      blocked: true,
      retryAfterSeconds: activeBlock.retryAfterSeconds,
      reason: activeBlock.reason,
    };
  }

  const identifierHash = hashSensitiveValue(`ip-rate:${input.bucket}:${ip}`);
  const now = new Date();
  const windowMs = (input.windowMinutes ?? IP_RATE_LIMITS.windowMinutes) * 60_000;

  const nextCount = await db.$transaction(async (tx) => {
    const existing = await tx.loginThrottle.findUnique({ where: { identifierHash } });
    const insideWindow = existing && now.getTime() - existing.windowStartedAt.getTime() <= windowMs;
    const count = insideWindow ? existing.failureCount + 1 : 1;

    await tx.loginThrottle.upsert({
      where: { identifierHash },
      update: {
        failureCount: count,
        windowStartedAt: insideWindow ? existing.windowStartedAt : now,
        lastFailureAt: now,
        lockedUntil: null,
      },
      create: {
        identifierHash,
        failureCount: count,
        windowStartedAt: now,
        lastFailureAt: now,
      },
    });

    return count;
  });

  if (nextCount > input.maxAttempts) {
    const result = await blockIpAddress({
      ip,
      reason: input.blockReason,
      source: "AUTO",
      userAgent: input.userAgent,
    });
    const retryAfterSeconds = result.blockedUntil
      ? Math.max(60, Math.ceil((result.blockedUntil.getTime() - Date.now()) / 1000))
      : 86_400;
    return {
      allowed: false,
      blocked: true,
      retryAfterSeconds,
      reason: input.blockReason,
    };
  }

  return { allowed: true, blocked: false, retryAfterSeconds: 0, reason: null };
}
