export const DATA_SCOPES = ["OWN", "ASSIGNED", "DEPARTMENT", "BRANCH", "ALL"] as const;
export type DataScopeValue = (typeof DATA_SCOPES)[number];

export type PermissionDefinition = {
  key: string;
  department: "HEALTHCARE" | "COMMERCE" | "LEARNING" | "BLOG" | "WEBSITE" | "SYSTEM";
  module: string;
  resource: string;
  action: string;
  description: string;
};

function permission(
  department: PermissionDefinition["department"],
  module: string,
  resource: string,
  action: string,
  description: string,
): PermissionDefinition {
  const prefix = department.toLowerCase();
  return {
    key: `${prefix}.${module}.${resource}.${action}`,
    department,
    module,
    resource,
    action,
    description,
  };
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  permission("HEALTHCARE", "appointments", "appointment", "view", "View appointments allowed by data scope."),
  permission("HEALTHCARE", "appointments", "appointment", "create", "Create an appointment."),
  permission("HEALTHCARE", "appointments", "appointment", "edit", "Edit appointment details."),
  permission("HEALTHCARE", "appointments", "appointment", "confirm", "Confirm an appointment request."),
  permission("HEALTHCARE", "appointments", "appointment", "complete", "Mark an appointment complete."),
  permission("HEALTHCARE", "appointments", "appointment", "cancel", "Cancel an appointment."),
  permission("HEALTHCARE", "appointments", "appointment", "reschedule", "Reschedule an appointment."),
  permission("HEALTHCARE", "appointments", "appointment", "assign", "Assign an appointment to a doctor."),
  permission("HEALTHCARE", "appointments", "appointment", "export", "Export appointment records."),
  permission("HEALTHCARE", "appointments", "payment", "update", "Update appointment payment status."),
  permission("HEALTHCARE", "doctors", "department", "view", "View medical departments."),
  permission("HEALTHCARE", "doctors", "department", "create", "Create a medical department."),
  permission("HEALTHCARE", "doctors", "department", "edit", "Edit a medical department."),
  permission("HEALTHCARE", "doctors", "department", "archive", "Archive a medical department."),
  permission("HEALTHCARE", "doctors", "doctor", "view", "View doctor profiles and availability."),
  permission("HEALTHCARE", "doctors", "doctor", "create", "Create a doctor profile."),
  permission("HEALTHCARE", "doctors", "doctor", "edit", "Edit a doctor profile."),
  permission("HEALTHCARE", "doctors", "doctor", "archive", "Archive a doctor profile."),
  permission("HEALTHCARE", "doctors", "schedule", "manage", "Manage weekly doctor schedules and availability overrides."),
  permission("HEALTHCARE", "patients", "patient", "view", "View patient identity and basic details."),
  permission("HEALTHCARE", "patients", "patient", "create", "Create a patient record."),
  permission("HEALTHCARE", "patients", "patient", "edit", "Edit a patient record."),
  permission("HEALTHCARE", "patients", "patient", "archive", "Archive a patient record."),
  permission("HEALTHCARE", "patients", "clinical-record", "view", "View sensitive clinical history."),
  permission("HEALTHCARE", "patients", "clinical-record", "edit", "Update clinical history."),
  permission("HEALTHCARE", "prescriptions", "prescription", "view", "View prescription content."),
  permission("HEALTHCARE", "prescriptions", "prescription", "create", "Create a prescription."),
  permission("HEALTHCARE", "prescriptions", "prescription", "edit", "Edit an unsigned prescription."),
  permission("HEALTHCARE", "prescriptions", "prescription", "sign", "Digitally sign a prescription."),
  permission("HEALTHCARE", "prescriptions", "prescription", "print", "Print a prescription."),
  permission("HEALTHCARE", "prescriptions", "prescription", "download", "Download a prescription."),
  permission("HEALTHCARE", "wellness", "program", "view", "View wellness programs."),
  permission("HEALTHCARE", "wellness", "program", "manage", "Manage wellness programs."),

  permission("COMMERCE", "catalog", "product", "view", "View product records."),
  permission("COMMERCE", "catalog", "product", "create", "Create a product."),
  permission("COMMERCE", "catalog", "product", "edit", "Edit a product."),
  permission("COMMERCE", "catalog", "product", "archive", "Archive a product."),
  permission("COMMERCE", "catalog", "category", "manage", "Manage product categories."),
  permission("COMMERCE", "catalog", "coupon", "manage", "Manage coupons."),
  permission("COMMERCE", "inventory", "stock", "view", "View stock levels."),
  permission("COMMERCE", "inventory", "stock", "update", "Update stock levels."),
  permission("COMMERCE", "orders", "order", "view", "View orders."),
  permission("COMMERCE", "orders", "order", "update-status", "Update order status."),
  permission("COMMERCE", "orders", "order", "cancel", "Cancel an order."),
  permission("COMMERCE", "orders", "refund", "approve", "Approve a refund."),
  permission("COMMERCE", "shipping", "shipping", "manage", "Manage shipping methods and deliveries."),
  permission("COMMERCE", "reports", "commerce-report", "view", "View commerce reports."),
  permission("COMMERCE", "reports", "commerce-report", "export", "Export commerce reports."),

  permission("LEARNING", "courses", "course", "view", "View course records."),
  permission("LEARNING", "courses", "course", "create", "Create a course."),
  permission("LEARNING", "courses", "course", "edit", "Edit a course."),
  permission("LEARNING", "courses", "course", "archive", "Archive a course."),
  permission("LEARNING", "courses", "course", "publish", "Publish or unpublish a course."),
  permission("LEARNING", "courses", "module", "manage", "Manage course modules."),
  permission("LEARNING", "courses", "lesson", "manage", "Manage lessons and resources."),
  permission("LEARNING", "enrollments", "enrollment", "view", "View enrollments."),
  permission("LEARNING", "enrollments", "enrollment", "manage", "Enroll or remove students."),
  permission("LEARNING", "assessments", "quiz", "manage", "Manage quizzes."),
  permission("LEARNING", "assessments", "assignment", "manage", "Manage assignments."),
  permission("LEARNING", "certificates", "certificate", "issue", "Issue course certificates."),
  permission("LEARNING", "reports", "learning-report", "view", "View learning reports."),
  permission("LEARNING", "reports", "learning-report", "export", "Export learning reports."),

  permission("BLOG", "content", "article", "view", "Open the Blog workspace; record access remains author-scoped unless broader editorial authority is granted."),
  permission("BLOG", "content", "article", "create", "Create a Blog article draft."),
  permission("BLOG", "content", "article", "edit-own", "Edit an article authored by the current user while it remains a draft."),
  permission("BLOG", "content", "article", "edit-any", "Edit any non-archived Blog article."),
  permission("BLOG", "content", "article", "submit", "Submit an authored draft for editorial review."),
  permission("BLOG", "content", "article", "review", "Review submitted Blog articles and return them to draft when changes are required."),
  permission("BLOG", "content", "article", "publish", "Publish reviewed Blog articles immediately."),
  permission("BLOG", "content", "article", "schedule", "Schedule Blog articles for future publication."),
  permission("BLOG", "content", "article", "archive", "Archive Blog articles without deleting their records."),
  permission("BLOG", "taxonomy", "category", "manage", "Create and maintain Blog categories."),
  permission("BLOG", "taxonomy", "tag", "manage", "Create and maintain Blog tags."),

  permission("WEBSITE", "cms", "content", "view", "View website content."),
  permission("WEBSITE", "cms", "content", "create", "Create website content."),
  permission("WEBSITE", "cms", "content", "edit", "Edit website content."),
  permission("WEBSITE", "cms", "content", "publish", "Publish website content."),
  permission("WEBSITE", "cms", "content", "archive", "Archive website content."),
  permission("WEBSITE", "navigation", "menu", "manage", "Manage public navigation."),

  permission("SYSTEM", "administration", "admin", "view", "View admin accounts."),
  permission("SYSTEM", "administration", "admin", "create", "Create admin accounts."),
  permission("SYSTEM", "administration", "admin", "invite", "Invite admin accounts."),
  permission("SYSTEM", "administration", "admin", "edit", "Edit admin accounts."),
  permission("SYSTEM", "administration", "admin", "suspend", "Suspend or activate admin accounts."),
  permission("SYSTEM", "administration", "admin", "archive", "Archive admin accounts."),
  permission("SYSTEM", "administration", "session", "revoke", "Revoke admin sessions."),
  permission("SYSTEM", "authorization", "role", "view", "View roles and permissions."),
  permission("SYSTEM", "authorization", "role", "create", "Create roles."),
  permission("SYSTEM", "authorization", "role", "edit", "Edit roles."),
  permission("SYSTEM", "authorization", "role", "clone", "Clone roles."),
  permission("SYSTEM", "authorization", "role", "archive", "Archive custom roles."),
  permission("SYSTEM", "authorization", "permission", "manage", "Manage permission assignments."),
  permission("SYSTEM", "navigation", "navigation", "manage", "Manage permission-aware navigation."),
  permission("SYSTEM", "audit", "audit-log", "view", "View audit and activity logs."),
  permission("SYSTEM", "audit", "audit-log", "export", "Export filtered audit events."),
  permission("SYSTEM", "analytics", "platform", "view", "View cross-module platform analytics."),
  permission("SYSTEM", "analytics", "platform", "export", "Export cross-module analytics summaries."),
  permission("SYSTEM", "operations", "backup", "view", "View backup, restore-test, and repository-integrity evidence."),
  permission("SYSTEM", "operations", "launch-readiness", "view", "View production launch-readiness blockers and acceptance evidence."),
  permission("SYSTEM", "finance", "payment", "view", "View unified manual payment accounts and transactions."),
  permission("SYSTEM", "finance", "payment", "record", "Record verified manual payments."),
  permission("SYSTEM", "finance", "payment", "verify", "Verify or reject user-submitted manual payment references."),
  permission("SYSTEM", "finance", "payment", "refund", "Record manual refunds against verified balances."),
  permission("SYSTEM", "finance", "gateway", "view", "View online payment gateway attempts and reconciliation evidence."),
  permission("SYSTEM", "finance", "gateway", "manage", "Revalidate online payment gateway attempts against the provider."),
  permission("SYSTEM", "reports", "financial-report", "view", "View unified financial and revenue reports."),
  permission("SYSTEM", "reports", "financial-report", "export", "Export unified finance reports."),
  permission("SYSTEM", "notifications", "notification", "manage", "Send local in-app dashboard notifications."),
  permission("SYSTEM", "messaging", "template", "view", "View external messaging templates."),
  permission("SYSTEM", "messaging", "template", "manage", "Create and manage external messaging templates."),
  permission("SYSTEM", "messaging", "campaign", "view", "View external messaging campaigns."),
  permission("SYSTEM", "messaging", "campaign", "send", "Queue external service or consented marketing campaigns."),
  permission("SYSTEM", "messaging", "campaign", "cancel", "Cancel queued external messaging campaigns."),
  permission("SYSTEM", "messaging", "delivery", "view", "View external messaging delivery history."),
  permission("SYSTEM", "messaging", "delivery", "retry", "Retry terminal external messaging failures."),
  permission("SYSTEM", "settings", "setting", "manage", "Manage platform settings."),
];

