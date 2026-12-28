import type { NavigationItem } from "@/config/navigation";

type AdminPathPermission = string | readonly string[];

const ADMIN_PATH_PERMISSIONS: Array<[string, AdminPathPermission]> = [
  ["/admin/healthcare/appointments/payments/online", ["healthcare.appointments.payment.update", "system.finance.gateway.view"]],
  ["/admin/healthcare/appointments/payments", ["healthcare.appointments.payment.update", "system.finance.payment.view", "system.finance.gateway.view"]],
  ["/admin/healthcare/appointments", "healthcare.appointments.appointment.view"],
  ["/admin/healthcare/departments", "healthcare.doctors.department.view"],
  ["/admin/healthcare/schedules", "healthcare.doctors.schedule.manage"],
  ["/admin/healthcare/doctors/create", "healthcare.doctors.doctor.create"],
  ["/admin/healthcare/doctors", "healthcare.doctors.doctor.view"],
  ["/admin/healthcare/patients/records", "healthcare.patients.clinical-record.view"],
  ["/admin/healthcare/patients/history", "healthcare.patients.clinical-record.view"],
  ["/admin/healthcare/patients", "healthcare.patients.patient.view"],
  ["/admin/healthcare/prescriptions", "healthcare.prescriptions.prescription.view"],
  ["/admin/healthcare/programs", "healthcare.wellness.program.view"],
  ["/admin/healthcare/finance", ["system.finance.doctor-wallet.view", "healthcare.doctors.schedule.manage", "healthcare.appointments.appointment.view", "system.finance.payout.manage", "system.finance.commission.manage"]],
  ["/admin/commerce/products/inventory", "commerce.inventory.stock.view"],
  ["/admin/commerce/products/categories", "commerce.catalog.category.manage"],
  ["/admin/commerce/products/brands", "commerce.catalog.category.manage"],
  ["/admin/commerce/products/create", "commerce.catalog.product.create"],
  ["/admin/commerce/orders/returns", "commerce.orders.refund.approve"],
  ["/admin/commerce/orders", "commerce.orders.order.view"],
  ["/admin/commerce/payments/online", ["commerce.orders.order.view", "system.finance.gateway.view"]],
  ["/admin/commerce/payments", ["commerce.orders.order.view", "system.finance.payment.view", "system.finance.gateway.view"]],
  ["/admin/commerce/coupons", "commerce.catalog.coupon.manage"],
  ["/admin/commerce/settings", "commerce.shipping.shipping.manage"],
  ["/admin/commerce/reviews", "commerce.catalog.product.edit"],
  ["/admin/commerce/reports", "commerce.reports.commerce-report.view"],
  ["/admin/commerce/products", "commerce.catalog.product.view"],
  ["/admin/learning/reviews", "learning.courses.course.edit"],
  ["/admin/learning/reports", "learning.courses.course.view"],
  ["/admin/learning/courses/categories", "learning.courses.course.edit"],
  ["/admin/learning/courses/instructors", "learning.courses.course.edit"],
  ["/admin/learning/courses/lessons", "learning.courses.lesson.manage"],
  ["/admin/learning/courses/content", "learning.courses.lesson.manage"],
  ["/admin/learning/courses", "learning.courses.course.view"],
  ["/admin/learning/enrollments", "learning.enrollments.enrollment.view"],
  ["/admin/learning/assignments", "learning.assessments.assignment.manage"],
  ["/admin/learning/assessments", "learning.assessments.quiz.manage"],
  ["/admin/learning/certificates", "learning.certificates.certificate.issue"],
  ["/admin/learning/payments/online", ["learning.enrollments.enrollment.view", "system.finance.gateway.view"]],
  ["/admin/learning/payments", ["learning.enrollments.enrollment.view", "system.finance.payment.view", "system.finance.gateway.view"]],
  ["/admin/learning", "learning.courses.course.view"],
  ["/admin/blog/categories", "blog.taxonomy.category.manage"],
  ["/admin/blog/tags", "blog.taxonomy.tag.manage"],
  ["/admin/blog/create", "blog.content.article.create"],
  ["/admin/blog", "blog.content.article.view"],
  ["/admin/website/customize", "website.cms.content.edit"],
  ["/admin/website", "website.cms.content.view"],
  ["/admin/finance/gateways", "system.finance.gateway.view"],
  ["/admin/finance/billing", ["system.finance.billing.collect", "system.finance.fee.manage", "system.finance.payment.view"]],
  ["/admin/finance/payouts", ["system.finance.commission.manage", "system.finance.payout.manage", "system.finance.payment.view"]],
  ["/admin/finance/refunds", ["system.finance.refund.manage", "system.finance.payment.refund", "system.finance.payment.view"]],
  ["/admin/finance/expenses", ["system.finance.expense.manage", "system.finance.cash-register.manage", "system.finance.payment.view"]],
  ["/admin/finance/audit", ["system.audit.audit-log.view", "system.finance.payment.view"]],
  ["/admin/finance/payments", "system.finance.payment.view"],
  ["/admin/finance/transactions", "system.finance.payment.view"],
  ["/admin/finance", ["system.reports.financial-report.view", "system.finance.payment.view"]],
  ["/admin/reports", "system.reports.financial-report.view"],
  ["/admin/analytics", "system.analytics.platform.view"],
  ["/admin/audit", "system.audit.audit-log.view"],
  ["/admin/operations/backups", "system.operations.backup.view"],
  ["/admin/launch-readiness", "system.operations.launch-readiness.view"],
  ["/admin/messages/live-chat", ["system.messaging.campaign.view", "system.messaging.campaign.send", "system.notifications.notification.manage", "healthcare.appointments.appointment.view"]],
  ["/admin/messages", "system.messaging.campaign.view"],
  ["/admin/notifications", "system.notifications.notification.manage"],
  ["/admin/payment-gateways", ["system.finance.gateway.view", "system.finance.gateway.manage", "system.settings.setting.manage", "healthcare.doctors.schedule.manage"]],
  ["/admin/settings", "system.settings.setting.manage"],
];

export function permissionsForAdminPath(pathname: string): string[] {
  const match = ADMIN_PATH_PERMISSIONS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!match) return [];
  const requirement = match[1];
  return typeof requirement === "string" ? [requirement] : [...requirement];
}

export function permissionForAdminPath(pathname: string): string | null {
  return permissionsForAdminPath(pathname)[0] ?? null;
}

export function filterNavigation(
  items: readonly NavigationItem[],
  can: (permissionKey: string) => boolean,
): NavigationItem[] {
  const filtered: NavigationItem[] = [];
  for (const item of items) {
    const children = item.children ? filterNavigation(item.children, can) : undefined;
    const ownPermissions = item.href ? permissionsForAdminPath(item.href) : [];
    const allowed = ownPermissions.length === 0 || ownPermissions.some((permission) => can(permission));
    if (allowed && (!item.children || (children?.length ?? 0) > 0 || Boolean(item.href))) {
      filtered.push({ ...item, ...(children ? { children } : {}) });
    } else if ((children?.length ?? 0) > 0) {
      const { href: _omittedHref, ...rest } = item;
      void _omittedHref;
      filtered.push({ ...rest, children });
    }
  }
  return filtered;
}
