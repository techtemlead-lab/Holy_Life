"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DATA_SCOPES, type DataScopeValue } from "@/lib/rbac/catalog";
import {
  countGrantedPermissions,
  toggleResourceKeys,
  type RbacPermissionGroup,
  type RbacResourceRow,
} from "@/lib/rbac/rbac-matrix";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/ui/toast";

export type RbacRoleItem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  defaultDataScope: DataScopeValue;
  isSystem: boolean;
  isMasterAdmin: boolean;
  status: string;
  permissionKeys: string[];
  memberCount: number;
};

export type RbacStaffRole = {
  roleId: string;
  roleName: string;
  roleCode: string;
  isMasterAdmin: boolean;
  dataScope: DataScopeValue;
};

export type RbacStaffItem = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  isSuperAdmin: boolean;
  lastActiveAt: string | null;
  roles: RbacStaffRole[];
};

type Props = {
  initialRoles: RbacRoleItem[];
  initialStaff: RbacStaffItem[];
  permissionGroups: RbacPermissionGroup[];
  initialTab?: "roles" | "staff";
};

type RoleDraft = {
  name: string;
  description: string;
  defaultDataScope: DataScopeValue;
  permissionKeys: Set<string>;
};

type Feedback = {
  tone: "success" | "error";
  message: string;
};

const SCOPE_LABELS: Record<DataScopeValue, string> = {
  OWN: "Own records only",
  ASSIGNED: "Assigned records",
  DEPARTMENT: "Department scope",
  BRANCH: "Branch scope",
  ALL: "All records",
};

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < 14) chars.push(pick(all));
  return chars.sort(() => Math.random() - 0.5).join("");
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelativeDate(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Never";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function setsEqual(a: ReadonlySet<string>, b: readonly string[]): boolean {
  if (a.size !== b.length) return false;
  for (const key of b) {
    if (!a.has(key)) return false;
  }
  return true;
}

function ResourceCheckbox({
  checked,
  indeterminate,
  disabled,
  label,
  title,
  strong,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  label: string;
  title?: string;
  strong?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "inline-flex select-none items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] transition-colors",
        disabled
          ? "cursor-default text-muted-foreground"
          : "cursor-pointer text-foreground hover:bg-muted/70",
        strong && "font-semibold",
      )}
      title={title}
    >
      <input
        checked={checked}
        className="sr-only"
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <span
        aria-hidden="true"
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
          checked || indeterminate
            ? disabled
              ? "border-emerald-600/50 bg-emerald-600/55 text-white dark:border-emerald-500/50 dark:bg-emerald-500/45"
              : "border-emerald-600 bg-emerald-600 text-white"
            : "border-input bg-background",
          !disabled && !checked && !indeterminate && "hover:border-emerald-500/70",
        )}
      >
        {checked ? (
          <Check className="size-3 stroke-[3]" />
        ) : indeterminate ? (
          <span className="h-0.5 w-2 rounded-full bg-white" />
        ) : null}
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </label>
  );
}

