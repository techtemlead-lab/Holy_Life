import type { PaymentDomain } from "@/generated/prisma/client";
import { hasPermission, type AuthenticatedUser } from "@/lib/auth/session";

export type FinanceDomainAction =
  | "view"
  | "record"
  | "verify"
  | "refund"
  | "gatewayView"
  | "gatewayManage";

type DomainAccess = {
  view: string;
  manage: string;
  refund: string;
};

const DOMAIN_ACCESS: Record<PaymentDomain, DomainAccess> = {
  HEALTHCARE: {
    view: "healthcare.appointments.payment.update",
    manage: "healthcare.appointments.payment.update",
    refund: "healthcare.appointments.payment.update",
  },
  COMMERCE: {
    view: "commerce.orders.order.view",
    manage: "commerce.orders.order.update-status",
    refund: "commerce.orders.refund.approve",
  },
  LEARNING: {
    view: "learning.enrollments.enrollment.view",
    manage: "learning.enrollments.enrollment.manage",
    refund: "learning.enrollments.enrollment.manage",
  },
};

const GLOBAL_ACCESS: Record<FinanceDomainAction, string> = {
  view: "system.finance.payment.view",
  record: "system.finance.payment.record",
  verify: "system.finance.payment.verify",
  refund: "system.finance.payment.refund",
  gatewayView: "system.finance.gateway.view",
  gatewayManage: "system.finance.gateway.manage",
};

function domainPermission(domain: PaymentDomain, action: FinanceDomainAction): string {
  const access = DOMAIN_ACCESS[domain];
  if (action === "view" || action === "gatewayView") return access.view;
  if (action === "refund") return access.refund;
  return access.manage;
}

export function canFinanceDomainAction(
  user: AuthenticatedUser,
  domain: PaymentDomain,
  action: FinanceDomainAction,
): boolean {
  return (
    hasPermission(user, GLOBAL_ACCESS[action]) ||
    hasPermission(user, domainPermission(domain, action))
  );
}

export function paymentWorkspaceBase(domain: PaymentDomain): string {
  if (domain === "HEALTHCARE") return "/admin/healthcare/appointments/payments";
  if (domain === "COMMERCE") return "/admin/commerce/payments";
  return "/admin/learning/payments";
}

export function paymentWorkspacePath(
  domain: PaymentDomain,
  view: "online" | "manual" | "transactions" = "manual",
): string {
  return `${paymentWorkspaceBase(domain)}/${view}`;
}

export function paymentDomainLabel(domain: PaymentDomain): string {
  if (domain === "HEALTHCARE") return "Appointment";
  if (domain === "COMMERCE") return "E-commerce";
  return "Course";
}

export function resolveSafeFinanceReturnTo(
  rawReturnTo: string | null | undefined,
  fallback: string,
): string {
  const candidate = String(rawReturnTo ?? "").trim();
  if (!candidate || candidate.startsWith("//")) return fallback;
  if (
    candidate === "/admin/commerce/orders" ||
    candidate.startsWith("/admin/commerce/orders?") ||
    candidate.startsWith("/admin/commerce/orders/") ||
    candidate === "/admin/healthcare/appointments" ||
    candidate.startsWith("/admin/healthcare/appointments?") ||
    candidate.startsWith("/admin/healthcare/appointments/") ||
    candidate.startsWith("/admin/commerce/payments/") ||
    candidate.startsWith("/admin/healthcare/appointments/payments/")
  ) {
    return candidate;
  }
  return fallback;
}
