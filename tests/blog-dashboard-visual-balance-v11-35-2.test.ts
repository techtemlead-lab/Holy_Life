import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.35.2 explains the Blog and Our Expertise relationship without duplicating Doctor data", () => {
  const blogControl = read("src/app/super-admin/departments/blog/page.tsx");

  assert.match(blogControl, /Our Expertise ↔ Blog/);
  assert.match(blogControl, /Doctor profiles stay Healthcare-owned/);
  assert.match(blogControl, /ACTIVE Doctor profile/);
  assert.match(blogControl, /\/our-expertise\/\[slug\]/);
  assert.match(blogControl, /Blog never owns or duplicates Doctor profile data/);
});

test("V11.35.2 balances Department control as two cards per desktop row", () => {
  const styles = read("src/app/globals.css");

  assert.match(styles, /\.platform-department-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /@media \(max-width: 1050px\)[\s\S]*?\.platform-department-grid\s*\{[\s\S]*?grid-template-columns:\s*1fr/);
});

test("V11.35.2 fills the third Admin dashboard row with real permission-aware modules", () => {
  const admin = read("src/app/admin/page.tsx");

  assert.match(admin, /title="Notifications"/);
  assert.match(admin, /href="\/admin\/notifications"/);
  assert.match(admin, /system\.notifications\.notification\.manage/);
  assert.match(admin, /db\.dashboardNotification\.count/);
  assert.match(admin, /title="Insights & operations"/);
  assert.match(admin, /system\.analytics\.platform\.view/);
  assert.match(admin, /system\.audit\.audit-log\.view/);
  assert.match(admin, /system\.operations\.backup\.view/);
  assert.match(admin, /system\.operations\.launch-readiness\.view/);
  assert.match(admin, /Audit trail/);
  assert.doesNotMatch(admin, /Date\.now\(\)/);
  assert.match(admin, /Assurance tools/);
});
