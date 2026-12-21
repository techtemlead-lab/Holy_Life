import type { AuditAction, DepartmentCode } from "@/generated/prisma/client";

export type UserAuditCategory = "PAGE_VIEW" | "ACTION" | "AUTH";

export type UserAuditDetailItem = {
  key: string;
  value: string;
};

export type UserAuditEntry = {
  id: string;
  source: "AUDIT" | "RECORD";
  action: AuditAction | "RECORD";
  category: UserAuditCategory;
  department: DepartmentCode;
  title: string;
  description: string;
  pagePath: string | null;
  href: string | null;
  targetType: string;
  targetId: string | null;
  ipAddress: string | null;
  device: string | null;
  details: UserAuditDetailItem[];
  status: string | null;
  occurredAt: string;
};

const ROUTE_LABELS: Record<string, string> = {
  "/": "Home page",
  "/about": "About Holy Life",
  "/appointment": "Book Appointment",
  "/blogs": "Health Blogs",
  "/cart": "Shopping Cart",
  "/checkout": "Checkout",
  "/contact": "Contact Page",
  "/courses": "Health Courses",
  "/doctors": "Doctors Directory",
  "/our-expertise": "Our Expertise",
  "/programs": "Wellness Programs",
  "/shop": "Wellness Shop",
  "/dashboard": "Member Overview",
  "/dashboard/activity": "Activity & Audit Log",
  "/dashboard/notifications": "Notification Center",
  "/dashboard/saved": "Saved Items",
  "/dashboard/payments": "Payments & Invoices",
  "/dashboard/profile": "My Profile",
  "/dashboard/profile/addresses": "Address Book",
  "/dashboard/profile/security": "Security & Sessions",
  "/dashboard/support": "Support Tickets",
  "/dashboard/healthcare/appointments": "My Appointments",
  "/dashboard/healthcare/prescriptions": "My Prescriptions",
  "/dashboard/healthcare/records": "Health Records & Vitals",
  "/dashboard/healthcare/programs": "My Wellness Programs",
  "/dashboard/learning/courses": "My Courses",
  "/dashboard/learning/courses/active": "Active Courses",
  "/dashboard/learning/courses/completed": "Completed Courses",
  "/dashboard/learning/assignments": "Course Assignments",
  "/dashboard/learning/resources": "Course Resources",
  "/dashboard/learning/certificates": "Certificates",
  "/dashboard/shopping/orders": "My Orders",
  "/dashboard/shopping/orders/active": "Active Orders",
  "/dashboard/shopping/orders/history": "Order History",
  "/dashboard/shopping/refunds": "Refund Requests",
  "/admin": "Admin / Doctor Dashboard",
  "/admin/healthcare/appointments": "Appointment Management",
  "/admin/healthcare/patients": "Patient Management",
  "/admin/healthcare/prescriptions": "Prescription Workspace",
  "/super-admin": "Super Admin Overview",
};

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|hash|cookie|session|credential|authorization|otp|pin/i;

const KEY_LABELS: Record<string, string> = {
  path: "Visited page",
  title: "Page title",
  referrer: "Previous page",
  surface: "Workspace",
  code: "Reference code",
  from: "Previous status",
  to: "New status",
  reason: "Reason",
  consultationMode: "Consultation mode",
  serialNumber: "Chamber serial",
  startTime: "Start time",
  appointmentDate: "Appointment date",
  doctorId: "Doctor ID",
  grandTotal: "Order total",
  paymentMethod: "Payment method",
  serviceType: "Service type",
  provider: "Provider",
  channel: "Channel",
  source: "Origin",
};

export function sanitizeTrackedPath(rawPath: string): string | null {
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/")) return null;
  try {
    const parsed = new URL(trimmed, "http://localhost");
    const params = new URLSearchParams();
    for (const [k, v] of parsed.searchParams.entries()) {
      if (!SENSITIVE_KEY_PATTERN.test(k) && v.length <= 80) {
        params.set(k, v);
      }
    }
    const qs = params.toString();
    const combined = qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
    return combined.slice(0, 240);
  } catch {
    return trimmed.slice(0, 240);
  }
}

export function inferDepartmentFromPath(pathname: string): DepartmentCode {
  const lower = pathname.toLowerCase();
  if (
    lower.startsWith("/dashboard/healthcare") ||
    lower.startsWith("/admin/healthcare") ||
    lower.startsWith("/appointment") ||
    lower.startsWith("/doctors") ||
    lower.startsWith("/our-expertise")
  ) {
    return "HEALTHCARE";
  }
  if (
    lower.startsWith("/dashboard/shopping") ||
    lower.startsWith("/admin/commerce") ||
    lower.startsWith("/shop") ||
    lower.startsWith("/cart") ||
    lower.startsWith("/checkout") ||
    lower.startsWith("/order-success")
  ) {
    return "COMMERCE";
  }
  if (
    lower.startsWith("/dashboard/learning") ||
    lower.startsWith("/admin/learning") ||
    lower.startsWith("/courses")
  ) {
    return "LEARNING";
  }
  if (
    lower === "/" ||
    lower.startsWith("/about") ||
    lower.startsWith("/programs") ||
    lower.startsWith("/blogs") ||
    lower.startsWith("/contact") ||
    lower.startsWith("/admin/website") ||
    lower.startsWith("/admin/blogs")
  ) {
    return "WEBSITE";
  }
  return "SYSTEM";
}

