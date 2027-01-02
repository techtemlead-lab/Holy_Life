import { PERMISSION_CATALOG, type PermissionDefinition } from "@/lib/rbac/catalog";

export type RbacActionItem = {
  key: string;
  action: string;
  label: string;
  description: string;
};

export type RbacResourceRow = {
  id: string;
  department: PermissionDefinition["department"];
  module: string;
  resource: string;
  label: string;
  actions: RbacActionItem[];
  keys: string[];
};

export type RbacPermissionGroup = {
  id: string;
  badgeLetter: string;
  title: string;
  description: string;
  resources: RbacResourceRow[];
};

type GroupDefinition = {
  id: string;
  badgeLetter: string;
  title: string;
  description: string;
  departments: readonly PermissionDefinition["department"][];
};

const GROUP_DEFINITIONS: readonly GroupDefinition[] = [
  {
    id: "healthcare",
    badgeLetter: "H",
    title: "Healthcare & Clinical",
    description:
      "Doctors, schedules, appointments, patients, prescriptions, and wellness programs",
    departments: ["HEALTHCARE"],
  },
  {
    id: "commerce",
    badgeLetter: "C",
    title: "Commerce & Store",
    description:
      "Products, inventory, orders, refunds, shipping, coupons, and sales reports",
    departments: ["COMMERCE"],
  },
  {
    id: "learning",
    badgeLetter: "L",
    title: "Learning & Courses",
    description:
      "Courses, modules, lessons, student enrollments, assessments, and certificates",
    departments: ["LEARNING"],
  },
  {
    id: "website",
    badgeLetter: "W",
    title: "Website & Content",
    description:
      "Public website CMS pages, navigation menus, and blog editorial workflow",
    departments: ["WEBSITE", "BLOG"],
  },
  {
    id: "system",
    badgeLetter: "S",
    title: "System & Operations",
    description:
      "Staff accounts, roles & permissions, billing/finance, messaging, audit logs, and settings",
    departments: ["SYSTEM"],
  },
];

const RESOURCE_LABEL_OVERRIDES: Record<string, string> = {
  appointment: "Appointments",
  payment: "Payments",
  department: "Departments",
  doctor: "Doctors",
  schedule: "Doctor Schedules",
  patient: "Patients",
  "clinical-record": "Clinical Records",
  prescription: "Prescriptions",
  program: "Wellness Programs",
  product: "Products",
  category: "Categories",
  coupon: "Coupons",
  stock: "Inventory Stock",
  order: "Orders",
  refund: "Refunds",
  shipping: "Shipping & Delivery",
  "commerce-report": "Commerce Reports",
  course: "Courses",
  module: "Course Modules",
  lesson: "Lessons",
  enrollment: "Enrollments",
  quiz: "Quizzes",
  assignment: "Assignments",
  certificate: "Certificates",
  "learning-report": "Learning Reports",
  article: "Blog Articles",
  tag: "Blog Tags",
  content: "Website Content",
  menu: "Public Navigation",
  admin: "Staff Accounts",
  session: "Admin Sessions",
  role: "Roles",
  permission: "Permissions",
  navigation: "Panel Navigation",
  "audit-log": "Audit Logs",
  platform: "Platform Analytics",
  backup: "Backups & Integrity",
  "launch-readiness": "Launch Readiness",
  fee: "Fee Structures",
  billing: "Counter Billing",
  discount: "Discounts & Promos",
  transaction: "Transactions",
  commission: "Doctor Commissions",
  payout: "Doctor Payouts",
  expense: "Clinic Expenses",
  "cash-register": "Cash Register",
  "doctor-wallet": "Doctor Wallet",
  gateway: "Payment Gateways",
  "financial-report": "Financial Reports",
  notification: "Notifications",
  template: "Message Templates",
  campaign: "Message Campaigns",
  delivery: "Delivery Logs",
  setting: "Platform Settings",
};

const ACTION_LABEL_OVERRIDES: Record<string, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  "edit-own": "Edit Own",
  "edit-any": "Edit Any",
  update: "Update",
  "update-status": "Status",
  archive: "Archive",
  delete: "Delete",
  confirm: "Confirm",
  complete: "Complete",
  cancel: "Cancel",
  reschedule: "Reschedule",
  assign: "Assign",
  export: "Export",
  manage: "Manage",
  sign: "Sign",
  print: "Print",
  download: "Download",
  approve: "Approve",
  publish: "Publish",
  issue: "Issue",
  submit: "Submit",
  review: "Review",
  schedule: "Schedule",
  invite: "Invite",
  suspend: "Suspend",
  revoke: "Revoke",
  clone: "Clone",
  record: "Record",
  verify: "Verify",
  refund: "Refund",
  collect: "Collect",
  adjust: "Adjust",
  void: "Void",
  send: "Send",
  retry: "Retry",
};

