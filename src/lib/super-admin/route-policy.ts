export const SUPER_ADMIN_ALLOWED_EXACT = new Set<string>(["/super-admin"]);

export const SUPER_ADMIN_ALLOWED_PREFIXES: readonly string[] = [
  // Roles & permissions (RBAC + staff role access)
  "/super-admin/administration/roles",
  // Supporting configuration: Email (SMTP) & Payment Gateways
  "/super-admin/settings",
  "/super-admin/payment-gateways",
  // Doctors, departments, schedules, online appointments & patients
  "/admin/healthcare/doctors",
  "/admin/healthcare/departments",
  "/admin/healthcare/schedules",
  "/admin/healthcare/appointments",
  "/admin/healthcare/patients",
  // Guided programs & live group video classes
  "/admin/healthcare/programs",
  // Public website texts, images & theme
  "/admin/website/customize",
  "/admin/website/settings",
  // Courses & enrollments
  "/admin/learning/courses",
  "/admin/learning/enrollments",
  // E-commerce products, orders, inventory, coupons, reviews & shipping
  "/admin/commerce",
];

const SUPER_ADMIN_BLOCKED_PREFIXES: readonly string[] = [
  "/admin/website/blog",
];

function normalizePath(rawPath: string): string {
  const clean = rawPath.split("?")[0]?.split("#")[0] ?? "";
  if (!clean || clean === "/") return "/";
  return clean.replace(/\/+$/, "");
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isAllowedSuperAdminPath(rawPath: string): boolean {
  const pathname = normalizePath(rawPath);
  if (SUPER_ADMIN_ALLOWED_EXACT.has(pathname)) return true;
  if (SUPER_ADMIN_BLOCKED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return false;
  }
  return SUPER_ADMIN_ALLOWED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}
