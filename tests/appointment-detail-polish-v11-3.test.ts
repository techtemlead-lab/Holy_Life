import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appointmentDetail = readFileSync(
  "src/app/admin/healthcare/appointments/[appointmentId]/page.tsx",
  "utf8",
);
const css = readFileSync("src/app/globals.css", "utf8");

test("completed appointment keeps workflow semantics while exposing the final-polish hooks", () => {
  assert.match(appointmentDetail, /const rescheduleAllowed = appointment\.status === "PENDING" \|\| appointment\.status === "CONFIRMED"/);
  assert.match(appointmentDetail, /className="notice-box clinical-workflow-notice is-completed"/);
  assert.match(appointmentDetail, /Completed visit/);
  assert.match(appointmentDetail, /Corrections remain permission-gated and audited/);
  assert.match(appointmentDetail, /className="patient-summary-card clinical-patient-summary"/);
});

test("completed visit banner uses a subtle one-pixel success treatment instead of the old dark solid border", () => {
  assert.match(
    css,
    /\.clinical-appointment-detail-page \.clinical-workflow-notice\.is-completed\s*\{[\s\S]*border:\s*1px solid color-mix\([\s\S]*border-radius:\s*10px[\s\S]*background:\s*linear-gradient\(90deg,\s*var\(--health-soft\),\s*transparent 92%\)/,
  );
  assert.match(css, /\.clinical-appointment-detail-page \.clinical-workflow-notice\.is-completed strong\s*\{[\s\S]*color:\s*var\(--health\)/);
});

test("appointment patient and operational side cards keep compact responsive hierarchy", () => {
  assert.match(
    css,
    /\.clinical-appointment-detail-page \.clinical-patient-summary\s*\{[\s\S]*grid-template-columns:\s*46px minmax\(0,\s*1fr\)[\s\S]*padding:\s*11px 13px 9px[\s\S]*border-radius:\s*12px/,
  );
  assert.match(
    css,
    /\.clinical-appointment-detail-page \.clinical-operational-list > div\s*\{[\s\S]*min-height:\s*34px[\s\S]*padding-block:\s*7px/,
  );
  assert.match(
    css,
    /@media \(max-width:\s*520px\)[\s\S]*\.clinical-appointment-detail-page \.clinical-patient-summary\s*\{[\s\S]*grid-template-columns:\s*40px minmax\(0,\s*1fr\)/,
  );
});
