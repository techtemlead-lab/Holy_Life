import type { AuditAction, AuditLog, DepartmentCode } from "@/generated/prisma/client";
import { listDashboardActivity } from "@/lib/dashboard/queries";
import { db } from "@/lib/db";
import {
  humanizeRoutePath,
  inferDepartmentFromPath,
  parseDeviceSummary,
  sanitizeAuditMetadata,
  type UserAuditCategory,
  type UserAuditEntry,
} from "@/lib/dashboard/activity-audit-utils";

export * from "@/lib/dashboard/activity-audit-utils";

export type UserAuditSummary = {
  total: number;
  pageViews: number;
  actionsTaken: number;
  authEvents: number;
  healthcareCount: number;
  commerceCount: number;
  learningCount: number;
};

const AUTH_ACTIONS = new Set<AuditAction>([
  "LOGIN",
  "LOGOUT",
  "REGISTER",
  "VERIFY",
  "PASSWORD_CHANGE",
  "SESSION_REVOKE",
  "LOGIN_FAILED",
  "ACCOUNT_LOCKED",
]);

function hrefFromAuditTarget(
  targetType: string,
  targetId: string | null,
  metadata: Record<string, unknown> | null,
): string | null {
  if (targetType === "PageVisit" && targetId?.startsWith("/")) {
    return targetId;
  }
  const metaPath = typeof metadata?.path === "string" && metadata.path.startsWith("/")
    ? metadata.path
    : null;
  if (metaPath) return metaPath;

  if (targetType === "Appointment" && targetId) {
    return `/dashboard/healthcare/appointments/${targetId}`;
  }
  if (targetType === "Prescription" && targetId) {
    return `/dashboard/healthcare/prescriptions/${targetId}`;
  }
  if (targetType === "CommerceOrder") {
    const code = typeof metadata?.code === "string" ? metadata.code : null;
    return code
      ? `/dashboard/shopping/orders/detail?code=${encodeURIComponent(code)}`
      : "/dashboard/shopping/orders";
  }
  if (targetType === "UserAddress") return "/dashboard/profile/addresses";
  if (targetType === "PatientProfile" || targetType === "User" || targetType === "PatientVitals") {
    return targetType === "PatientVitals"
      ? "/dashboard/healthcare/records"
      : "/dashboard/profile";
  }
  if (targetType === "SupportTicket" && targetId) {
    return `/dashboard/support/${targetId}`;
  }
  if (targetType === "Session") return "/dashboard/profile/security";
  if (targetType === "PaymentTransaction" || targetType === "PaymentGatewayAttempt") {
    return "/dashboard/payments";
  }
  if (targetType === "WellnessEnrollment" && targetId) {
    return `/dashboard/healthcare/programs/${targetId}`;
  }
  if (targetType === "CourseEnrollment" || targetType === "CourseAssignmentSubmission") {
    return "/dashboard/learning/courses";
  }
  return null;
}

function actionLabel(action: AuditAction): string {
  switch (action) {
    case "PAGE_VIEW":
      return "Page visited";
    case "LOGIN":
      return "Signed in";
    case "LOGOUT":
      return "Signed out";
    case "REGISTER":
      return "Account registered";
    case "VERIFY":
      return "Contact verified";
    case "PASSWORD_CHANGE":
      return "Password changed";
    case "SESSION_REVOKE":
      return "Session revoked";
    case "LOGIN_FAILED":
      return "Failed sign-in attempt";
    case "ACCOUNT_LOCKED":
      return "Account temporarily locked";
    case "CREATE":
      return "Created";
    case "UPDATE":
      return "Updated";
    case "DELETE":
      return "Deleted";
    case "STATUS_CHANGE":
      return "Status changed";
    case "VIEW_SENSITIVE_DATA":
      return "Viewed clinical / receipt record";
    case "EXPORT":
      return "Exported / downloaded";
    default:
      return action.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  }
}

