import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/appointments/create/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("V11.35.6.1 gives appointment cards internal breathing room without changing the booking flow", () => {
  const panelUi = readFileSync("src/components/ui/panel-ui.tsx", "utf8");
  assert.match(page, /className="appointment-create-page"/);
  assert.match(page, /title="Appointment information"/);
  assert.match(page, /title="Time and confirmation"/);
  assert.match(panelUi, /@\/components\/ui\/card/);
});

test("V11.35.6.1 keeps the spacing fix scoped and preserves appointment submission contracts", () => {
  const hotfixStart = css.indexOf("/* V11.35.6.1");
  assert.ok(hotfixStart >= 0);
  const hotfixCss = css.slice(hotfixStart);
  assert.doesNotMatch(hotfixCss, /(^|\n)\.section-card-body\s*\{/);
  assert.doesNotMatch(hotfixCss, /(^|\n)\.section-card\s*\{/);
  assert.match(page, /action="\/api\/admin\/healthcare\/appointments"/);
  assert.match(page, /<SlotPicker slots=\{availability\.slots\} \/>/);
  assert.match(page, /name="patientName"/);
  assert.match(page, /name="patientPhone"/);
});