export const PERMISSION_KEYS = new Set(PERMISSION_CATALOG.map((item) => item.key));

export const ROLE_PRESETS = [
  {
    code: "MASTER_ADMIN",
    name: "Master Admin",
    description: "All operational permissions. The primary owner account remains protected.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: true,
    patterns: ["*"],
  },
  {
    code: "DOCTOR_MANAGER",
    name: "Doctor Manager",
    description: "Healthcare department administration and reporting.",
    defaultDataScope: "DEPARTMENT" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["healthcare.*", "blog.content.article.view", "blog.content.article.review"],
  },
  {
    code: "RECEPTIONIST",
    name: "Receptionist",
    description: "Appointment operations and basic patient identity only.",
    defaultDataScope: "DEPARTMENT" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: [
      "healthcare.appointments.*",
      "healthcare.patients.patient.view",
      "healthcare.patients.patient.create",
      "healthcare.patients.patient.edit",
    ],
  },
  {
    code: "DOCTOR",
    name: "Doctor",
    description: "Assigned patients, own schedule availability, appointments, and prescription signing.",
    defaultDataScope: "ASSIGNED" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: [
      "healthcare.appointments.appointment.view",
      "healthcare.appointments.appointment.edit",
      "healthcare.appointments.appointment.confirm",
      "healthcare.appointments.appointment.complete",
      "healthcare.appointments.appointment.cancel",
      "healthcare.appointments.appointment.reschedule",
      "healthcare.doctors.schedule.manage",
      "healthcare.patients.patient.view",
      "healthcare.patients.clinical-record.*",
      "healthcare.prescriptions.*",
      "blog.content.article.view",
      "blog.content.article.create",
      "blog.content.article.edit-own",
      "blog.content.article.submit",
      "learning.courses.*",
      "learning.enrollments.enrollment.view",
      "learning.assessments.quiz.manage",
      "learning.assessments.assignment.manage",
    ],
  },
  {
    code: "NUTRITIONIST_COACH",
    name: "Nutritionist / Coach",
    description: "Assigned wellness clients and programs.",
    defaultDataScope: "ASSIGNED" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["healthcare.wellness.*", "healthcare.patients.patient.view"],
  },
  {
    code: "ECOMMERCE_MANAGER",
    name: "E-commerce Manager",
    description: "All commerce operations and reporting.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["commerce.*"],
  },
  {
    code: "PRODUCT_MANAGER",
    name: "Product Manager",
    description: "Products, categories, coupons, and catalog publishing.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["commerce.catalog.*"],
  },
  {
    code: "INVENTORY_MANAGER",
    name: "Inventory Manager",
    description: "Stock visibility and stock updates.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["commerce.inventory.*", "commerce.catalog.product.view"],
  },
  {
    code: "ORDER_MANAGER",
    name: "Order Manager",
    description: "Order, refund, and shipping operations.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["commerce.orders.*", "commerce.shipping.*"],
  },
  {
    code: "COURSE_MANAGER",
    name: "Course Manager",
    description: "All course, enrollment, assessment, and certificate operations.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["learning.*"],
  },
  {
    code: "CONTENT_MANAGER",
    name: "Content Manager",
    description: "Course modules, lessons, and learning content.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["learning.courses.*"],
  },
  {
    code: "ENROLLMENT_MANAGER",
    name: "Enrollment Manager",
    description: "Student enrollment, progress, and completion records.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["learning.enrollments.*", "learning.certificates.*"],
  },
  {
    code: "FINANCE_MANAGER",
    name: "Finance Manager",
    description: "Manual and online payments, refunds, gateway reconciliation, notifications, and financial reporting.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["system.finance.*", "system.reports.*", "system.notifications.notification.manage"],
  },
  {
    code: "COMMUNICATION_MANAGER",
    name: "Communication Manager",
    description: "Message templates, service/marketing campaigns, delivery review, and retries.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["system.messaging.*", "system.notifications.notification.manage"],
  },
  {
    code: "WEBSITE_CONTENT_MANAGER",
    name: "Website Content Manager",
    description: "Website content and navigation publishing.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["website.*", "blog.*"],
  },
  {
    code: "BLOG_MANAGER",
    name: "Blog Manager",
    description: "Full Blog editorial, publishing, taxonomy, and lifecycle control.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["blog.*"],
  },
  {
    code: "REPORT_VIEWER",
    name: "Report Viewer",
    description: "Read and export approved reports without operational write access.",
    defaultDataScope: "ALL" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: ["*.reports.*.view", "*.reports.*.export", "system.analytics.platform.view", "system.analytics.platform.export", "system.audit.audit-log.view", "system.operations.backup.view"],
  },
  {
    code: "SUPPORT_STAFF",
    name: "Support Staff",
    description: "Read-only operational support access.",
    defaultDataScope: "DEPARTMENT" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: [
      "healthcare.appointments.appointment.view",
      "commerce.orders.order.view",
      "learning.enrollments.enrollment.view",
      "system.messaging.campaign.view",
      "system.messaging.campaign.send",
    ],
  },
  {
    code: "CUSTOM_ADMIN",
    name: "Custom Admin",
    description: "Empty role preset ready for owner-defined permissions.",
    defaultDataScope: "DEPARTMENT" as DataScopeValue,
    isSystem: true,
    isAdminRole: true,
    isMasterAdmin: false,
    patterns: [],
  },
  {
    code: "MEMBER",
    name: "Member",
    description: "Public user dashboard access.",
    defaultDataScope: "OWN" as DataScopeValue,
    isSystem: true,
    isAdminRole: false,
    isMasterAdmin: false,
    patterns: [],
  },
] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function permissionMatchesPattern(key: string, pattern: string): boolean {
  if (pattern === "*") return true;
  const expression = `^${pattern.split("*").map(escapeRegex).join(".*")}$`;
  return new RegExp(expression).test(key);
}

export function permissionKeysForPatterns(patterns: readonly string[]): string[] {
  return PERMISSION_CATALOG
    .filter((item) => patterns.some((pattern) => permissionMatchesPattern(item.key, pattern)))
    .map((item) => item.key);
}

export function groupPermissionCatalog() {
  const departments = new Map<string, Map<string, Map<string, PermissionDefinition[]>>>();
  for (const item of PERMISSION_CATALOG) {
    const modules = departments.get(item.department) ?? new Map();
    departments.set(item.department, modules);
    const resources = modules.get(item.module) ?? new Map();
    modules.set(item.module, resources);
    const actions = resources.get(item.resource) ?? [];
    resources.set(item.resource, actions);
    actions.push(item);
  }
  return departments;
}
