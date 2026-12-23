import type { FinanceInvoice } from "@/lib/finance/invoice";
import { paymentMethodBucketLabel, type PaymentMethodBucket } from "@/lib/finance/clinic-rules";

export type FinanceReportExportData = {
  periodLabel: string;
  generatedAt: Date;
  currency: string;
  summary: {
    grossCollected: number;
    totalRefunds: number;
    netRevenue: number;
    doctorPayable: number;
    clinicCommission: number;
    totalExpenses: number;
    netProfit: number;
    totalDueOutstanding: number;
    pendingDoctorPayouts: number;
  };
  paymentMethods: Array<{
    bucket: PaymentMethodBucket;
    count: number;
    collected: number;
    refunded: number;
    net: number;
  }>;
  doctorRows: Array<{
    doctorName: string;
    department: string;
    appointments: number;
    grossFee: number;
    collected: number;
    clinicCommission: number;
    doctorEarning: number;
    withdrawn: number;
    pendingPayout: number;
  }>;
  expenseByCategory: Array<{
    category: string;
    label: string;
    count: number;
    amount: number;
  }>;
  dueAccounts: Array<{
    referenceCode: string;
    domain: string;
    customerName: string;
    amountDue: number;
    netPaid: number;
    outstanding: number;
    status: string;
  }>;
  superAdminApprovedCourses?: Array<{
    enrollmentId: string;
    studentName: string;
    studentContact: string;
    courseTitle: string;
    waivedAmount: number;
    currency: string;
    approvedByName: string;
    reason: string;
    approvedAt: Date | null;
    label: "Approved by Super Admin";
  }>;
};

function sanitizePdfText(value: string): string {
  return value
    .replace(/৳/g, "BDT ")
    .replace(/[–—]/g, "-")
    .replace(/·/g, " | ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pdfEscape(value: string): string {
  return sanitizePdfText(value)
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)");
}