function formatAuditEntry(log: AuditLog): UserAuditEntry {
  const metadata =
    log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
      ? (log.metadata as Record<string, unknown>)
      : null;

  const isPageView = log.action === "PAGE_VIEW";
  const category: UserAuditCategory = isPageView
    ? "PAGE_VIEW"
    : AUTH_ACTIONS.has(log.action)
      ? "AUTH"
      : "ACTION";

  const pagePath =
    log.targetType === "PageVisit" && log.targetId?.startsWith("/")
      ? log.targetId
      : typeof metadata?.path === "string" && metadata.path.startsWith("/")
        ? metadata.path
        : null;

  const code = typeof metadata?.code === "string" ? metadata.code : null;
  const href = hrefFromAuditTarget(log.targetType, log.targetId, metadata);
  const department: DepartmentCode =
    log.department ?? (pagePath ? inferDepartmentFromPath(pagePath) : "SYSTEM");

  let title = `${actionLabel(log.action)} · ${log.targetType.replace(/([a-z])([A-Z])/g, "$1 $2")}`;
  let description = code ?? log.targetId ?? department;

  if (isPageView && pagePath) {
    const label = humanizeRoutePath(pagePath);
    title = `Visited ${label}`;
    description =
      typeof metadata?.referrer === "string" && metadata.referrer
        ? `${pagePath} · From ${metadata.referrer}`
        : pagePath;
  } else if (AUTH_ACTIONS.has(log.action)) {
    title = actionLabel(log.action);
    const channel = typeof metadata?.channel === "string" ? metadata.channel : null;
    description = channel
      ? `Verified via ${channel}`
      : parseDeviceSummary(log.userAgent) ?? "Account security event";
  } else {
    const toStatus = typeof metadata?.to === "string" ? metadata.to : null;
    const fromStatus = typeof metadata?.from === "string" ? metadata.from : null;
    const mode = typeof metadata?.consultationMode === "string" ? metadata.consultationMode : null;
    const parts = [
      code ?? log.targetId,
      fromStatus && toStatus ? `${fromStatus} → ${toStatus}` : toStatus,
      mode,
    ].filter(Boolean);
    if (parts.length) {
      description = parts.join(" · ");
    }
  }

  return {
    id: `audit-${log.id}`,
    source: "AUDIT",
    action: log.action,
    category,
    department,
    title,
    description,
    pagePath,
    href,
    targetType: log.targetType,
    targetId: log.targetId,
    ipAddress: log.ipAddress,
    device: parseDeviceSummary(log.userAgent),
    details: sanitizeAuditMetadata(log.metadata),
    status:
      typeof metadata?.to === "string"
        ? metadata.to
        : isPageView
          ? "VISITED"
          : log.action,
    occurredAt: log.createdAt.toISOString(),
  };
}

export async function getUserFullAuditTrail(
  userId: string,
  limit = 200,
): Promise<{ entries: UserAuditEntry[]; summary: UserAuditSummary }> {
  const safeLimit = Math.max(20, Math.min(limit, 500));

  const [auditLogs, fallbackRecords] = await Promise.all([
    db.auditLog.findMany({
      where: { actorId: userId },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
    }),
    listDashboardActivity(userId, 40),
  ]);

  const auditEntries = auditLogs.map(formatAuditEntry);

  const representedIds = new Set(
    auditLogs.map((l) => `${l.targetType}:${l.targetId ?? ""}`),
  );

  const recordEntries: UserAuditEntry[] = fallbackRecords
    .filter((rec) => {
      if (rec.id.startsWith("appointment-")) {
        return !representedIds.has(`Appointment:${rec.id.replace("appointment-", "")}`);
      }
      if (rec.id.startsWith("order-")) {
        return !representedIds.has(`CommerceOrder:${rec.id.replace("order-", "")}`);
      }
      if (rec.id.startsWith("enrollment-")) {
        return !representedIds.has(`CourseEnrollment:${rec.id.replace("enrollment-", "")}`);
      }
      return true;
    })
    .map((rec) => ({
      id: `rec-${rec.id}`,
      source: "RECORD",
      action: "RECORD",
      category: "ACTION",
      department: rec.department,
      title: rec.title,
      description: rec.description,
      pagePath: rec.href,
      href: rec.href,
      targetType: "AccountRecord",
      targetId: rec.id,
      ipAddress: null,
      device: null,
      details: rec.status ? [{ key: "Current status", value: rec.status }] : [],
      status: rec.status ?? null,
      occurredAt: rec.occurredAt.toISOString(),
    }));

  const entries = [...auditEntries, ...recordEntries].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  const summary: UserAuditSummary = {
    total: entries.length,
    pageViews: entries.filter((e) => e.category === "PAGE_VIEW").length,
    actionsTaken: entries.filter((e) => e.category === "ACTION").length,
    authEvents: entries.filter((e) => e.category === "AUTH").length,
    healthcareCount: entries.filter((e) => e.department === "HEALTHCARE").length,
    commerceCount: entries.filter((e) => e.department === "COMMERCE").length,
    learningCount: entries.filter((e) => e.department === "LEARNING").length,
  };

  return { entries, summary };
}