const ACTION_SORT_ORDER: readonly string[] = [
  "view",
  "create",
  "edit",
  "edit-own",
  "edit-any",
  "update",
  "update-status",
  "archive",
  "delete",
  "confirm",
  "complete",
  "cancel",
  "reschedule",
  "assign",
  "submit",
  "review",
  "publish",
  "schedule",
  "sign",
  "print",
  "download",
  "approve",
  "record",
  "verify",
  "collect",
  "adjust",
  "refund",
  "void",
  "issue",
  "invite",
  "suspend",
  "revoke",
  "clone",
  "send",
  "retry",
  "manage",
  "export",
];

function toTitleCase(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function formatResourceLabel(resource: string, moduleName: string, department: PermissionDefinition["department"]): string {
  if (department === "BLOG" && resource === "category") return "Blog Categories";
  if (department === "COMMERCE" && resource === "category") return "Product Categories";
  if (department === "HEALTHCARE" && moduleName === "appointments" && resource === "payment") {
    return "Appointment Payments";
  }
  if (department === "SYSTEM" && moduleName === "finance" && resource === "payment") {
    return "Finance Payments";
  }
  if (department === "SYSTEM" && moduleName === "finance" && resource === "refund") {
    return "Finance Refunds";
  }
  if (department === "COMMERCE" && moduleName === "orders" && resource === "refund") {
    return "Order Refunds";
  }
  return RESOURCE_LABEL_OVERRIDES[resource] ?? toTitleCase(resource);
}

function formatActionLabel(action: string): string {
  return ACTION_LABEL_OVERRIDES[action] ?? toTitleCase(action);
}

function actionRank(action: string): number {
  const index = ACTION_SORT_ORDER.indexOf(action);
  return index === -1 ? ACTION_SORT_ORDER.length : index;
}

export function buildRbacMatrixGroups(): RbacPermissionGroup[] {
  const groupsById = new Map<string, Map<string, RbacResourceRow>>();
  for (const def of GROUP_DEFINITIONS) {
    groupsById.set(def.id, new Map());
  }

  const departmentToGroupId = new Map<PermissionDefinition["department"], string>();
  for (const def of GROUP_DEFINITIONS) {
    for (const dept of def.departments) {
      departmentToGroupId.set(dept, def.id);
    }
  }

  for (const perm of PERMISSION_CATALOG) {
    const groupId = departmentToGroupId.get(perm.department) ?? "system";
    const rowMap = groupsById.get(groupId)!;
    const rowId = `${perm.department.toLowerCase()}.${perm.module}.${perm.resource}`;
    const existing = rowMap.get(rowId);
    const actionItem: RbacActionItem = {
      key: perm.key,
      action: perm.action,
      label: formatActionLabel(perm.action),
      description: perm.description,
    };

    if (existing) {
      existing.actions.push(actionItem);
      existing.keys.push(perm.key);
    } else {
      rowMap.set(rowId, {
        id: rowId,
        department: perm.department,
        module: perm.module,
        resource: perm.resource,
        label: formatResourceLabel(perm.resource, perm.module, perm.department),
        actions: [actionItem],
        keys: [perm.key],
      });
    }
  }

  return GROUP_DEFINITIONS.map((def) => {
    const rows = [...(groupsById.get(def.id)?.values() ?? [])].map((row) => {
      const sortedActions = [...row.actions].sort((a, b) => {
        const diff = actionRank(a.action) - actionRank(b.action);
        return diff !== 0 ? diff : a.label.localeCompare(b.label);
      });
      return {
        ...row,
        actions: sortedActions,
        keys: sortedActions.map((item) => item.key),
      };
    });

    return {
      id: def.id,
      badgeLetter: def.badgeLetter,
      title: def.title,
      description: def.description,
      resources: rows,
    };
  });
}

export function countGrantedPermissions(
  permissionKeys: readonly string[],
  groups?: readonly RbacPermissionGroup[],
): { permissionCount: number; resourceCount: number } {
  const grantedSet = new Set(permissionKeys);
  const resolvedGroups = groups ?? buildRbacMatrixGroups();
  let resourceCount = 0;

  for (const group of resolvedGroups) {
    for (const resource of group.resources) {
      if (resource.keys.some((key) => grantedSet.has(key))) {
        resourceCount += 1;
      }
    }
  }

  return {
    permissionCount: grantedSet.size,
    resourceCount,
  };
}

export function toggleResourceKeys(
  current: ReadonlySet<string>,
  resourceKeys: readonly string[],
  enable: boolean,
): Set<string> {
  const next = new Set(current);
  for (const key of resourceKeys) {
    if (enable) {
      next.add(key);
    } else {
      next.delete(key);
    }
  }
  return next;
}
