import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("Member UI kit exports MemberStatStrip and MemberChannelToggle with Tailwind + shadcn after retiring member-dashboard.css", () => {
  const uiKit = read("src/components/dashboard/member-ui.tsx");
  const layout = read("src/app/dashboard/layout.tsx");
  const tailwind = read("src/app/tailwind.css");

  assert.equal(existsSync(join(root, "src/app/dashboard/member-dashboard.css")), false);
  assert.doesNotMatch(layout, /member-dashboard\.css/);

  assert.match(uiKit, /export function MemberStatStrip/);
  assert.match(uiKit, /export function MemberChannelToggle/);
  assert.match(uiKit, /@\/components\/ui\/card/);
  assert.match(uiKit, /member-stat-strip/);
  assert.match(uiKit, /peer sr-only/);
  assert.match(tailwind, /is-printing-doc-modal/);
});

test("All 6 Member Dashboard route groups use upgraded MemberStatStrip / MemberChannelToggle / TabBar UI", () => {
  const pagesWithStatStrip = [
    "src/app/dashboard/activity/page.tsx",
    "src/app/dashboard/notifications/page.tsx",
    "src/app/dashboard/saved/page.tsx",
    "src/components/appointments/dashboard-appointment-list.tsx",
    "src/app/dashboard/healthcare/prescriptions/page.tsx",
    "src/components/learning/student-course-list.tsx",
    "src/app/dashboard/learning/assignments/page.tsx",
    "src/app/dashboard/learning/resources/page.tsx",
    "src/app/dashboard/learning/certificates/page.tsx",
    "src/components/commerce/order-list.tsx",
    "src/app/dashboard/shopping/refunds/page.tsx",
    "src/app/dashboard/payments/page.tsx",
    "src/app/dashboard/profile/security/page.tsx",
  ];

  for (const file of pagesWithStatStrip) {
    const content = read(file);
    assert.match(content, /<MemberStatStrip\b/, `Expected <MemberStatStrip> in ${file}`);
  }

  const notifications = read("src/app/dashboard/notifications/page.tsx");
  assert.match(notifications, /<MemberChannelToggle\b/);
  assert.match(notifications, /name="emailEnabled"/);
  assert.match(notifications, /name="smsEnabled"/);
  assert.match(notifications, /name="whatsappEnabled"/);
  assert.match(notifications, /name="marketingEnabled"/);
});

test("Redundant /dashboard/shopping/payments route and nav entry are removed in favor of /dashboard/payments", () => {
  assert.equal(existsSync(join(root, "src/app/dashboard/shopping/payments/page.tsx")), false);
  const navigation = read("src/config/navigation.ts");
  assert.doesNotMatch(navigation, /\/dashboard\/shopping\/payments/);
  assert.match(navigation, /\/dashboard\/payments/);
});
