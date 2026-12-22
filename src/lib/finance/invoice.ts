import { db } from "@/lib/db";
import { calculatePaymentBalance, paymentStatusLabel } from "@/lib/finance/status";

export type InvoiceLine = {
  description: string;
  detail?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  quantity: number;
  unitAmount: number;
  lineTotal: number;
};

export type InvoiceMeta = {
  label: string;
  value: string;
};

export type InvoiceTransaction = {
  id: string;
  receiptNumber: string;
  code: string;
  type: string;
  status: string;
  amount: number;
  method: string;
  externalReference: string | null;
  createdAt: Date;
  verifiedAt: Date | null;
};

export type FinanceInvoice = {
  accountId: string | null;
  domain: "HEALTHCARE" | "COMMERCE" | "LEARNING";
  referenceType: "Appointment" | "CommerceOrder" | "CourseEnrollment" | "WellnessEnrollment";
  referenceId: string;
  referenceCode: string;
  invoiceNumber: string;
  issuedAt: Date;
  description: string;
  currency: string;
  status: string;
  customer: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  meta: InvoiceMeta[];
  lines: InvoiceLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  grossPaid: number;
  refunded: number;
  netPaid: number;
  outstanding: number;
  transactions: InvoiceTransaction[];
};

export type FinanceReceipt = {
  invoice: FinanceInvoice;
  transaction: InvoiceTransaction;
  official: boolean;
};

type AccountRecord = Awaited<ReturnType<typeof loadAccount>>;

function money(value: unknown): number {
  const parsed = Number(typeof value === "object" && value && "toString" in value ? value.toString() : value);
  return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) / 100 : 0;
}

function cleanToken(value: string): string {
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "REFERENCE";
}

function kindCode(referenceType: FinanceInvoice["referenceType"]): string {
  if (referenceType === "Appointment") return "APT";
  if (referenceType === "CommerceOrder") return "ORD";
  if (referenceType === "CourseEnrollment") return "CRS";
  return "WEL";
}

export function invoiceNumber(referenceType: FinanceInvoice["referenceType"], referenceCode: string): string {
  return `HL-INV-${kindCode(referenceType)}-${cleanToken(referenceCode)}`;
}

export function receiptNumber(transactionCode: string): string {
  return `HL-RCT-${cleanToken(transactionCode)}`;
}

