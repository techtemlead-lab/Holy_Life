import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

const automaticFilterSurfaces = [
  "src/components/ui/panel-ui.tsx",
  "src/components/navigation/navigation-visibility-table.tsx",
  "src/app/shop/page.tsx",
  "src/app/courses/page.tsx",
  "src/app/blog/page.tsx",
  "src/components/finance/department-payment-workspace.tsx",
  "src/app/admin/finance/transactions/page.tsx",
  "src/app/admin/audit/page.tsx",
  "src/app/admin/analytics/page.tsx",
  "src/app/admin/reports/page.tsx",
  "src/app/admin/messages/support/page.tsx",
];

test("V11.40 automatic filter form debounces text and applies select/date changes immediately", () => {
  const source = read("src/components/ui/auto-filter-form.tsx");
  assert.match(source, /debounceMs = 400/);
  assert.match(source, /isTextLikeInput/);
  assert.match(source, /window\.setTimeout\(navigate, debounceMs\)/);
  assert.match(source, /router\.replace\(href, \{ scroll: false \}\)/);
  assert.match(source, /if \(control instanceof HTMLInputElement && isTextLikeInput\(control\)\)/);
  assert.match(source, /navigate\(\);/);
  assert.match(source, /form\.contains\(document\.activeElement\)/);
});

test("V11.40 removes manual search/filter submit buttons from data filter surfaces", () => {
  for (const path of automaticFilterSurfaces) {
    const source = read(path);
    assert.match(source, /AutoFilterForm/);
    assert.doesNotMatch(source, /type="submit">(?:Search|Filter|Apply filters|Apply range|Apply date range)</);
  }

  const panelUi = read("src/components/ui/panel-ui.tsx");
  assert.doesNotMatch(panelUi, />\s*Search\s*<\/button>/);
});

test("V11.40 fixes managed-record alignment and gives nested editors safe inner gutters", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.managed-record > summary \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) auto auto;/);
  assert.match(css, /\.managed-record:not\(\.managed-record-child\) > \.panel-form \{[\s\S]*?padding: 18px;[\s\S]*?border-top: 0;/);
  assert.match(css, /\.managed-record > \.managed-child-list \{[\s\S]*?padding: 0 18px 18px;/);
  assert.match(css, /\.management-search-result \{[\s\S]*?margin-left: 2px;/);
});

test("V11.40 stacks the product editor cards to eliminate the unequal-column whitespace", () => {
  const product = read("src/app/admin/commerce/products/[productId]/page.tsx");
  const css = read("src/app/globals.css");
  assert.match(product, /className="commerce-product-editor-stack"/);
  assert.match(product, /className="commerce-product-catalog-card"/);
  assert.match(product, /className="commerce-product-variants-card"/);
  assert.doesNotMatch(product, /<div className="two-column-grid">\s*<SectionCard[^>]*title="Catalog record"/);
  assert.match(css, /\.commerce-product-editor-stack \{[\s\S]*?display: grid;[\s\S]*?gap: 18px;/);
});
