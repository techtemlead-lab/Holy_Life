import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelShell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");

test("doctor, schedule and appointment admin routes enable the mobile horizontal-pan lock", () => {
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/healthcare"\)/);
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/commerce"\)/);
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/learning"\)/);
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/finance"\)/);
  assert.match(panelShell, /lockHorizontalPan \? "overflow-x-clip" : ""/);
});

test("horizontal overflow clipping is route-scoped via Tailwind instead of global body locking", () => {
  assert.match(panelShell, /className=\{\`dashboard-shell flex min-h-screen w-full bg-\[#f6f8fa\] text-foreground dark:bg-\[#090b0f\] \$\{/);
  assert.doesNotMatch(panelShell, /flex min-h-screen w-full overflow-x-clip/);
  assert.match(panelShell, /<main className="min-w-0 flex-1 p-5 sm:p-6 lg:p-8">/);
});
