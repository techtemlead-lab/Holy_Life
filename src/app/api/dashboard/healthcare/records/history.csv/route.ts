import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { csvRows } from "@/lib/finance/csv";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) return new NextResponse("Sign in is required.", { status: 401 });

  const patient = await db.patientProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      patientCode: true,
      vitals: {
        orderBy: { recordedAt: "desc" },
        take: 1000,
        select: {
          id: true,
          source: true,
          recordedAt: true,
          heightCm: true,
          weightKg: true,
          bmi: true,
          systolicMmHg: true,
          diastolicMmHg: true,
          bloodGlucoseMgDl: true,
          temperatureC: true,
          pulseBpm: true,
          oxygenSaturation: true,
          notes: true,
        },
      },
    },
  });

  if (!patient) return new NextResponse("No linked patient record was found.", { status: 404 });

  const rows = [
    [
      "Recorded at",
      "Source",
      "Height (cm)",
      "Weight (kg)",
      "BMI",
      "Systolic (mmHg)",
      "Diastolic (mmHg)",
      "Blood pressure",
      "Blood glucose (mg/dL)",
      "Temperature (C)",
      "Pulse (bpm)",
      "SpO2 (%)",
      "Notes",
    ],
    ...patient.vitals.map((vital) => [
      vital.recordedAt.toISOString(),
      vital.source === "MEMBER_SELF" ? "Self reported" : "Clinical team",
      vital.heightCm?.toString() ?? "",
      vital.weightKg?.toString() ?? "",
      vital.bmi?.toString() ?? "",
      vital.systolicMmHg ?? "",
      vital.diastolicMmHg ?? "",
      vital.systolicMmHg && vital.diastolicMmHg ? `${vital.systolicMmHg}/${vital.diastolicMmHg}` : "",
      vital.bloodGlucoseMgDl?.toString() ?? "",
      vital.temperatureC?.toString() ?? "",
      vital.pulseBpm ?? "",
      vital.oxygenSaturation ?? "",
      vital.notes ?? "",
    ]),
  ];

  await writeAuditLog({
    actorId: session.user.id,
    action: "EXPORT",
    department: "HEALTHCARE",
    targetType: "OwnHealthHistoryExport",
    targetId: patient.id,
    metadata: { rowCount: patient.vitals.length, format: "csv" },
  });

  const filename = `holy-life-health-history-${patient.patientCode}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(`\uFEFF${csvRows(rows)}`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
