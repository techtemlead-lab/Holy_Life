"use client";

import { useMemo, useState } from "react";
import { DATA_SCOPES, type DataScopeValue } from "@/lib/rbac/catalog";

export type AdminAccessRole = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  defaultDataScope: DataScopeValue;
  isMasterAdmin: boolean;
  permissionCount: number;
  departments: string[];
};

const departmentLabels: Record<string, string> = {
  HEALTHCARE: "Doctor & appointment",
  COMMERCE: "E-commerce",
  LEARNING: "Course & learning",
  WEBSITE: "Website",
  SYSTEM: "System",
};

const scopeHelp: Record<DataScopeValue, string> = {
  OWN: "Only records owned by this admin.",
  ASSIGNED: "Only records assigned to this admin.",
  DEPARTMENT: "Records available to the assigned department role.",
  BRANCH: "Branch-wide data when a branch boundary exists.",
  ALL: "All records allowed by the role permissions.",
};

export function AdminAccessBuilder({
  roles,
  initialAssignments = {},
  disabled = false,
}: {
  roles: AdminAccessRole[];
  initialAssignments?: Record<string, DataScopeValue>;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(Object.keys(initialAssignments)),
  );
  const [scopes, setScopes] = useState<Record<string, DataScopeValue>>(() =>
    Object.fromEntries(
      roles.map((role) => [
        role.id,
        initialAssignments[role.id] ?? role.defaultDataScope,
      ]),
    ),
  );

  const normalizedQuery = query.trim().toLowerCase();
  const visibleRoleIds = useMemo(
    () =>
      roles
        .filter((role) => {
          const matchesDepartment =
            department === "ALL" || role.departments.includes(department);
          const haystack = `${role.name} ${role.code} ${role.description ?? ""}`.toLowerCase();
          return matchesDepartment && (!normalizedQuery || haystack.includes(normalizedQuery));
        })
        .map((role) => role.id),
    [department, normalizedQuery, roles],
  );
  const visibleRoleSet = useMemo(() => new Set(visibleRoleIds), [visibleRoleIds]);

  const updateVisible = (checked: boolean) => {
    if (disabled) return;
    setSelected((current) => {
      const next = new Set(current);
      for (const roleId of visibleRoleIds) {
        if (checked) next.add(roleId);
        else next.delete(roleId);
      }
      return next;
    });
  };

  return (
    <div className={`admin-access-builder ${disabled ? "is-disabled" : ""}`.trim()}>
      <div className="admin-access-toolbar">
        <label className="admin-access-filter-field">
          <span>Filter roles</span>
          <input
            aria-label="Filter roles"
            disabled={disabled}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search role name or code"
            type="search"
            value={query}
          />
        </label>
        <label className="admin-access-filter-field">
          <span>Department</span>
          <select
            aria-label="Filter roles by department"
            disabled={disabled}
            onChange={(event) => setDepartment(event.target.value)}
            value={department}
          >
            <option value="ALL">All departments</option>
            {Object.entries(departmentLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <div className="admin-access-toolbar-actions">
          <button className="ui-button ui-button-secondary" disabled={disabled} onClick={() => updateVisible(true)} type="button">
            Select visible
          </button>
          <button className="ui-button ui-button-quiet" disabled={disabled} onClick={() => updateVisible(false)} type="button">
            Clear visible
          </button>
        </div>
      </div>

      <div className="admin-access-summary" role="status">
        <strong>{selected.size} role{selected.size === 1 ? "" : "s"} selected</strong>
        <span>Access remains role-based for auditability; each selected role gets its own data scope.</span>
      </div>

      <div className="admin-access-role-grid">
        {roles.map((role) => {
          const isSelected = selected.has(role.id);
          const isVisible = visibleRoleSet.has(role.id);
          const roleScope = scopes[role.id] ?? role.defaultDataScope;
          return (
            <article
              className={`admin-access-role-card ${isSelected ? "is-selected" : ""}`}
              hidden={!isVisible}
              key={role.id}
            >
              <div className="admin-access-role-main">
                <label className="admin-access-role-choice">
                  <input
                    checked={isSelected}
                    disabled={disabled}
                    name="roleId"
                    onChange={(event) => {
                      setSelected((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(role.id);
                        else next.delete(role.id);
                        return next;
                      });
                    }}
                    type="checkbox"
                    value={role.id}
                  />
                  <span>
                    <strong>{role.name}</strong>
                    <small>{role.description ?? role.code}</small>
                  </span>
                </label>

                <div className="admin-access-role-meta">
                  {role.isMasterAdmin ? <span className="admin-access-chip is-master">Master Admin</span> : null}
                  <span className="admin-access-chip">{role.permissionCount} permissions</span>
                  {role.departments.map((item) => (
                    <span className="admin-access-chip" key={item}>{departmentLabels[item] ?? item}</span>
                  ))}
                </div>
              </div>

              <label className="admin-access-scope-field">
                <span>Data scope</span>
                <select
                  aria-label={`${role.name} data scope`}
                  disabled={disabled || !isSelected}
                  name={`scope_${role.id}`}
                  onChange={(event) => {
                    const nextScope = event.target.value as DataScopeValue;
                    setScopes((current) => ({ ...current, [role.id]: nextScope }));
                  }}
                  value={roleScope}
                >
                  {DATA_SCOPES.map((scope) => <option key={scope} value={scope}>{scope}</option>)}
                </select>
                <small>{scopeHelp[roleScope]}</small>
              </label>
            </article>
          );
        })}
      </div>

      {visibleRoleIds.length === 0 ? (
        <div className="admin-access-empty">No role matches the current filters.</div>
      ) : null}
    </div>
  );
}
