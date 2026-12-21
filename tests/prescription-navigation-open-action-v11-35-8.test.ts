import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.35.8 keeps Prescription as one direct Admin destination without a redundant history tab", () => {
  const navigation = read("src/config/navigation.ts");
  assert.match(navigation, /id: "admin-prescriptions"[\s\S]*href: "\/admin\/healthcare\/prescriptions"/);
  assert.doesNotMatch(navigation, /id: "admin-prescription-history"/);
  assert.doesNotMatch(navigation, /label: "Prescription history"/);
});

test("V11.35.8 keeps the legacy history URL as a backward-compatible Signed filter redirect", () => {
  const history = read("src/app/admin/healthcare/prescriptions/history/page.tsx");
  assert.match(history, /redirect\("\/admin\/healthcare\/prescriptions\?status=SIGNED"\)/);
});

test("V11.35.8 exposes an explicit Open action for every prescription register row", () => {
  const workspace = read("src/components/clinical/prescriptions-workspace.tsx");
  assert.match(workspace, /<TableHead className="text-right">Action<\/TableHead>/);
  assert.match(workspace, /aria-label=\{`Open prescription \$\{rx\.code\}`\}/);
  assert.match(workspace, /href=\{`\/admin\/healthcare\/prescriptions\/\$\{rx\.id\}`\}[\s\S]*Open/);
});

test("V11.35.8 preserves direct Write prescription action to A4 Prescription Pad", () => {
  const workspace = read("src/components/clinical/prescriptions-workspace.tsx");
  assert.match(workspace, /href="\/admin\/healthcare\/prescriptions\/library"/);
  assert.match(workspace, /Write prescription/);
});