function fmtMoney(amount: number, currency = "BDT"): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildSinglePagePdf(contentLines: string[]): Uint8Array {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const stream = contentLines.join("\n");
  const objects: string[] = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj`,
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
    `6 0 obj << /Length ${Buffer.byteLength(stream, "utf8")} >> stream\n${stream}\nendstream endobj`,
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, "utf8"));
    body += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(body, "utf8");
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Uint8Array.from(Buffer.from(body, "utf8"));
}

function pdfText(x: number, y: number, text: string, size = 10, bold = false, rgb = "0.08 0.11 0.10"): string {
  return `BT ${rgb} rg /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(text)}) Tj ET`;
}

function pdfRect(x: number, y: number, w: number, h: number, rgb: string): string {
  return `${rgb} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`;
}

function pdfLine(x1: number, y1: number, x2: number, y2: number, rgb = "0.82 0.85 0.84", width = 0.7): string {
  return `${rgb} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`;
}

export function buildFinanceInvoicePdf(invoice: FinanceInvoice): Uint8Array {
  const ops: string[] = [];
  // Brand top stripe
  ops.push(pdfRect(0, 824, 595.28, 18, "0.05 0.58 0.53"));
  ops.push(pdfRect(0, 735, 595.28, 89, "0.97 0.96 0.94"));

  // Header text
  ops.push(pdfText(40, 792, "HOLY LIFE", 20, true, "0.05 0.18 0.16"));
  ops.push(pdfText(40, 774, "Health, Fitness & Wellness Integrated Platform", 9, false, "0.35 0.42 0.40"));
  ops.push(pdfText(40, 756, "Official Invoice & Money Receipt", 10, true, "0.05 0.58 0.53"));

  ops.push(pdfText(365, 792, "INVOICE / RECEIPT", 12, true, "0.05 0.58 0.53"));
  ops.push(pdfText(365, 774, invoice.invoiceNumber, 10, true, "0.05 0.18 0.16"));
  ops.push(pdfText(365, 758, `Status: ${invoice.status}`, 9, false, "0.25 0.30 0.28"));
  ops.push(pdfText(365, 744, `Issued: ${invoice.issuedAt.toISOString().slice(0, 10)}`, 8.5, false, "0.38 0.44 0.42"));

  // Party & Ref boxes
  ops.push(pdfRect(40, 646, 250, 74, "0.98 0.98 0.97"));
  ops.push(pdfRect(305, 646, 250, 74, "0.98 0.98 0.97"));
  ops.push(pdfText(50, 704, "BILL TO", 8, true, "0.42 0.48 0.46"));
  ops.push(pdfText(50, 688, invoice.customer.name, 11, true));
  ops.push(pdfText(50, 672, invoice.customer.phone ? `Phone: ${invoice.customer.phone}` : "Phone: -", 8.5, false, "0.30 0.35 0.33"));
  ops.push(pdfText(50, 658, invoice.customer.email ? `Email: ${invoice.customer.email}` : invoice.customer.address ?? "", 8.5, false, "0.30 0.35 0.33"));

  ops.push(pdfText(315, 704, "REFERENCE DETAILS", 8, true, "0.42 0.48 0.46"));
  ops.push(pdfText(315, 688, `${invoice.domain} | ${invoice.referenceCode}`, 9.5, true));
  const meta1 = invoice.meta[1] ? `${invoice.meta[1].label}: ${invoice.meta[1].value}` : invoice.description;
  const meta2 = invoice.meta[2] ? `${invoice.meta[2].label}: ${invoice.meta[2].value}` : "";
  ops.push(pdfText(315, 672, meta1.slice(0, 44), 8.5, false, "0.30 0.35 0.33"));
  ops.push(pdfText(315, 658, meta2.slice(0, 44), 8.5, false, "0.30 0.35 0.33"));

  // Table Header
  let y = 612;
  ops.push(pdfRect(40, y, 515, 22, "0.05 0.18 0.16"));
  ops.push(pdfText(48, y + 7, "#", 8.5, true, "1 1 1"));
  ops.push(pdfText(72, y + 7, "Description", 8.5, true, "1 1 1"));
  ops.push(pdfText(355, y + 7, "Qty", 8.5, true, "1 1 1"));
  ops.push(pdfText(402, y + 7, "Unit Price", 8.5, true, "1 1 1"));
  ops.push(pdfText(482, y + 7, "Amount", 8.5, true, "1 1 1"));

  y -= 24;
  const maxLines = Math.min(invoice.lines.length, 14);
  for (let i = 0; i < maxLines; i += 1) {
    const line = invoice.lines[i];
    if (i % 2 === 1) ops.push(pdfRect(40, y - 4, 515, 22, "0.97 0.97 0.96"));
    ops.push(pdfText(48, y + 3, String(i + 1), 8.5));
    const desc = line.detail ? `${line.description} (${line.detail})` : line.description;
    ops.push(pdfText(72, y + 3, desc.slice(0, 54), 8.5));
    ops.push(pdfText(358, y + 3, String(line.quantity), 8.5));
    ops.push(pdfText(396, y + 3, fmtMoney(line.unitAmount, invoice.currency), 8.2));
    ops.push(pdfText(476, y + 3, fmtMoney(line.lineTotal, invoice.currency), 8.5, true));
    ops.push(pdfLine(40, y - 4, 555, y - 4, "0.90 0.91 0.90", 0.5));
    y -= 24;
  }

  // Totals & Payment Position
  y = Math.min(y - 16, 400);
  ops.push(pdfRect(40, y - 82, 240, 92, "0.97 0.96 0.94"));
  ops.push(pdfText(52, y - 6, "PAYMENT POSITION", 8, true, "0.42 0.48 0.46"));
  ops.push(pdfText(52, y - 24, `Verified Paid: ${fmtMoney(invoice.grossPaid, invoice.currency)}`, 9));
  ops.push(pdfText(52, y - 40, `Refunded: ${fmtMoney(invoice.refunded, invoice.currency)}`, 9));
  ops.push(pdfText(52, y - 56, `Net Paid: ${fmtMoney(invoice.netPaid, invoice.currency)}`, 9, true, "0.05 0.45 0.35"));
  ops.push(pdfText(52, y - 73, `Outstanding Due: ${fmtMoney(invoice.outstanding, invoice.currency)}`, 9.5, true, invoice.outstanding > 0 ? "0.75 0.30 0.08" : "0.05 0.45 0.35"));

  ops.push(pdfText(340, y - 8, "Subtotal:", 9, false, "0.35 0.40 0.38"));
  ops.push(pdfText(455, y - 8, fmtMoney(invoice.subtotal, invoice.currency), 9, true));
  ops.push(pdfText(340, y - 26, "Discount:", 9, false, "0.35 0.40 0.38"));
  ops.push(pdfText(455, y - 26, `-${fmtMoney(invoice.discount, invoice.currency)}`, 9, false, "0.05 0.45 0.35"));
  if (invoice.shipping > 0) {
    ops.push(pdfText(340, y - 42, "Shipping:", 9, false, "0.35 0.40 0.38"));
    ops.push(pdfText(455, y - 42, fmtMoney(invoice.shipping, invoice.currency), 9));
  }
  ops.push(pdfRect(332, y - 80, 223, 28, "0.05 0.18 0.16"));
  ops.push(pdfText(344, y - 70, "GRAND TOTAL", 9.5, true, "1 1 1"));
  ops.push(pdfText(448, y - 70, fmtMoney(invoice.total, invoice.currency), 10, true, "1 1 1"));

  // Payment Transactions
  let ty = y - 116;
  if (invoice.transactions.length > 0 && ty > 100) {
    ops.push(pdfText(40, ty, "RECENT TRANSACTIONS / RECEIPTS", 8.5, true, "0.05 0.58 0.53"));
    ty -= 14;
    for (const tx of invoice.transactions.slice(0, 6)) {
      ops.push(
        pdfText(
          40,
          ty,
          `${tx.receiptNumber} | ${tx.type} | ${tx.method} | ${tx.status} | ${fmtMoney(tx.amount, invoice.currency)}`,
          8,
          false,
          "0.25 0.30 0.28",
        ),
      );
      ty -= 13;
      if (ty < 72) break;
    }
  }

  // Footer
  ops.push(pdfLine(40, 56, 555, 56, "0.82 0.85 0.84", 0.6));
  ops.push(pdfText(40, 40, "Generated from the audited Holy Life immutable payment ledger. No hard deletions permitted.", 8, false, "0.45 0.50 0.48"));
  ops.push(pdfText(435, 40, `Printed ${new Date().toISOString().slice(0, 10)}`, 8, false, "0.45 0.50 0.48"));

  return buildSinglePagePdf(ops);
}

export function buildFinanceReportPdf(report: FinanceReportExportData): Uint8Array {
  const ops: string[] = [];
  ops.push(pdfRect(0, 824, 595.28, 18, "0.05 0.18 0.16"));
  ops.push(pdfRect(0, 750, 595.28, 74, "0.97 0.96 0.94"));
  ops.push(pdfText(40, 796, "HOLY LIFE - FINANCIAL REPORT", 16, true, "0.05 0.18 0.16"));
  ops.push(pdfText(40, 777, `Period: ${report.periodLabel}`, 10, false, "0.35 0.42 0.40"));
  ops.push(pdfText(40, 761, `Generated: ${report.generatedAt.toISOString().slice(0, 10)}`, 8.5, false, "0.45 0.50 0.48"));

  // KPI strip
  const kpis = [
    ["Gross Collected", fmtMoney(report.summary.grossCollected, report.currency)],
    ["Total Refunds", fmtMoney(report.summary.totalRefunds, report.currency)],
    ["Net Revenue", fmtMoney(report.summary.netRevenue, report.currency)],
    ["Total Expenses", fmtMoney(report.summary.totalExpenses, report.currency)],
    ["Doctor Payable", fmtMoney(report.summary.doctorPayable, report.currency)],
    ["Net Profit", fmtMoney(report.summary.netProfit, report.currency)],
  ];
  let y = 720;
  for (let i = 0; i < 3; i += 1) {
    const left = kpis[i];
    const right = kpis[i + 3];
    ops.push(pdfRect(40, y - 24, 248, 30, "0.96 0.97 0.96"));
    ops.push(pdfText(50, y - 6, left[0], 8, false, "0.42 0.48 0.46"));
    ops.push(pdfText(50, y - 19, left[1], 10, true, "0.05 0.18 0.16"));

    ops.push(pdfRect(307, y - 24, 248, 30, "0.96 0.97 0.96"));
    ops.push(pdfText(317, y - 6, right[0], 8, false, "0.42 0.48 0.46"));
    ops.push(pdfText(317, y - 19, right[1], 10, true, "0.05 0.58 0.53"));
    y -= 38;
  }

  // Payment method breakdown
  y -= 10;
  ops.push(pdfText(40, y, "PAYMENT METHOD BREAKDOWN", 9.5, true, "0.05 0.58 0.53"));
  y -= 16;
  for (const pm of report.paymentMethods.slice(0, 8)) {
    ops.push(
      pdfText(
        40,
        y,
        `${paymentMethodBucketLabel(pm.bucket)} (${pm.count} tx)  |  Collected: ${fmtMoney(pm.collected, report.currency)}  |  Refunded: ${fmtMoney(pm.refunded, report.currency)}  |  Net: ${fmtMoney(pm.net, report.currency)}`,
        8,
      ),
    );
    y -= 13;
  }

  // Doctor-wise summary
  y -= 12;
  ops.push(pdfText(40, y, "DOCTOR-WISE EARNING & COMMISSION REPORT", 9.5, true, "0.05 0.58 0.53"));
  y -= 16;
  for (const doc of report.doctorRows.slice(0, 10)) {
    ops.push(
      pdfText(
        40,
        y,
        `${doc.doctorName.slice(0, 22)} (${doc.appointments} visits) | Gross: ${doc.grossFee.toFixed(0)} | Clinic: ${doc.clinicCommission.toFixed(0)} | Doctor: ${doc.doctorEarning.toFixed(0)} | Pending: ${doc.pendingPayout.toFixed(0)}`,
        8,
      ),
    );
    y -= 13;
    if (y < 140) break;
  }

  // Expenses & Due summary
  if (y > 110) {
    y -= 10;
    ops.push(pdfText(40, y, "DUE & PENDING SUMMARY", 9.5, true, "0.05 0.58 0.53"));
    y -= 15;
    ops.push(
      pdfText(
        40,
        y,
        `Outstanding Patient/Customer Due: ${fmtMoney(report.summary.totalDueOutstanding, report.currency)}  |  Pending Doctor Payouts: ${fmtMoney(report.summary.pendingDoctorPayouts, report.currency)}`,
        8.5,
        true,
      ),
    );
  }

  ops.push(pdfLine(40, 52, 555, 52, "0.82 0.85 0.84", 0.6));
  ops.push(pdfText(40, 38, "Holy Life Finance & Audit Report - Generated automatically", 8, false, "0.45 0.50 0.48"));
  return buildSinglePagePdf(ops);
}

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function xmlCell(value: string | number): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${xmlEscape(String(value))}</Data></Cell>`;
}

