import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const form = fs.readFileSync("src/components/clinical/prescription-form.tsx", "utf8");
const detail = fs.readFileSync("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx", "utf8");

test("V11.12 keeps six primary medicine fields on one balanced wide-desktop row", () => {
  assert.match(css, /Holy Life V11\.12 - final prescription density and control-panel polish/);
  assert.match(
    css,
    /@media \(min-width: 1181px\)[\s\S]*\.prescription-medicine-main-grid\s*\{[\s\S]*grid-template-columns:[\s\S]*minmax\(220px,\s*1\.8fr\)[\s\S]*minmax\(110px,\s*0\.9fr\)/,
  );
  assert.match(
    css,
    /@media \(min-width: 1181px\)[\s\S]*\.prescription-field-medicine\s*\{[\s\S]*grid-column:\s*auto/,
  );
});

test("V11.12 preserves tablet wrapping and mobile single-column behavior", () => {
  assert.match(
    css,
    /@media \(max-width: 1180px\) and \(min-width: 961px\)[\s\S]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
  );
  assert.match(
    css,
    /@media \(max-width: 760px\)[\s\S]*\.prescription-control-grid\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
  );
});

test("signed prescription control panels size to content instead of stretching vertically", () => {
  assert.match(css, /\.prescription-control-grid\s*\{[\s\S]*align-items:\s*start/);
  assert.match(css, /\.prescription-control-panel\s*\{[\s\S]*align-self:\s*start[\s\S]*min-height:\s*0/);
  assert.match(detail, /className="prescription-control-grid"/);
  assert.match(detail, /className="prescription-control-panel"/);
  assert.match(detail, /prescription-control-danger/);
});

test("V11.12 keeps the existing dynamic medicine workflow intact", () => {
  assert.match(form, /\+ Add medicine/);
  assert.match(form, /rows\.length > 1/);
  assert.match(form, /Remove/);
});

test("signed prescription structure still exposes visit, version history and signature audit", () => {
  assert.match(detail, /title="Visit"/);
  assert.match(detail, /title="Version history"/);
  assert.match(detail, /title="Signature & audit"/);
  assert.match(detail, /title="Prescription controls"/);
});
