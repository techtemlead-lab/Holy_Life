import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDoctorWalletLedger } from "@/lib/finance/clinic-service";
import { csvRows } from "@/lib/finance/csv";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });

  const canManageAll =
    hasPermission(session.user, "system.finance.payout.manage") ||
    hasPermission(session.user, "system.finance.commission.manage");
  const canOwnWallet =
    isDoctorUser(session.user) ||
    hasPermission(session.user, "system.finance.doctor-wallet.view") ||
    hasPermission(session.user, "healthcare.doctors.schedule.manage");

  if (!canManageAll && !canOwnWallet) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const requestedDoctorId = url.searchParams.get("doctorId")?.trim() || null;

  let targetDoctorId: string | null = null;
  if (canManageAll && requestedDoctorId) {
    targetDoctorId = requestedDoctorId;
  } else {
    const ownDoctor = await db.doctorProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    targetDoctorId = ownDoctor?.id ?? null;
  }

  if (!targetDoctorId) {
    return new NextResponse("Doctor profile not found", { status: 404 });
  }

  const wallet = await getDoctorWalletLedger(targetDoctorId);
  const summary = wallet.summary;

  const rows: string[][] = [
    ["Section", "Code / Date", "Patient / Method", "Status / Account", "Gross / Amount", "Clinic Share", "Doctor Earning / Ref"],
    ...(summary
      ? [
          ["Summary", summary.doctorName, summary.departmentName, summary.ruleType === "PERCENTAGE" ? `${summary.clinicShareValue}%` : `Fixed ${summary.clinicShareValue}`, String(summary.collectedAmount), String(summary.clinicCommission), String(summary.doctorEarning)],
          ["Summary", "Withdrawn", "", "PAID", String(summary.withdrawnAmount), "", ""],
          ["Summary", "Pending Balance", "", "AVAILABLE", String(summary.pendingBalance), "", ""],
        ]
      : []),
    ...wallet.transactions.map((t) => [
      "Consultation",
      `${t.code} (${t.appointmentDate.toISOString().slice(0, 10)})`,
      t.patientName,
      t.accountStatus,
      String(t.grossAmount),
      String(t.clinicCommission),
      String(t.doctorEarning),
    ]),
    ...wallet.payouts.map((p) => [
      "Payout",
      p.code,
      p.method,
      `${p.status} | ${p.accountDetails}`,
      String(Number(p.amount)),
      "",
      p.transactionRef ?? "",
    ]),
  ];

  await writeAuditLog({
    actorId: session.user.id,
    action: "EXPORT",
    department: "HEALTHCARE",
    targetType: "DoctorFinanceStatementExport",
    targetId: targetDoctorId,
    metadata: { rows: rows.length },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csvRows(rows), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="doctor-finance-statement-${stamp}.csv"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