function addressFromJson(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const street = [record.addressLine1, record.addressLine2]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .map((part) => part.trim())
    .join(", ");
  const seen = new Set<string>();
  const parts: string[] = [];

  for (const key of [
    "addressLine1",
    "addressLine2",
    "area",
    "upazila",
    "city",
    "district",
    "postalCode",
    "country",
  ] as const) {
    const raw = record[key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const normalized = trimmed.toLowerCase();
    if (key === "area" && street && street.toLowerCase().includes(normalized)) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    parts.push(trimmed);
  }

  return parts.length ? parts.join(", ") : null;
}

function accountBalance(account: NonNullable<AccountRecord>) {
  let verifiedPayments = 0;
  let verifiedRefunds = 0;
  let pendingPayments = 0;
  let rejectedPayments = 0;

  for (const transaction of account.transactions) {
    const amount = money(transaction.amount);
    if (transaction.status === "VERIFIED" && transaction.type === "PAYMENT") verifiedPayments += amount;
    if (transaction.status === "VERIFIED" && transaction.type === "REFUND") verifiedRefunds += amount;
    if (transaction.status === "PENDING" && transaction.type === "PAYMENT") pendingPayments += amount;
    if (transaction.status === "REJECTED" && transaction.type === "PAYMENT") rejectedPayments += amount;
  }

  return calculatePaymentBalance({
    amountDue: money(account.amountDue),
    openingPaidAmount: money(account.openingPaidAmount),
    openingRefundedAmount: money(account.openingRefundedAmount),
    verifiedPayments,
    verifiedRefunds,
    pendingPayments,
    rejectedPayments,
  });
}

function transactionRows(account: NonNullable<AccountRecord>): InvoiceTransaction[] {
  return account.transactions.map((transaction) => ({
    id: transaction.id,
    receiptNumber: receiptNumber(transaction.code),
    code: transaction.code,
    type: paymentStatusLabel(transaction.type),
    status: paymentStatusLabel(transaction.status),
    amount: money(transaction.amount),
    method: transaction.method
      ? paymentStatusLabel(transaction.method)
      : transaction.gatewayAttempt?.provider === "BKASH"
        ? "bKash online"
        : transaction.gatewayAttempt?.provider === "SSLCOMMERZ"
          ? "SSLCOMMERZ"
          : "System",
    externalReference:
      transaction.transactionReference ??
      transaction.gatewayAttempt?.bankTransactionId ??
      transaction.gatewayAttempt?.providerPaymentId ??
      null,
    createdAt: transaction.createdAt,
    verifiedAt: transaction.verifiedAt,
  }));
}

async function loadAccount(accountId: string) {
  return db.paymentAccount.findUnique({
    where: { id: accountId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      adjustments: {
        where: { isVoided: false },
        orderBy: { createdAt: "asc" },
      },
      transactions: {
        orderBy: { createdAt: "asc" },
        include: {
          gatewayAttempt: {
            select: {
              provider: true,
              bankTransactionId: true,
              providerPaymentId: true,
            },
          },
        },
      },
    },
  });
}

async function commerceInvoiceFromOrder(orderId: string, account: NonNullable<AccountRecord> | null): Promise<FinanceInvoice | null> {
  const order = await db.commerceOrder.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: {
            select: {
              images: {
                orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
                take: 1,
                select: { url: true, altText: true },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!order) return null;

  const balance = account
    ? accountBalance(account)
    : calculatePaymentBalance({ amountDue: money(order.grandTotal) });
  const transactions = account ? transactionRows(account) : [];

  return {
    accountId: account?.id ?? null,
    domain: "COMMERCE",
    referenceType: "CommerceOrder",
    referenceId: order.id,
    referenceCode: order.code,
    invoiceNumber: invoiceNumber("CommerceOrder", order.code),
    issuedAt: order.createdAt,
    description: "Holy Life shop order",
    currency: order.currency,
    status: paymentStatusLabel(account?.status ?? order.paymentStatus),
    customer: {
      name: order.customerName,
      email: order.customerEmail,
      phone: order.customerPhone,
      address: addressFromJson(order.shippingAddress),
    },
    meta: [
      { label: "Order", value: order.code },
      { label: "Order status", value: paymentStatusLabel(order.status) },
      { label: "Payment method", value: paymentStatusLabel(order.paymentMethod) },
    ],
    lines: order.items.map((item) => ({
      description: item.productName,
      detail: `${item.variantName} · ${item.sku}`,
      imageUrl: item.product?.images[0]?.url ?? null,
      imageAlt: item.product?.images[0]?.altText ?? item.productName,
      quantity: item.quantity,
      unitAmount: money(item.unitPrice),
      lineTotal: money(item.lineTotal),
    })),
    subtotal: money(order.subtotal),
    discount: money(order.discountTotal),
    shipping: money(order.shippingTotal),
    tax: money(order.taxTotal),
    total: money(order.grandTotal),
    grossPaid: balance.grossPaid,
    refunded: balance.refunded,
    netPaid: balance.netPaid,
    outstanding: balance.outstanding,
    transactions,
  };
}

export async function loadCommerceOrderInvoiceForUser(userId: string, orderCode: string): Promise<FinanceInvoice | null> {
  const order = await db.commerceOrder.findFirst({ where: { userId, code: orderCode }, select: { id: true } });
  if (!order) return null;
  const account = await db.paymentAccount.findUnique({
    where: {
      domain_referenceType_referenceId: {
        domain: "COMMERCE",
        referenceType: "CommerceOrder",
        referenceId: order.id,
      },
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      adjustments: {
        where: { isVoided: false },
        orderBy: { createdAt: "asc" },
      },
      transactions: {
        orderBy: { createdAt: "asc" },
        include: { gatewayAttempt: { select: { provider: true, bankTransactionId: true, providerPaymentId: true } } },
      },
    },
  });
  return commerceInvoiceFromOrder(order.id, account);
}

export async function loadCommerceOrderInvoiceForAdmin(orderId: string): Promise<FinanceInvoice | null> {
  const account = await db.paymentAccount.findUnique({
    where: {
      domain_referenceType_referenceId: {
        domain: "COMMERCE",
        referenceType: "CommerceOrder",
        referenceId: orderId,
      },
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      adjustments: {
        where: { isVoided: false },
        orderBy: { createdAt: "asc" },
      },
      transactions: {
        orderBy: { createdAt: "asc" },
        include: { gatewayAttempt: { select: { provider: true, bankTransactionId: true, providerPaymentId: true } } },
      },
    },
  });
  return commerceInvoiceFromOrder(orderId, account);
}

export async function loadFinanceInvoice(accountId: string): Promise<FinanceInvoice | null> {
  const account = await loadAccount(accountId);
  if (!account) return null;

  if (account.referenceType === "CommerceOrder") {
    return commerceInvoiceFromOrder(account.referenceId, account);
  }

  const balance = accountBalance(account);
  const common = {
    accountId: account.id,
    domain: account.domain,
    referenceId: account.referenceId,
    referenceCode: account.referenceCode,
    issuedAt: account.createdAt,
    description: account.description,
    currency: account.currency,
    status: paymentStatusLabel(balance.status),
    grossPaid: balance.grossPaid,
    refunded: balance.refunded,
    netPaid: balance.netPaid,
    outstanding: balance.outstanding,
    transactions: transactionRows(account),
  } as const;

    if (account.referenceType === "Appointment") {
    const appointment = await db.appointment.findUnique({
      where: { id: account.referenceId },
      include: {
        doctor: { select: { name: true } },
        department: { select: { name: true } },
      },
    });
    if (!appointment) return null;
    const extraCharges = account.adjustments.filter((a) => a.kind === "ADDITIONAL_CHARGE");
    const discounts = account.adjustments.filter((a) => a.kind === "DISCOUNT");
    const baseFee = money(appointment.fee);
    const chargeLines: InvoiceLine[] = extraCharges.map((c) => ({
      description: c.label,
      detail: c.chargeCategory ? paymentStatusLabel(c.chargeCategory) : "Additional charge",
      quantity: 1,
      unitAmount: money(c.amount),
      lineTotal: money(c.amount),
    }));
    const subtotal = money(baseFee + chargeLines.reduce((sum, l) => sum + l.lineTotal, 0));
    const discountTotal = money(discounts.reduce((sum, d) => sum + money(d.amount), 0));
    return {
      ...common,
      referenceType: "Appointment",
      invoiceNumber: invoiceNumber("Appointment", appointment.code),
      customer: {
        name: appointment.patientName,
        email: appointment.patientEmail,
        phone: appointment.patientPhone,
        address: null,
      },
      meta: [
        { label: "Appointment", value: appointment.code },
        { label: "Doctor", value: appointment.doctor.name },
        { label: "Department", value: appointment.department.name },
        { label: "Service", value: appointment.serviceType },
        { label: "Appointment date", value: appointment.appointmentDate.toLocaleDateString("en-BD") },
        { label: "Time", value: `${appointment.startTime} – ${appointment.endTime}` },
        ...(discounts.length
          ? [{
              label: "Discount reason",
              value: discounts.map((d) => d.reason || d.label).join("; ").slice(0, 80),
            }]
          : []),
      ],
      lines: [
        {
          description: `${appointment.doctor.name} · ${appointment.serviceType}`,
          detail: appointment.department.name,
          quantity: 1,
          unitAmount: baseFee,
          lineTotal: baseFee,
        },
        ...chargeLines,
      ],
      subtotal,
      discount: discountTotal,
      shipping: 0,
      tax: 0,
      total: money(account.amountDue),
    };
  }

  if (account.referenceType === "CourseEnrollment") {
    const enrollment = await db.courseEnrollment.findUnique({
      where: { id: account.referenceId },
      include: { course: { select: { title: true, level: true } } },
    });
    if (!enrollment) return null;
    return {
      ...common,
      referenceType: "CourseEnrollment",
      invoiceNumber: invoiceNumber("CourseEnrollment", account.referenceCode),
      customer: {
        name: account.user?.name ?? "Holy Life member",
        email: account.user?.email ?? null,
        phone: account.user?.phone ?? null,
        address: null,
      },
      meta: [
        { label: "Enrollment", value: account.referenceCode },
        { label: "Course", value: enrollment.course.title },
        { label: "Level", value: paymentStatusLabel(enrollment.course.level) },
        { label: "Enrollment status", value: paymentStatusLabel(enrollment.status) },
      ],
      lines: [{ description: enrollment.course.title, detail: "Course enrollment", quantity: 1, unitAmount: money(account.amountDue), lineTotal: money(account.amountDue) }],
      subtotal: money(account.amountDue),
      discount: 0,
      shipping: 0,
      tax: 0,
      total: money(account.amountDue),
    };
  }

  if (account.referenceType === "WellnessEnrollment") {
    const enrollment = await db.wellnessEnrollment.findUnique({
      where: { id: account.referenceId },
      include: { program: { select: { name: true, durationDays: true } } },
    });
    if (!enrollment) return null;
    return {
      ...common,
      referenceType: "WellnessEnrollment",
      invoiceNumber: invoiceNumber("WellnessEnrollment", account.referenceCode),
      customer: {
        name: account.user?.name ?? "Holy Life member",
        email: account.user?.email ?? null,
        phone: account.user?.phone ?? null,
        address: null,
      },
      meta: [
        { label: "Enrollment", value: account.referenceCode },
        { label: "Program", value: enrollment.program.name },
        { label: "Duration", value: `${enrollment.program.durationDays} days` },
        { label: "Enrollment status", value: paymentStatusLabel(enrollment.status) },
      ],
      lines: [{ description: enrollment.program.name, detail: "Wellness program enrollment", quantity: 1, unitAmount: money(account.amountDue), lineTotal: money(account.amountDue) }],
      subtotal: money(account.amountDue),
      discount: 0,
      shipping: 0,
      tax: 0,
      total: money(account.amountDue),
    };
  }

  return null;
}

export async function loadFinanceReceipt(accountId: string, transactionId: string): Promise<FinanceReceipt | null> {
  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice) return null;
  const transaction = invoice.transactions.find((entry) => entry.id === transactionId);
  if (!transaction) return null;
  return { invoice, transaction, official: transaction.status === "Verified" };
}

export async function loadAdminFinanceReceipt(transactionId: string): Promise<FinanceReceipt | null> {
  const transaction = await db.paymentTransaction.findUnique({ where: { id: transactionId }, select: { accountId: true } });
  if (!transaction) return null;
  return loadFinanceReceipt(transaction.accountId, transactionId);
}
