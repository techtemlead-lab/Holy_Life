import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { NavigationItem } from "../src/config/navigation";
import { applyNavigationVisibility } from "../src/lib/navigation/runtime";
import { filterNavigation, permissionsForAdminPath } from "../src/lib/rbac/navigation";

const sampleDoctorsTree: NavigationItem[] = [
  {
    id: "admin-healthcare",
    label: "Doctor & appointment",
    children: [
      {
        id: "admin-doctors",
        label: "Doctors",
        href: "/admin/healthcare/doctors",
        children: [
          {
            id: "admin-doctor-list",
            label: "Doctors",
            href: "/admin/healthcare/doctors",
          },
          {
            id: "admin-medical-departments",
            label: "Departments",
            href: "/admin/healthcare/departments",
          },
          {
            id: "admin-doctor-schedules",
            label: "Schedules",
            href: "/admin/healthcare/schedules",
          },
        ],
      },
    ],
  },
];

test("applyNavigationVisibility preserves visible children when parent href is hidden", () => {
  const hiddenOnlyDoctors = new Set(["/admin/healthcare/doctors"]);
  const filtered = applyNavigationVisibility(sampleDoctorsTree, hiddenOnlyDoctors);

  assert.equal(filtered.length, 1);
  const doctorsGroup = filtered[0]?.children?.[0];
  assert.ok(doctorsGroup, "Doctors parent group should remain because children are visible");
  assert.equal(doctorsGroup.href, undefined, "Hidden parent href should be omitted");
  assert.deepEqual(
    doctorsGroup.children?.map((child) => child.href),
    ["/admin/healthcare/departments", "/admin/healthcare/schedules"],
  );
});

test("applyNavigationVisibility removes parent group when parent and all children are hidden", () => {
  const allHidden = new Set([
    "/admin/healthcare/doctors",
    "/admin/healthcare/departments",
    "/admin/healthcare/schedules",
  ]);
  const filtered = applyNavigationVisibility(sampleDoctorsTree, allHidden);

  assert.deepEqual(filtered, []);
});

test("filterNavigation keeps permitted children even when parent href is not permitted", () => {
  const filtered = filterNavigation(
    sampleDoctorsTree,
    (permissionKey) => permissionKey === "healthcare.doctors.schedule.manage",
  );

  assert.equal(filtered.length, 1);
  const doctorsGroup = filtered[0]?.children?.[0];
  assert.ok(doctorsGroup, "Doctors parent group should remain because Schedules is permitted");
  assert.equal(doctorsGroup.href, undefined, "Unpermitted parent href should be omitted");
  assert.deepEqual(
    doctorsGroup.children?.map((child) => child.href),
    ["/admin/healthcare/schedules"],
  );
});

test("permissionsForAdminPath maps /admin/healthcare/doctors/create to doctor create permission", () => {
  assert.deepEqual(
    permissionsForAdminPath("/admin/healthcare/doctors/create"),
    ["healthcare.doctors.doctor.create"],
  );
});

test("restore admin doctors navigation visibility migration exists and is additive", () => {
  const migrationPath = path.join(
    process.cwd(),
    "prisma/migrations/20261228120000_restore_admin_doctors_navigation_visibility/migration.sql",
  );
  assert.equal(existsSync(migrationPath), true, "Migration file must exist");
  const sql = readFileSync(migrationPath, "utf8");
  assert.match(sql, /navigation\.visibility\.v1/);
  assert.match(sql, /\/admin\/healthcare\/doctors/);
  assert.match(sql, /\/admin\/healthcare\/departments/);
  assert.match(sql, /\/admin\/healthcare\/schedules/);
  assert.match(sql, /UPDATE "NavigationItem"/);
});