function xmlWorksheet(name: string, rows: Array<Array<string | number>>): string {
  const safeName = xmlEscape(name.slice(0, 31));
  const rowXml = rows
    .map((row) => `<Row>${row.map(xmlCell).join("")}</Row>`)
    .join("\n");
  return `<Worksheet ss:Name="${safeName}"><Table>${rowXml}</Table></Worksheet>`;
}

export function buildFinanceExcelXml(report: FinanceReportExportData): string {
  const summaryRows: Array<Array<string | number>> = [
    ["Holy Life Financial Report", report.periodLabel],
    ["Metric", `Amount (${report.currency})`],
    ["Gross Collected", report.summary.grossCollected],
    ["Total Refunds", report.summary.totalRefunds],
    ["Net Revenue", report.summary.netRevenue],
    ["Clinic Commission", report.summary.clinicCommission],
    ["Doctor Payable", report.summary.doctorPayable],
    ["Total Expenses", report.summary.totalExpenses],
    ["Net Profit", report.summary.netProfit],
    ["Outstanding Due", report.summary.totalDueOutstanding],
    ["Pending Doctor Payouts", report.summary.pendingDoctorPayouts],
  ];

  const doctorRows: Array<Array<string | number>> = [
    ["Doctor", "Department", "Appointments", "Gross Fee", "Collected", "Clinic Commission", "Doctor Earning", "Withdrawn", "Pending Payout"],
    ...report.doctorRows.map((d) => [
      d.doctorName,
      d.department,
      d.appointments,
      d.grossFee,
      d.collected,
      d.clinicCommission,
      d.doctorEarning,
      d.withdrawn,
      d.pendingPayout,
    ]),
  ];

  const methodRows: Array<Array<string | number>> = [
    ["Payment Method", "Transactions", "Collected", "Refunded", "Net"],
    ...report.paymentMethods.map((m) => [
      paymentMethodBucketLabel(m.bucket),
      m.count,
      m.collected,
      m.refunded,
      m.net,
    ]),
  ];

  const expenseRows: Array<Array<string | number>> = [
    ["Category", "Entries", "Amount"],
    ...report.expenseByCategory.map((e) => [e.label, e.count, e.amount]),
  ];

  const dueRows: Array<Array<string | number>> = [
    ["Reference", "Department", "Customer", "Amount Due", "Net Paid", "Outstanding", "Status"],
    ...report.dueAccounts.map((a) => [
      a.referenceCode,
      a.domain,
      a.customerName,
      a.amountDue,
      a.netPaid,
      a.outstanding,
      a.status,
    ]),
  ];

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${xmlWorksheet("Summary", summaryRows)}
${xmlWorksheet("Doctor Report", doctorRows)}
${xmlWorksheet("Payment Methods", methodRows)}
${xmlWorksheet("Expenses", expenseRows)}
${xmlWorksheet("Due & Pending", dueRows)}
</Workbook>`;
}
