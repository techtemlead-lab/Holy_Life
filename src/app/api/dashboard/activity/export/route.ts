import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { getUserFullAuditTrail } from "@/lib/dashboard/activity-audit";

export const dynamic = "force-dynamic";

function csvCell(value: string | null | undefined): string {
  const raw = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const trail = await getUserFullAuditTrail(session.user.id, 300);

  await writeAuditLog({
    actorId: session.user.id,
    action: "EXPORT",
    department: "SYSTEM",
    targetType: "UserAuditLog",
    targetId: session.user.id,
    metadata: { rows: trail.entries.length, format: "CSV" },
    ipAddress: clientIp(request),
    userAgent: userAgent(request),
  });

  const header = [
    "Timestamp",
    "Category",
    "Action",
    "Department",
    "Title",
    "Description",
    "Page Path",
    "Target Type",
    "Target ID",
    "Device",
    "IP Address",
    "Details",
  ]
    .map(csvCell)
    .join(",");

  const lines = trail.entries.map((entry) =>
    [
      entry.occurredAt,
      entry.category,
      entry.action,
      entry.department,
      entry.title,
      entry.description,
      entry.pagePath ?? entry.href ?? "",
      entry.targetType,
      entry.targetId ?? "",
      entry.device ?? "",
      entry.ipAddress ?? "",
      entry.details.map((d) => `${d.key}: ${d.value}`).join(" | "),
    ]
      .map(csvCell)
      .join(","),
  );

  const csv = [header, ...lines].join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="holy-life-activity-audit.csv"',
      "Cache-Control": "no-store",
    },
  });
}
