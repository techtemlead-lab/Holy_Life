import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.44 groups commerce reports into focused subsection tabs", () => {
  const page = read("src/app/admin/commerce/reports/page.tsx");

  assert.match(page, /type ReportView = "OVERVIEW" \| "SALES" \| "PAYMENTS" \| "INVENTORY" \| "ENGAGEMENT"/);
  assert.match(page, /label: "Overview"/);
  assert.match(page, /label: "Sales & orders"/);
  assert.match(page, /label: "Payments"/);
  assert.match(page, /label: "Inventory"/);
  assert.match(page, /label: "Coupons & reviews"/);
  assert.match(page, /aria-label="Commerce report sections"/);
  assert.match(page, /aria-current=\{active \? "page" : undefined\}/);
});

test("V11.44 preserves reporting period and active subsection during navigation", () => {
  const page = read("src/app/admin/commerce/reports/page.tsx");

  assert.match(page, /type ReportQuery = \{ period\?: string; view\?: string \}/);
  assert.match(page, /<input name="view" type="hidden" value=\{view\} \/>/);
  assert.match(page, /reportHref\(period, item\.value\)/);
  assert.match(page, /view === "SALES"/);
  assert.match(page, /view === "PAYMENTS"/);
  assert.match(page, /view === "INVENTORY"/);
  assert.match(page, /view === "ENGAGEMENT"/);
});

test("V11.44 keeps long report groups isolated instead of vertically stacking every report", () => {
  const page = read("src/app/admin/commerce/reports/page.tsx");

  assert.match(page, /aria-label="Sales and order reports"/);
  assert.match(page, /aria-label="Payment and finance reports"/);
  assert.match(page, /aria-label="Inventory reports"/);
  assert.match(page, /aria-label="Coupon and review reports"/);
  assert.match(page, /Recent stock movement/);
  assert.match(page, /Top products/);
  assert.match(page, /Payment & finance performance/);
  assert.match(page, /Coupon performance/);
});

test("V11.44 report tabs are compact on desktop and horizontally scrollable on smaller screens", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /Holy Life V11\.44 - report subsection tabs/);
  assert.match(css, /\.commerce-report-tabs \{[\s\S]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.commerce-report-tab\.is-active \{/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.commerce-report-tabs \{[\s\S]*overflow-x: auto/);
  assert.match(css, /\.commerce-report-sales-grid \{[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});
