import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { getClinicFinancialReport } from "@/lib/finance/clinic-service";
import { paymentMethodBucketLabel } from "@/lib/finance/clinic-rules";
import { csvRows } from "@/lib/finance/csv";
import { buildFinanceExcelXml, buildFinanceReportPdf } from "@/lib/finance/pdf";
import { reportDate } from "@/lib/finance/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.user, "system.reports.financial-report.export")) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const fromRaw = url.searchParams.get("from") ?? undefined;
    const toRaw = url.searchParams.get("to") ?? undefined;
    const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
    const from = reportDate(fromRaw);
    const to = reportDate(toRaw, true);
    const periodLabel =
      fromRaw && toRaw ? `${fromRaw} to ${toRaw}` : fromRaw ? `From ${fromRaw}` : toRaw ? `Until ${toRaw}` : "All time";

    const report = await getClinicFinancialReport({ from, to, periodLabel });
    const stamp = new Date().toISOString().slice(0, 10);

    await writeAuditLog({
      actorId: session.user.id,
      action: "EXPORT",
      department: "SYSTEM",
      targetType: "FinanceReportExport",
      metadata: { format, periodLabel },
    });

    if (format === "pdf") {
      const pdfBytes = buildFinanceReportPdf(report);
      return new Response(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="holy-life-financial-report-${stamp}.pdf"`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }

    if (format === "excel" || format === "xls") {
      const xml = buildFinanceExcelXml(report);
      return new NextResponse(xml, {
        status: 200,
        headers: {
          "content-type": "application/vnd.ms-excel; charset=utf-8",
          "content-disposition": `attachment; filename="holy-life-financial-report-${stamp}.xls"`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }

    const rows: string[][] = [
      ["Section", "Label", "Count / Visits", "Gross / Collected", "Commission / Refund", "Net / Payable", "Pending / Due"],
      ["Summary", "Gross Collected", "", String(report.summary.grossCollected), "", "", ""],
      ["Summary", "Total Refunds", "", "", String(report.summary.totalRefunds), "", ""],
      ["Summary", "Net Revenue", "", "", "", String(report.summary.netRevenue), ""],
      ["Summary", "Total Expenses", "", "", String(report.summary.totalExpenses), "", ""],
      ["Summary", "Doctor Payable", "", "", "", String(report.summary.doctorPayable), String(report.summary.pendingDoctorPayouts)],
      ["Summary", "Net Profit", "", "", "", String(report.summary.netProfit), ""],
      ...report.paymentMethods.map((m) => [
        "Payment Method",
        paymentMethodBucketLabel(m.bucket),
        String(m.count),
        String(m.collected),
        String(m.refunded),
        String(m.net),
        "",
      ]),
      ...report.doctorRows.map((d) => [
        "Doctor Report",
        `${d.doctorName} (${d.department})`,
        String(d.appointments),
        String(d.grossFee),
        String(d.clinicCommission),
        String(d.doctorEarning),
        String(d.pendingPayout),
      ]),
      ...report.expenseByCategory.map((e) => [
        "Expense",
        e.label,
        String(e.count),
        String(e.amount),
        "",
        "",
        "",
      ]),
      ...report.dueAccounts.map((a) => [
        "Due Account",
        `${a.referenceCode} - ${a.customerName}`,
        a.domain,
        String(a.amountDue),
        String(a.netPaid),
        "",
        String(a.outstanding),
      ]),
    ];

    return new NextResponse(csvRows(rows), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="holy-life-financial-report-${stamp}.csv"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Comprehensive finance export failed", error);
    return new NextResponse("Invalid report request", { status: 400 });
  }
}
