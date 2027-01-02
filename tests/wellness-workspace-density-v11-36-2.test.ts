import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.36.2 keeps Wellness program detail workspace redesigned cleanly with shadcn", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/page.tsx");
  const tabs = read("src/components/programs/program-detail-tabs.tsx");

  assert.match(page, /ProgramDetailTabs/);
  assert.match(page, /ProgramLiveSessionsManager/);
  assert.match(page, /Program milestones/);
  assert.match(page, /Participant operations/);
  assert.match(page, /Assign member/);
  assert.match(tabs, /TabsList/);
  assert.match(tabs, /TabsTrigger/);
  assert.match(tabs, /TabsContent/);
});

test("V11.36.2 balances participant summary, plan, check-in and mobile stacking", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-participant-hero/);
  assert.match(page, /wellness-participant-workspace/);
  assert.match(page, /wellness-participant-plan-form/);
  assert.match(page, /wellness-checkin-form/);

  assert.match(css, /\.wellness-participant-hero\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.58fr\)/s);
  assert.match(css, /\.wellness-participant-workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.18fr\)/s);
  assert.match(css, /\.wellness-participant-plan-form\s*\{[^}]*padding:\s*14px 16px 16px/s);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.wellness-milestone-create-form\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
});