export function humanizeRoutePath(rawPath: string): string {
  const pathname = rawPath.split("?")[0] || "/";
  if (ROUTE_LABELS[pathname]) return ROUTE_LABELS[pathname];

  if (pathname.startsWith("/dashboard/healthcare/appointments/")) return "Appointment Details";
  if (pathname.startsWith("/dashboard/healthcare/prescriptions/") && pathname.endsWith("/print")) {
    return "Prescription Print View";
  }
  if (pathname.startsWith("/dashboard/healthcare/prescriptions/")) return "Prescription View";
  if (pathname.startsWith("/dashboard/healthcare/programs/")) return "Program Progress Details";
  if (pathname.startsWith("/dashboard/payments/") && pathname.endsWith("/invoice")) {
    return "Payment Invoice View";
  }
  if (pathname.startsWith("/dashboard/payments/") && pathname.includes("/receipts/")) {
    return "Transaction Receipt View";
  }
  if (pathname.startsWith("/dashboard/support/")) return "Support Ticket Thread";
  if (pathname.startsWith("/doctors/")) return "Doctor Profile Page";
  if (pathname.startsWith("/shop/")) return "Product Details Page";
  if (pathname.startsWith("/courses/")) return "Course Details Page";
  if (pathname.startsWith("/blogs/")) return "Blog Article Page";

  const segments = pathname.split("/").filter(Boolean);
  if (!segments.length) return "Home page";
  const last = segments[segments.length - 1] ?? "";
  if (/^c[a-z0-9]{18,}$/i.test(last) && segments.length >= 2) {
    const parent = segments[segments.length - 2] ?? "record";
    return `${parent.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} Details`;
  }
  return last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function parseDeviceSummary(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("opr/") || ua.includes("opera")
      ? "Opera"
      : ua.includes("firefox/")
        ? "Firefox"
        : ua.includes("headlesschrome")
          ? "Headless Chrome"
          : ua.includes("chrome/") || ua.includes("crios/")
            ? "Chrome"
            : ua.includes("safari/")
              ? "Safari"
              : ua.includes("curl/")
                ? "HTTP Client"
                : "Browser";

  const os = ua.includes("windows")
    ? "Windows"
    : ua.includes("iphone") || ua.includes("ipad")
      ? "iOS"
      : ua.includes("android")
        ? "Android"
        : ua.includes("mac os") || ua.includes("macintosh")
          ? "macOS"
          : ua.includes("linux")
            ? "Linux"
            : "";

  return os ? `${browser} · ${os}` : browser;
}

export function sanitizeAuditMetadata(metadata: unknown): UserAuditDetailItem[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return [];
  }

  const items: UserAuditDetailItem[] = [];
  for (const [rawKey, rawValue] of Object.entries(metadata as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(rawKey)) continue;
    if (rawValue === null || rawValue === undefined || rawValue === "") continue;

    let formatted = "";
    if (typeof rawValue === "string") {
      formatted = rawValue.trim();
    } else if (typeof rawValue === "number" || typeof rawValue === "boolean") {
      formatted = String(rawValue);
    } else if (Array.isArray(rawValue)) {
      formatted = rawValue
        .slice(0, 6)
        .map((v) => (typeof v === "string" || typeof v === "number" ? String(v) : ""))
        .filter(Boolean)
        .join(", ");
    } else {
      continue;
    }

    if (!formatted) continue;
    const label =
      KEY_LABELS[rawKey] ??
      rawKey
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    items.push({
      key: label,
      value: formatted.slice(0, 160),
    });
  }

  return items;
}

export type AuditBadgeTone =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "success"
  | "warning"
  | "info";

export function auditBadgeVariant(action: string): AuditBadgeTone {
  switch (action) {
    case "PAGE_VIEW":
      return "info";
    case "CREATE":
    case "REGISTER":
    case "VERIFY":
      return "success";
    case "LOGIN":
    case "LOGOUT":
    case "SESSION_REVOKE":
    case "PASSWORD_CHANGE":
      return "secondary";
    case "UPDATE":
    case "STATUS_CHANGE":
    case "VIEW_SENSITIVE_DATA":
    case "EXPORT":
      return "warning";
    case "DELETE":
    case "LOGIN_FAILED":
    case "ACCOUNT_LOCKED":
      return "destructive";
    default:
      return "outline";
  }
}

const dhakaCompactFormatter = new Intl.DateTimeFormat("en-BD", {
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

export function formatAuditTimeDhaka(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? "" : dhakaCompactFormatter.format(d);
}

