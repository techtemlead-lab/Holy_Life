import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const form = fs.readFileSync("src/components/clinical/prescription-form.tsx", "utf8");
const detail = fs.readFileSync("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx", "utf8");

test("V11.11 preserves the existing dynamic medicine-row workflow", () => {
  assert.match(
    form,
    /const \[rows, setRows\] = useState<MedicineRow\[]>\(\(\) =>[\s\S]*items\.length \? items\.map\(rowFromItem\) : \[emptyRow\("new-1"\)\]/,
  );
  assert.match(form, /rows\.length > 1/);
  assert.match(form, /\+ Add medicine/);
  assert.match(form, /Remove/);
});

test("V11.11 lets medicine fields wrap instead of forcing six narrow desktop columns", () => {
  assert.match(css, /Holy Life V11\.11 - prescription editor layout and density polish/);
  assert.match(
    css,
    /\.prescription-medicine-main-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(150px,\s*1fr\)\)/,
  );
  assert.match(css, /\.prescription-field-medicine\s*\{[\s\S]*grid-column:\s*span 2/);
});

test("instructions retain a dedicated wide field and responsive full-width fallback", () => {
  assert.match(
    css,
    /\.prescription-medicine-secondary-grid\s*\{[\s\S]*minmax\(300px,\s*1\.8fr\)/,
  );
  assert.match(
    css,
    /@media \(max-width: 1180px\)[\s\S]*\.prescription-field-instructions\s*\{[\s\S]*grid-column:\s*1 \/ -1/,
  );
});

test("prescription detail gives more width to the editor and compacts the record rail", () => {
  assert.match(
    css,
    /\.prescription-detail-grid\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1\.9fr\)\s*minmax\(300px,\s*0\.62fr\)/,
  );
  assert.match(css, /\.prescription-record-aside\s*\{[\s\S]*gap:\s*12px/);
  assert.match(detail, /className="content-stack prescription-record-aside"/);
  assert.match(detail, /title="Visit"/);
  assert.match(detail, /title="Version history"/);
  assert.match(detail, /title="Signature & audit"/);
});

test("signed prescription table gives medicine and instructions readable width", () => {
  assert.match(css, /\.prescription-signed-table th:nth-child\(1\)\s*\{\s*width:\s*30%/);
  assert.match(css, /\.prescription-signed-table th:nth-child\(5\)\s*\{\s*width:\s*28%/);
  assert.match(css, /\.prescription-signed-table\s*\{[\s\S]*min-width:\s*840px/);
});

test("V11.11 retains single-column mobile medicine editing", () => {
  assert.match(
    css,
    /@media \(max-width: 760px\)[\s\S]*\.prescription-medicine-main-grid,[\s\S]*\.prescription-medicine-secondary-grid\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
  );
});
