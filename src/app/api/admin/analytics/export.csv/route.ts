import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasGlobalPermission } from "@/lib/auth/session";
import { platformAnalytics } from "@/lib/analytics/queries";
import { analyticsRange } from "@/lib/analytics/validation";
import { csvRows } from "@/lib/finance/csv";
import { writeAuditLog } from "@/lib/auth/audit";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !hasGlobalPermission(session.user, "system.analytics.platform.export")) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const range = analyticsRange(
      url.searchParams.get("from") ?? undefined,
      url.searchParams.get("to") ?? undefined,
    );
    const data = await platformAnalytics(range);

    const rows: unknown[][] = [
      ["Platform summary", "Value"],
      ["Verified net revenue", data.revenue.total],
      ["Healthcare revenue", data.revenue.healthcare],
      ["Commerce revenue", data.revenue.commerce],
      ["Learning revenue", data.revenue.learning],
      ["New users", data.users],
      ["New patient records", data.patientGrowth.newPatients],
      ["Total patient records", data.patientGrowth.totalPatients],
      ["Patient growth rate %", data.patientGrowth.growthRate ?? ""],
      ["Appointments", data.appointments],
      ["Completed appointments", data.completedAppointments],
      ["No shows", data.noShows],
      ["Cancelled appointments", data.appointmentAnalytics.cancelled],
      ["Appointment completion rate %", data.appointmentAnalytics.completionRate],
      ["Signed prescriptions", data.signedPrescriptions],
      ["Orders", data.orders],
      ["Delivered orders", data.deliveredOrders],
      ["Course enrollments", data.enrollments],
      ["Completed course enrollments", data.completions],
      ["Certificates", data.certificates],
      ["Audit events", data.auditEvents],
      ["Sensitive data views", data.sensitiveViews],
      [],
      ["Doctor-wise performance"],
      ["Doctor", "Specialization", "Appointments", "Completed", "No shows", "Cancelled", "Completion rate %"],
      ...data.doctorPerformance.map((doctor) => [
        doctor.name,
        doctor.specialization,
        doctor.appointments,
        doctor.completed,
        doctor.noShows,
        doctor.cancelled,
        doctor.completionRate,
      ]),
      [],
      ["Program-wise performance"],
      ["Program", "Enrollments", "Active", "Completed", "Cancelled", "Average progress %", "Completion rate %", "Verified net revenue"],
      ...data.programPerformance.map((program) => [
        program.name,
        program.enrollments,
        program.active,
        program.completed,
        program.cancelled,
        program.averageProgress,
        program.completionRate,
        program.revenue,
      ]),
      [],
      ["Product sales"],
      ["Product", "Units", "Captured order value"],
      ...data.productSales.map((product) => [product.name, product.quantity, product.orderValue]),
      [],
      ["Course sales"],
      ["Course", "Enrollments", "Active", "Completed", "Cancelled", "Suspended", "Approved by Super Admin", "Completion rate %", "Verified net revenue"],
      ...data.courseSales.map((course) => [
        course.title,
        course.enrollments,
        course.active,
        course.completed,
        course.cancelled,
        course.suspended,
        course.superAdminApproved,
        course.completionRate,
        course.revenue,
      ]),
      [],
      ["Monthly performance"],
      ["Month", "Verified revenue", "Appointments", "New patients", "Orders", "Course enrollments", "Program enrollments"],
      ...data.monthlyPerformance.map((month) => [
        month.label,
        month.revenue,
        month.appointments,
        month.newPatients,
        month.orders,
        month.courseEnrollments,
        month.programEnrollments,
      ]),
    ];

    await writeAuditLog({
      actorId: session.user.id,
      action: "EXPORT",
      department: "SYSTEM",
      targetType: "PlatformAnalyticsExport",
      metadata: {
        from: url.searchParams.get("from") ?? null,
        to: url.searchParams.get("to") ?? null,
        sections: ["summary", "doctor", "program", "product", "course", "monthly"],
      },
    });

    return new NextResponse(csvRows(rows), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="holy-life-platform-analytics-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    console.error("Analytics export failed", error);
    return new NextResponse("Invalid analytics request", { status: 400 });
  }
}
