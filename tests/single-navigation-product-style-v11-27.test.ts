import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.27 removes duplicated lower route tab rows already represented by PanelShell context", () => {
  const noDirectTabBar = [
    "src/components/commerce/admin-order-list.tsx",
    "src/app/admin/commerce/orders/returns/page.tsx",
    "src/components/appointments/dashboard-appointment-list.tsx",
    "src/components/commerce/order-list.tsx",
    "src/components/learning/student-course-list.tsx",
    "src/app/dashboard/profile/page.tsx",
    "src/app/dashboard/profile/security/page.tsx",
  ];
  for (const path of noDirectTabBar) {
    assert.doesNotMatch(read(path), /\bTabBar\b/);
  }

  const addresses = read("src/app/dashboard/profile/addresses/page.tsx");
  assert.doesNotMatch(addresses, /\bTabBar\b/);
  assert.match(addresses, /ManagementModeTabs/);

  const courseList = read("src/components/learning/admin-course-list.tsx");
  assert.doesNotMatch(courseList, /\bTabBar\b/);
  assert.match(courseList, /href="\/admin\/learning\/courses\/create"/);
});

test("V11.27 makes grouped dashboards complete so All tabs live in the contextual header", () => {
  const navigation = read("src/config/navigation.ts");
  assert.match(navigation, /id: "dashboard-all-appointments"/);
  assert.match(navigation, /id: "dashboard-all-courses"/);
  assert.match(navigation, /id: "dashboard-all-orders"/);
});

test("V11.27 expands Product Management entity-first structure to other management workspaces", () => {
  const navigation = read("src/config/navigation.ts");

  assert.match(navigation, /id: "admin-doctors"[\s\S]*label: "Doctors"[\s\S]*label: "Departments"[\s\S]*label: "Schedules"/);
  assert.doesNotMatch(navigation, /id: "admin-doctor-create"/);

  assert.match(navigation, /id: "admin-appointments"[\s\S]*label: "All appointments"[\s\S]*label: "Pending requests"/);
  assert.doesNotMatch(navigation, /id: "admin-appointment-schedule"/);

  assert.match(navigation, /id: "admin-prescriptions"[\s\S]*href: "\/admin\/healthcare\/prescriptions"/);
  assert.doesNotMatch(navigation, /id: "admin-prescription-history"/);
  assert.doesNotMatch(navigation, /id: "admin-create-prescription"/);

  assert.match(navigation, /id: "admin-courses"[\s\S]*label: "Courses"[\s\S]*label: "Categories"[\s\S]*label: "Instructors"[\s\S]*label: "Lessons"[\s\S]*label: "Content"/);
  assert.doesNotMatch(navigation, /id: "admin-course-create"/);

  assert.match(navigation, /id: "admin-enrollments"[\s\S]*label: "Enrollments"[\s\S]*label: "Students"[\s\S]*label: "Progress"[\s\S]*label: "Completion"/);
});

test("V11.27 uses compact local Data/Add tabs only when the selected entity has create flow", () => {
  const sources = [
    ["src/app/super-admin/administration/admins/page.tsx", "Admins", "Add admin"],
  ] as const;

  for (const [path, dataLabel, addLabel] of sources) {
    const source = read(path);
    assert.match(source, /ManagementModeTabs/);
    assert.match(source, new RegExp(`dataLabel=(?:"${dataLabel}"|\\{[^}]*"${dataLabel}"\\})`));
    assert.match(source, new RegExp(`addLabel=(?:"${addLabel}"|\\{[^}]*"${addLabel}"\\})`));
  }

  const rolesPage = read("src/app/super-admin/administration/roles/page.tsx");
  assert.match(rolesPage, /RbacWorkspace/);
  assert.doesNotMatch(rolesPage, /ManagementModeTabs/);

  const doctorsPage = read("src/app/admin/healthcare/doctors/page.tsx");
  assert.doesNotMatch(doctorsPage, /ManagementModeTabs/);
  assert.match(doctorsPage, /href="\/admin\/healthcare\/doctors\/create"/);
  assert.match(doctorsPage, /Add doctor/);

  assert.match(read("src/components/learning/admin-course-list.tsx"), /New course/);
});
