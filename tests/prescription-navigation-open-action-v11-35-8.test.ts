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
  const page = read("src/app/admin/healthcare/prescriptions/page.tsx");
  assert.match(page, /<th>Action<\/th>/);
  assert.match(page, /aria-label=\{`Open prescription \${prescription\.code}`\}/);
  assert.match(page, /className="ui-button ui-button-secondary"/);
  assert.match(page, /href=\{`\/admin\/healthcare\/prescriptions\/\${prescription\.id}`\}>Open<\/Link>/);
});

test("V11.35.8 preserves the local Prescriptions and Add prescription data/create switch", () => {
  const page = read("src/app/admin/healthcare/prescriptions/page.tsx");
  assert.match(page, /ManagementModeTabs/);
  assert.match(page, /dataLabel="Prescriptions"/);
  assert.match(page, /addLabel="Add prescription"/);
});