function PermissionMatrix({
  groups,
  selectedKeys,
  readOnly,
  onToggleKey,
  onToggleResource,
  onToggleGroup,
}: {
  groups: readonly RbacPermissionGroup[];
  selectedKeys: ReadonlySet<string>;
  readOnly: boolean;
  onToggleKey: (key: string, enable: boolean) => void;
  onToggleResource: (resource: RbacResourceRow, enable: boolean) => void;
  onToggleGroup: (group: RbacPermissionGroup, enable: boolean) => void;
}) {
  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const allGroupKeys = group.resources.flatMap((row) => row.keys);
        const grantedGroupCount = allGroupKeys.filter((key) => selectedKeys.has(key)).length;
        const allGroupSelected = allGroupKeys.length > 0 && grantedGroupCount === allGroupKeys.length;

        return (
          <section className="space-y-2.5" key={group.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[13px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  {group.badgeLetter}
                </div>
                <div className="min-w-0">
                  <h4 className="text-[14px] font-semibold text-foreground leading-tight">
                    {group.title}
                  </h4>
                  <p className="text-[12px] text-muted-foreground leading-snug">
                    {group.description}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-muted-foreground">
                  {grantedGroupCount} / {allGroupKeys.length}
                </span>
                {!readOnly ? (
                  <button
                    className="rounded-md border border-border bg-background px-2.5 py-1 text-[11.5px] font-medium text-foreground transition-colors hover:bg-muted"
                    onClick={() => onToggleGroup(group, !allGroupSelected)}
                    type="button"
                  >
                    {allGroupSelected ? "Clear group" : "Select all"}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-card">
              {group.resources.map((resource) => {
                const selectedInRow = resource.keys.filter((key) => selectedKeys.has(key)).length;
                const allSelected = resource.keys.length > 0 && selectedInRow === resource.keys.length;
                const someSelected = selectedInRow > 0 && !allSelected;

                return (
                  <div
                    className="flex flex-col gap-2 px-4 py-2.5 transition-colors hover:bg-muted/25 lg:flex-row lg:items-center lg:justify-between"
                    key={resource.id}
                  >
                    <div className="flex min-w-[180px] items-center gap-2">
                      <span className="text-[13.5px] font-medium text-foreground">
                        {resource.label}
                      </span>
                      {selectedInRow > 0 ? (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {selectedInRow}/{resource.keys.length}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                      <ResourceCheckbox
                        checked={allSelected}
                        disabled={readOnly}
                        indeterminate={someSelected}
                        label="ALL"
                        onChange={(enable) => onToggleResource(resource, enable)}
                        strong
                        title={`Toggle all permissions for ${resource.label}`}
                      />
                      <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/80" />
                      {resource.actions.map((action) => (
                        <ResourceCheckbox
                          checked={selectedKeys.has(action.key)}
                          disabled={readOnly}
                          key={action.key}
                          label={action.label}
                          onChange={(enable) => onToggleKey(action.key, enable)}
                          title={action.description}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function RbacWorkspace({
  initialRoles,
  initialStaff,
  permissionGroups,
  initialTab = "roles",
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"roles" | "staff">(initialTab);
  const [roles, setRoles] = useState<RbacRoleItem[]>(initialRoles);
  const [staff, setStaff] = useState<RbacStaffItem[]>(initialStaff);
  const [refreshing, setRefreshing] = useState(false);
  const setFeedback = (value: Feedback | null) => {
    if (!value) return;
    if (value.tone === "success") toast.success(value.message);
    else toast.error(value.message);
  };

  // Roles tab state
  const [roleSearch, setRoleSearch] = useState("");
  const [expandedRoleId, setExpandedRoleId] = useState<string | null>(initialRoles[0]?.id ?? null);
  const [drafts, setDrafts] = useState<Record<string, RoleDraft>>({});
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);

  // New role modal
  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRoleScope, setNewRoleScope] = useState<DataScopeValue>("DEPARTMENT");
  const [newRoleBusy, setNewRoleBusy] = useState(false);
  const [newRoleError, setNewRoleError] = useState<string | null>(null);

  // Clone role modal
  const [cloneSource, setCloneSource] = useState<RbacRoleItem | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneBusy, setCloneBusy] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);

  // Delete role modal
  const [deleteTarget, setDeleteTarget] = useState<RbacRoleItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Staff tab state
  const [staffSearch, setStaffSearch] = useState("");
  const [staffRoleFilter, setStaffRoleFilter] = useState("ALL");
  const [togglingStaffId, setTogglingStaffId] = useState<string | null>(null);

  // Add staff modal
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [staffRoleIds, setStaffRoleIds] = useState<string[]>([]);
  const [staffScope, setStaffScope] = useState<DataScopeValue>("DEPARTMENT");
  const [addStaffBusy, setAddStaffBusy] = useState(false);
  const [addStaffError, setAddStaffError] = useState<string | null>(null);

  // Edit staff modal
  const [editStaff, setEditStaff] = useState<RbacStaffItem | null>(null);
  const [editRoleIds, setEditRoleIds] = useState<string[]>([]);
  const [editScope, setEditScope] = useState<DataScopeValue>("DEPARTMENT");
  const [editStatus, setEditStatus] = useState<"ACTIVE" | "SUSPENDED">("ACTIVE");
  const [editStaffBusy, setEditStaffBusy] = useState(false);
  const [editStaffError, setEditStaffError] = useState<string | null>(null);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (role) =>
        role.name.toLowerCase().includes(q) ||
        role.code.toLowerCase().includes(q) ||
        (role.description ?? "").toLowerCase().includes(q),
    );
  }, [roles, roleSearch]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesRole =
        staffRoleFilter === "ALL" ||
        (staffRoleFilter === "OWNER" && member.isSuperAdmin) ||
        member.roles.some((r) => r.roleId === staffRoleFilter);
      if (!matchesRole) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        (member.email ?? "").toLowerCase().includes(q) ||
        (member.phone ?? "").toLowerCase().includes(q) ||
        member.roles.some((r) => r.roleName.toLowerCase().includes(q))
      );
    });
  }, [staff, staffSearch, staffRoleFilter]);

  const staffStats = useMemo(() => {
    const total = staff.length;
    const active = staff.filter((m) => m.status === "ACTIVE").length;
    const owners = staff.filter((m) => m.isSuperAdmin).length;
    return { total, active, owners, rolesCount: roles.length };
  }, [staff, roles]);

  function switchTab(next: "roles" | "staff") {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "staff") url.searchParams.set("tab", "staff");
      else url.searchParams.delete("tab");
      window.history.replaceState({}, "", url.toString());
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 550);
  }

  function getDraftForRole(role: RbacRoleItem): RoleDraft {
    return (
      drafts[role.id] ?? {
        name: role.name,
        description: role.description ?? "",
        defaultDataScope: role.defaultDataScope,
        permissionKeys: new Set(role.permissionKeys),
      }
    );
  }

  function updateDraft(role: RbacRoleItem, updater: (prev: RoleDraft) => RoleDraft) {
    setDrafts((current) => {
      const base = current[role.id] ?? {
        name: role.name,
        description: role.description ?? "",
        defaultDataScope: role.defaultDataScope,
        permissionKeys: new Set(role.permissionKeys),
      };
      return { ...current, [role.id]: updater(base) };
    });
  }

  function isRoleDirty(role: RbacRoleItem): boolean {
    const draft = drafts[role.id];
    if (!draft) return false;
    return (
      draft.name.trim() !== role.name ||
      draft.description.trim() !== (role.description ?? "") ||
      draft.defaultDataScope !== role.defaultDataScope ||
      !setsEqual(draft.permissionKeys, role.permissionKeys)
    );
  }

  function openCloneModal(role: RbacRoleItem) {
    setCloneSource(role);
    setCloneName(`${role.name} (Copy)`);
    setCloneError(null);
  }

  async function handleCreateRole(event: React.FormEvent) {
    event.preventDefault();
    setNewRoleError(null);
    const trimmed = newRoleName.trim();
    if (trimmed.length < 2) {
      setNewRoleError("Enter a role name of at least 2 characters.");
      return;
    }
    setNewRoleBusy(true);
    try {
      const res = await fetch("/api/super-admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: trimmed,
          description: newRoleDesc.trim(),
          defaultDataScope: newRoleScope,
          permissionKeys: [],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; role?: RbacRoleItem };
      if (!res.ok || !data.role) {
        setNewRoleError(data.error ?? "Role could not be created.");
        return;
      }
      setRoles((prev) => [...prev, data.role!]);
      setExpandedRoleId(data.role.id);
      setNewRoleOpen(false);
      setNewRoleName("");
      setNewRoleDesc("");
      setNewRoleScope("DEPARTMENT");
      setFeedback({ tone: "success", message: `Role "${data.role.name}" created. Select permissions below and click Save permissions.` });
      router.refresh();
    } catch {
      setNewRoleError("Network error. Please try again.");
    } finally {
      setNewRoleBusy(false);
    }
  }

  async function handleCloneRole(event: React.FormEvent) {
    event.preventDefault();
    if (!cloneSource) return;
    setCloneError(null);
    const trimmed = cloneName.trim();
    if (trimmed.length < 2) {
      setCloneError("Enter a valid name for the cloned role.");
      return;
    }
    setCloneBusy(true);
    try {
      const res = await fetch(`/api/super-admin/roles/${cloneSource.id}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; role?: RbacRoleItem };
      if (!res.ok || !data.role) {
        setCloneError(data.error ?? "Role could not be cloned.");
        return;
      }
      setRoles((prev) => [...prev, data.role!]);
      setExpandedRoleId(data.role.id);
      setCloneSource(null);
      setCloneName("");
      setFeedback({ tone: "success", message: `Cloned "${cloneSource.name}" to editable role "${data.role.name}".` });
      router.refresh();
    } catch {
      setCloneError("Network error. Please try again.");
    } finally {
      setCloneBusy(false);
    }
  }

  async function handleSaveRole(role: RbacRoleItem) {
    const draft = getDraftForRole(role);
    setSavingRoleId(role.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/super-admin/roles/${role.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          description: draft.description.trim(),
          defaultDataScope: draft.defaultDataScope,
          permissionKeys: [...draft.permissionKeys],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; role?: RbacRoleItem };
      if (!res.ok || !data.role) {
        setFeedback({ tone: "error", message: data.error ?? "Could not save role changes." });
        return;
      }
      setRoles((prev) => prev.map((item) => (item.id === role.id ? data.role! : item)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[role.id];
        return next;
      });
      setFeedback({
        tone: "success",
        message: `Saved "${data.role.name}" (${data.role.permissionKeys.length} permissions). Assigned staff sessions were refreshed.`,
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "error", message: "Network error while saving role." });
    } finally {
      setSavingRoleId(null);
    }
  }

  async function handleDeleteRole() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/super-admin/roles/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Accept: "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; archived?: boolean };
      if (!res.ok) {
        setFeedback({ tone: "error", message: data.error ?? "Could not delete role." });
        return;
      }
      setRoles((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (expandedRoleId === deleteTarget.id) setExpandedRoleId(null);
      setFeedback({
        tone: "success",
        message: data.archived
          ? `Role "${deleteTarget.name}" was archived because invitation records reference it.`
          : `Role "${deleteTarget.name}" was deleted.`,
      });
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setFeedback({ tone: "error", message: "Network error while deleting role." });
    } finally {
      setDeleteBusy(false);
    }
  }

  function openAddStaffModal() {
    setAddStaffError(null);
    setStaffName("");
    setStaffEmail("");
    setStaffPhone("");
    setStaffPassword("");
    setShowStaffPassword(false);
    setStaffScope("DEPARTMENT");
    const defaultRole = roles.find((r) => r.code !== "MASTER_ADMIN" && r.code !== "MEMBER");
    setStaffRoleIds(defaultRole ? [defaultRole.id] : []);
    setAddStaffOpen(true);
  }

  async function handleAddStaff(event: React.FormEvent) {
    event.preventDefault();
    setAddStaffError(null);
    if (staffRoleIds.length === 0) {
      setAddStaffError("Select at least one role to assign.");
      return;
    }
    setAddStaffBusy(true);
    try {
      const res = await fetch("/api/super-admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: staffName.trim(),
          email: staffEmail.trim(),
          phone: staffPhone.trim() || undefined,
          password: staffPassword,
          roleIds: staffRoleIds,
          dataScope: staffScope,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; staff?: RbacStaffItem };
      if (!res.ok || !data.staff) {
        setAddStaffError(data.error ?? "Staff account could not be created.");
        return;
      }
      setStaff((prev) => [data.staff!, ...prev]);
      setRoles((prev) =>
        prev.map((role) =>
          staffRoleIds.includes(role.id) ? { ...role, memberCount: role.memberCount + 1 } : role,
        ),
      );
      setAddStaffOpen(false);
      setFeedback({ tone: "success", message: `Staff member "${data.staff.name}" created and assigned role access.` });
      router.refresh();
    } catch {
      setAddStaffError("Network error. Please try again.");
    } finally {
      setAddStaffBusy(false);
    }
  }

  function openEditStaffModal(member: RbacStaffItem) {
    setEditStaff(member);
    setEditRoleIds(member.roles.map((r) => r.roleId));
    setEditScope(member.roles[0]?.dataScope ?? "DEPARTMENT");
    setEditStatus(member.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
    setEditStaffError(null);
  }

  async function handleSaveStaff(event: React.FormEvent) {
    event.preventDefault();
    if (!editStaff) return;
    if (editRoleIds.length === 0) {
      setEditStaffError("Select at least one role.");
      return;
    }
    setEditStaffBusy(true);
    setEditStaffError(null);
    try {
      const res = await fetch(`/api/super-admin/admins/${editStaff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          roleIds: editRoleIds,
          dataScope: editScope,
          status: editStatus,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; staff?: RbacStaffItem };
      if (!res.ok || !data.staff) {
        setEditStaffError(data.error ?? "Could not update staff access.");
        return;
      }
      const prevRoleIds = new Set(editStaff.roles.map((r) => r.roleId));
      const nextRoleIds = new Set(editRoleIds);
      setStaff((prev) => prev.map((item) => (item.id === editStaff.id ? data.staff! : item)));
      setRoles((prev) =>
        prev.map((role) => {
          const had = prevRoleIds.has(role.id);
          const has = nextRoleIds.has(role.id);
          if (had === has) return role;
          return { ...role, memberCount: Math.max(0, role.memberCount + (has ? 1 : -1)) };
        }),
      );
      setEditStaff(null);
      setFeedback({ tone: "success", message: `Updated role access for "${data.staff.name}".` });
      router.refresh();
    } catch {
      setEditStaffError("Network error. Please try again.");
    } finally {
      setEditStaffBusy(false);
    }
  }

  async function handleToggleStaffStatus(member: RbacStaffItem) {
    if (member.isSuperAdmin) return;
    const nextStatus = member.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setTogglingStaffId(member.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/super-admin/admins/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; staff?: RbacStaffItem };
      if (!res.ok || !data.staff) {
        setFeedback({ tone: "error", message: data.error ?? "Status could not be updated." });
        return;
      }
      setStaff((prev) => prev.map((item) => (item.id === member.id ? data.staff! : item)));
      setFeedback({
        tone: "success",
        message: `"${member.name}" is now ${nextStatus === "ACTIVE" ? "Active" : "Suspended"}.`,
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "error", message: "Network error while updating status." });
    } finally {
      setTogglingStaffId(null);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <Link className="hover:text-foreground transition-colors" href="/super-admin">
              Super Admin
            </Link>
            <ChevronRight className="size-3.5" />
            <span>Settings</span>
            <ChevronRight className="size-3.5" />
            <span className="font-medium text-foreground">Roles &amp; permissions</span>
          </nav>
          <h1 className="font-[family-name:var(--font-display-stack)] text-[26px] font-bold tracking-tight text-foreground sm:text-[28px]">
            Roles &amp; permissions
          </h1>
          <p className="text-[14px] text-muted-foreground">
            Define roles, granular permissions, and staff access for your organization.
          </p>
        </div>
        <button
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-[13px] font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
          onClick={handleRefresh}
          type="button"
        >
          <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
          Refresh
        </button>
      </header>

      {/* Tab Switcher */}
      <div className="inline-flex rounded-xl border border-border/80 bg-muted/60 p-1">
        <button
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold transition-all",
            activeTab === "roles"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => switchTab("roles")}
          type="button"
        >
          <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
          Roles &amp; permissions
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            {roles.length}
          </span>
        </button>
        <button
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold transition-all",
            activeTab === "staff"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => switchTab("staff")}
          type="button"
        >
          <Users className="size-4 text-sky-600 dark:text-sky-400" />
          Staff &amp; role access
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
            {staff.length}
          </span>
        </button>
      </div>

      {/* TAB 1: ROLES & PERMISSIONS */}
      {activeTab === "roles" ? (
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-xs sm:p-6">
          {/* Card Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13.5px] text-muted-foreground">
              Click any role row to inspect or edit its grouped permission matrix.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-60 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Search roles..."
                  type="search"
                  value={roleSearch}
                />
              </div>
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                onClick={() => {
                  setNewRoleError(null);
                  setNewRoleOpen(true);
                }}
                type="button"
              >
                <Plus className="size-4" />
                New role
              </button>
            </div>
          </div>

          {/* Info Banner: About system roles */}
          <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/85 px-4 py-3 text-[13px] text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-100">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="leading-relaxed">
              <strong className="font-semibold">About system roles:</strong> Roles marked{" "}
              <span className="inline-flex rounded bg-slate-200/85 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                System
              </span>{" "}
              are built in and cannot be edited or deleted. For granular changes, use{" "}
              <strong className="font-semibold">Clone</strong> to create your own copy, then adjust permissions on the new role.
            </div>
          </div>

          {/* Single-Open Expandable Role Accordion */}
          <div className="divide-y divide-border/80 overflow-hidden rounded-xl border border-border/80 bg-card">
            {filteredRoles.length === 0 ? (
              <div className="px-6 py-12 text-center text-[13.5px] text-muted-foreground">
                No roles match &ldquo;{roleSearch}&rdquo;.
              </div>
            ) : (
              filteredRoles.map((role) => {
                const isExpanded = expandedRoleId === role.id;
                const draft = getDraftForRole(role);
                const counts = countGrantedPermissions(
                  role.isSystem ? role.permissionKeys : [...draft.permissionKeys],
                  permissionGroups,
                );
                const dirty = !role.isSystem && isRoleDirty(role);
                const isSaving = savingRoleId === role.id;

                return (
                  <div className={cn("transition-colors", isExpanded && "bg-muted/[0.15]")} key={role.id}>
                    {/* Accordion Header Row */}
                    <div className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35 sm:px-5">
                      <button
                        aria-expanded={isExpanded}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        onClick={() => setExpandedRoleId(isExpanded ? null : role.id)}
                        type="button"
                      >
                        {isExpanded ? (
                          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <ShieldCheck className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[14.5px] font-semibold text-foreground">
                              {role.name}
                            </span>
                            {role.isSystem ? (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                System
                              </span>
                            ) : (
                              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                Custom
                              </span>
                            )}
                            <span className="rounded-md border border-border/80 bg-background px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                              {role.defaultDataScope}
                            </span>
                            {dirty ? (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                Unsaved changes
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                            <span className="tabular-nums">
                              {counts.permissionCount} permissions ({counts.resourceCount} resources)
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="size-3.5" />
                              {role.memberCount} {role.memberCount === 1 ? "member" : "members"}
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Right Actions */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          aria-label={`Clone role ${role.name}`}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
                          onClick={() => openCloneModal(role)}
                          title="Clone role"
                          type="button"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        {!role.isSystem && !role.isMasterAdmin ? (
                          <button
                            aria-label={`Delete role ${role.name}`}
                            className="inline-flex size-8 items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                            disabled={role.memberCount > 0}
                            onClick={() => setDeleteTarget(role)}
                            title={
                              role.memberCount > 0
                                ? "Reassign all staff members before deleting this role"
                                : "Delete custom role"
                            }
                            type="button"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Accordion Expanded Body */}
                    {isExpanded ? (
                      <div className="space-y-4 border-t border-border/70 bg-muted/20 px-4 py-5 sm:px-6">
                        {role.isSystem || role.isMasterAdmin ? (
                          <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50/90 px-4 py-3 text-[13px] text-sky-900 sm:flex-row sm:items-center sm:justify-between dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-100">
                            <div className="flex items-start gap-2.5">
                              <Lock className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" />
                              <span>
                                <strong className="font-semibold">Read-only.</strong> System roles cannot be changed. Use{" "}
                                <strong className="font-semibold">Clone</strong> on the role row to create an editable copy, then open that role to set permissions.
                              </span>
                            </div>
                            <button
                              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 text-[12.5px] font-semibold text-sky-800 shadow-xs transition-colors hover:bg-sky-50 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200"
                              onClick={() => openCloneModal(role)}
                              type="button"
                            >
                              <Copy className="size-3.5" />
                              Clone
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                              <div className="md:col-span-4">
                                <label className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Role name
                                </label>
                                <input
                                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                                  onChange={(e) =>
                                    updateDraft(role, (prev) => ({ ...prev, name: e.target.value }))
                                  }
                                  value={draft.name}
                                />
                              </div>
                              <div className="md:col-span-5">
                                <label className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Description
                                </label>
                                <input
                                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                                  onChange={(e) =>
                                    updateDraft(role, (prev) => ({ ...prev, description: e.target.value }))
                                  }
                                  placeholder="Optional description of this role's responsibility"
                                  value={draft.description}
                                />
                              </div>
                              <div className="md:col-span-3">
                                <label className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Default data scope
                                </label>
                                <select
                                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                                  onChange={(e) =>
                                    updateDraft(role, (prev) => ({
                                      ...prev,
                                      defaultDataScope: e.target.value as DataScopeValue,
                                    }))
                                  }
                                  value={draft.defaultDataScope}
                                >
                                  {DATA_SCOPES.map((scope) => (
                                    <option key={scope} value={scope}>
                                      {scope} — {SCOPE_LABELS[scope]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                              <span className="text-[12.5px] text-muted-foreground">
                                {dirty
                                  ? "You have unsaved permission or metadata changes. Saving refreshes active sessions for assigned staff."
                                  : `Editing custom role code: ${role.code}`}
                              </span>
                              <div className="flex items-center gap-2">
                                {dirty ? (
                                  <button
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted"
                                    onClick={() =>
                                      setDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[role.id];
                                        return next;
                                      })
                                    }
                                    type="button"
                                  >
                                    <RotateCcw className="size-3.5" />
                                    Reset
                                  </button>
                                ) : null}
                                <button
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-[12.5px] font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                                  disabled={isSaving || !dirty}
                                  onClick={() => handleSaveRole(role)}
                                  type="button"
                                >
                                  {isSaving ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Save className="size-3.5" />
                                  )}
                                  Save permissions
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        <PermissionMatrix
                          groups={permissionGroups}
                          onToggleGroup={(group, enable) =>
                            updateDraft(role, (prev) => ({
                              ...prev,
                              permissionKeys: toggleResourceKeys(
                                prev.permissionKeys,
                                group.resources.flatMap((row) => row.keys),
                                enable,
                              ),
                            }))
                          }
                          onToggleKey={(key, enable) =>
                            updateDraft(role, (prev) => ({
                              ...prev,
                              permissionKeys: toggleResourceKeys(prev.permissionKeys, [key], enable),
                            }))
                          }
                          onToggleResource={(resource, enable) =>
                            updateDraft(role, (prev) => ({
                              ...prev,
                              permissionKeys: toggleResourceKeys(prev.permissionKeys, resource.keys, enable),
                            }))
                          }
                          readOnly={role.isSystem || role.isMasterAdmin}
                          selectedKeys={
                            role.isSystem || role.isMasterAdmin
                              ? new Set(role.permissionKeys)
                              : draft.permissionKeys
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: STAFF & ROLE ACCESS */
        <div className="space-y-5">
          {/* 4 KPI Stat Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
                <Users className="size-3.5 text-sky-600 dark:text-sky-400" />
                Total Staff
              </span>
              <strong className="mt-1.5 block font-[family-name:var(--font-display-stack)] text-[26px] font-bold tabular-nums text-foreground">
                {staffStats.total}
              </strong>
              <small className="text-[12px] text-muted-foreground">Admin &amp; owner accounts</small>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
                <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Active
              </span>
              <strong className="mt-1.5 block font-[family-name:var(--font-display-stack)] text-[26px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {staffStats.active}
              </strong>
              <small className="text-[12px] text-muted-foreground">Can sign in now</small>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
                <Crown className="size-3.5 text-amber-600 dark:text-amber-400" />
                Owner Accounts
              </span>
              <strong className="mt-1.5 block font-[family-name:var(--font-display-stack)] text-[26px] font-bold tabular-nums text-foreground">
                {staffStats.owners}
              </strong>
              <small className="text-[12px] text-muted-foreground">Protected Super Admins</small>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
                <Shield className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                Available Roles
              </span>
              <strong className="mt-1.5 block font-[family-name:var(--font-display-stack)] text-[26px] font-bold tabular-nums text-foreground">
                {staffStats.rolesCount}
              </strong>
              <small className="text-[12px] text-muted-foreground">System &amp; custom RBAC</small>
            </div>
          </div>

          {/* Assigned Team Members Card */}
          <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
            <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h2 className="text-[16px] font-semibold text-foreground">Assigned Team Members</h2>
                <p className="text-[12.5px] text-muted-foreground">
                  Create staff accounts, assign one or more RBAC roles, and suspend access anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-52 sm:flex-none">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="Search staff..."
                    type="search"
                    value={staffSearch}
                  />
                </div>
                <select
                  aria-label="Filter staff by role"
                  className="h-9 rounded-lg border border-input bg-background px-3 text-[13px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setStaffRoleFilter(e.target.value)}
                  value={staffRoleFilter}
                >
                  <option value="ALL">All roles</option>
                  <option value="OWNER">Super Admin (Owner)</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <button
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                  onClick={openAddStaffModal}
                  type="button"
                >
                  <UserPlus className="size-4" />
                  Add Staff Member
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13.5px]">
                <thead className="border-b border-border/70 bg-muted/40 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Assigned Role(s)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Active</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td className="px-5 py-10 text-center text-muted-foreground" colSpan={6}>
                        No staff members match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((member) => (
                      <tr className="transition-colors hover:bg-muted/25" key={member.id}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                                member.isSuperAdmin
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
                              )}
                            >
                              {initialsOf(member.name)}
                            </div>
                            <div className="min-w-0">
                              <strong className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
                                {member.name}
                                {member.isSuperAdmin ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                    <Crown className="size-3" />
                                    Owner
                                  </span>
                                ) : null}
                              </strong>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-[13px] text-foreground">{member.email ?? "—"}</div>
                          {member.phone ? (
                            <div className="text-[12px] text-muted-foreground">{member.phone}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {member.isSuperAdmin ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
                                <ShieldCheck className="size-3" />
                                Full Owner Access
                              </span>
                            ) : member.roles.length === 0 ? (
                              <span className="text-[12px] text-muted-foreground">No role</span>
                            ) : (
                              member.roles.map((role) => (
                                <span
                                  className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300"
                                  key={role.roleId}
                                >
                                  <Shield className="size-3" />
                                  {role.roleName}
                                  <span className="opacity-65">· {role.dataScope}</span>
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={member.status === "ACTIVE" ? "success" : "warning"}>
                            {member.status === "ACTIVE" ? "Active" : "Suspended"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-[12.5px] text-muted-foreground tabular-nums">
                          {formatRelativeDate(member.lastActiveAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {member.isSuperAdmin ? (
                            <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
                              <Lock className="size-3.5" />
                              Protected
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-2.5 text-[12px] font-medium text-foreground transition-colors hover:bg-muted"
                                onClick={() => openEditStaffModal(member)}
                                type="button"
                              >
                                Edit roles
                              </button>
                              <button
                                className={cn(
                                  "inline-flex h-8 items-center rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-50",
                                  member.status === "ACTIVE"
                                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300",
                                )}
                                disabled={togglingStaffId === member.id}
                                onClick={() => handleToggleStaffStatus(member)}
                                type="button"
                              >
                                {member.status === "ACTIVE" ? "Suspend" : "Activate"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: NEW ROLE */}
      <Dialog onOpenChange={setNewRoleOpen} open={newRoleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <DialogTitle>New role</DialogTitle>
                <DialogDescription>
                  Name your role first; you can edit permissions after it exists.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form className="space-y-4 pt-1" onSubmit={handleCreateRole}>
            {newRoleError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                {newRoleError}
              </div>
            ) : null}
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Role name <span className="text-rose-600">*</span>
              </label>
              <input
                autoFocus
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="e.g. Clinic Operations Lead"
                required
                value={newRoleName}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                onChange={(e) => setNewRoleDesc(e.target.value)}
                placeholder="Short summary of what this role manages"
                value={newRoleDesc}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Default data scope
              </label>
              <select
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                onChange={(e) => setNewRoleScope(e.target.value as DataScopeValue)}
                value={newRoleScope}
              >
                {DATA_SCOPES.map((scope) => (
                  <option key={scope} value={scope}>
                    {scope} — {SCOPE_LABELS[scope]}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter className="pt-2">
              <button
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted"
                onClick={() => setNewRoleOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                disabled={newRoleBusy}
                type="submit"
              >
                {newRoleBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: CLONE ROLE */}
      <Dialog onOpenChange={(open) => !open && setCloneSource(null)} open={Boolean(cloneSource)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Copy className="size-5" />
              </div>
              <div>
                <DialogTitle>Clone role</DialogTitle>
                <DialogDescription>
                  Copy permissions from &ldquo;{cloneSource?.name}&rdquo; into a new editable role.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form className="space-y-4 pt-1" onSubmit={handleCloneRole}>
            {cloneError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                {cloneError}
              </div>
            ) : null}
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Role name <span className="text-rose-600">*</span>
              </label>
              <input
                autoFocus
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                onChange={(e) => setCloneName(e.target.value)}
                required
                value={cloneName}
              />
            </div>
            <DialogFooter className="pt-2">
              <button
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted"
                onClick={() => setCloneSource(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                disabled={cloneBusy}
                type="submit"
              >
                {cloneBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Clone
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: DELETE ROLE CONFIRMATION */}
      <Dialog onOpenChange={(open) => !open && setDeleteTarget(null)} open={Boolean(deleteTarget)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete custom role?</DialogTitle>
            <DialogDescription>
              This will remove &ldquo;{deleteTarget?.name}&rdquo; permanently (or archive it if past invitations reference it). This action is audited.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <button
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted"
              onClick={() => setDeleteTarget(null)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 text-[13px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              disabled={deleteBusy}
              onClick={handleDeleteRole}
              type="button"
            >
              {deleteBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Delete role
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: ADD STAFF MEMBER */}
      <Dialog onOpenChange={setAddStaffOpen} open={addStaffOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                <UserPlus className="size-5" />
              </div>
              <div>
                <DialogTitle>Add Staff Member</DialogTitle>
                <DialogDescription>
                  Create a staff account and assign RBAC role permissions immediately.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form className="space-y-4 pt-1" onSubmit={handleAddStaff}>
            {addStaffError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                {addStaffError}
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Ayesha Rahman"
                  required
                  value={staffName}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Email Address <span className="text-rose-600">*</span>
                </label>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@holylife.com"
                  required
                  type="email"
                  value={staffEmail}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Phone Number <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setStaffPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  value={staffPhone}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Initial Password <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      className="h-10 w-full rounded-lg border border-input bg-background pl-3 pr-10 text-[13.5px] text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Enter or generate password"
                      required
                      type={showStaffPassword ? "text" : "password"}
                      value={staffPassword}
                    />
                    <button
                      aria-label={showStaffPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowStaffPassword((v) => !v)}
                      type="button"
                    >
                      {showStaffPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <button
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[12.5px] font-medium text-foreground hover:bg-muted"
                    onClick={() => {
                      setStaffPassword(generateStrongPassword());
                      setShowStaffPassword(true);
                    }}
                    type="button"
                  >
                    <Sparkles className="size-3.5 text-emerald-600" />
                    Generate
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Data Scope
                </label>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setStaffScope(e.target.value as DataScopeValue)}
                  value={staffScope}
                >
                  {DATA_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {scope} — {SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Assign Role(s) <span className="text-rose-600">*</span>
              </label>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border/80 bg-muted/20 p-2.5">
                {roles.map((role) => {
                  const checked = staffRoleIds.includes(role.id);
                  return (
                    <label
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors",
                        checked
                          ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40"
                          : "border-transparent bg-card hover:border-border",
                      )}
                      key={role.id}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          checked={checked}
                          className="size-4 accent-emerald-600"
                          onChange={(e) =>
                            setStaffRoleIds((prev) =>
                              e.target.checked
                                ? [...prev, role.id]
                                : prev.filter((id) => id !== role.id),
                            )
                          }
                          type="checkbox"
                        />
                        <div>
                          <span className="block text-[13px] font-medium text-foreground">
                            {role.name}
                          </span>
                          <span className="block text-[11.5px] text-muted-foreground">
                            {role.permissionKeys.length} permissions · {role.defaultDataScope}
                          </span>
                        </div>
                      </div>
                      {role.isSystem ? (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          System
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="pt-2">
              <button
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted"
                onClick={() => setAddStaffOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                disabled={addStaffBusy}
                type="submit"
              >
                {addStaffBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create Staff
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 5: EDIT STAFF ACCESS */}
      <Dialog onOpenChange={(open) => !open && setEditStaff(null)} open={Boolean(editStaff)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Role Access — {editStaff?.name}</DialogTitle>
            <DialogDescription>
              Updating roles revokes active sessions so new permissions take effect immediately.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4 pt-1" onSubmit={handleSaveStaff}>
            {editStaffError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                {editStaffError}
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Account Status
                </label>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setEditStatus(e.target.value as "ACTIVE" | "SUSPENDED")}
                  value={editStatus}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                  Data Scope
                </label>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  onChange={(e) => setEditScope(e.target.value as DataScopeValue)}
                  value={editScope}
                >
                  {DATA_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {scope} — {SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground">
                Assigned Role(s) <span className="text-rose-600">*</span>
              </label>
              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-border/80 bg-muted/20 p-2.5">
                {roles.map((role) => {
                  const checked = editRoleIds.includes(role.id);
                  return (
                    <label
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors",
                        checked
                          ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40"
                          : "border-transparent bg-card hover:border-border",
                      )}
                      key={role.id}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          checked={checked}
                          className="size-4 accent-emerald-600"
                          onChange={(e) =>
                            setEditRoleIds((prev) =>
                              e.target.checked
                                ? [...prev, role.id]
                                : prev.filter((id) => id !== role.id),
                            )
                          }
                          type="checkbox"
                        />
                        <span className="text-[13px] font-medium text-foreground">{role.name}</span>
                      </div>
                      <span className="text-[11.5px] text-muted-foreground">
                        {role.permissionKeys.length} perms
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <DialogFooter className="pt-2">
              <button
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted"
                onClick={() => setEditStaff(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                disabled={editStaffBusy}
                type="submit"
              >
                {editStaffBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save access
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
