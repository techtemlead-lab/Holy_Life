import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

function csvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (
    !session ||
    (!hasPermission(session.user, "learning.courses.course.view") && !session.user.isSuperAdmin)
  ) {
    return NextResponse.json({ error: "Permission required." }, { status: 403 });
  }

  const rows = await db.courseEnrollment.findMany({
    where: { superAdminApprovedAt: { not: null } },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      course: { select: { title: true, price: true, currency: true } },
      superAdminApprovedBy: { select: { name: true } },
    },
    orderBy: { superAdminApprovedAt: "desc" },
    take: 5000,
  });

  await writeAuditLog({
    actorId: session.user.id,
    action: "EXPORT",
    department: "LEARNING",
    targetType: "SuperAdminCourseApprovalReport",
    targetId: "csv",
    metadata: { rowCount: rows.length },
    ipAddress: clientIp(request),
    userAgent: userAgent(request),
  });

  const header = [
    "Student",
    "Contact",
    "Course",
    "Waived Fee",
    "Approval Status",
    "Approved By",
    "Reason",
    "Approved At",
    "Enrollment Status",
    "Progress %",
  ];

  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((row) =>
      [
        row.user.name,
        row.user.phone ?? row.user.email ?? "",
        row.course.title,
        `${row.course.currency} ${Number(row.course.price).toFixed(2)}`,
        "Approved by Super Admin",
        row.superAdminApprovedBy?.name ?? "Super Admin",
        row.superAdminApprovalReason ?? "Approved by Super Admin",
        row.superAdminApprovedAt ? row.superAdminApprovedAt.toISOString() : "",
        row.status,
        row.progressPercent,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="super-admin-course-approvals.csv"',
      "Cache-Control": "no-store",
    },
  });
}
