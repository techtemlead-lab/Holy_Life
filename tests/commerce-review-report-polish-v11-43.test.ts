import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.43 keeps review moderation controls compact and readable", () => {
  const page = read("src/app/admin/commerce/reviews/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /<span>Status<\/span>/);
  assert.match(page, />Save<\/button>/);
  assert.doesNotMatch(page, />Save status<\/button>/);
  assert.match(css, /Holy Life V11\.43 - compact review moderation \+ balanced commerce report layout/);
  assert.match(css, /\.commerce-review-moderation-form \{[\s\S]*grid-template-columns: minmax\(108px, 1fr\) auto/);
  assert.match(css, /\.commerce-review-moderation-form \.ui-button \{[\s\S]*min-width: 58px;[\s\S]*min-height: 34px/);
});

test("V11.43 reflows report KPI helpers instead of squeezing them beside values", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /\.panel-content \.commerce-report-page \.metric-card \{[\s\S]*grid-template-rows: auto auto auto !important/);
  assert.match(css, /\.panel-content \.commerce-report-page \.metric-helper \{[\s\S]*grid-row: 3 !important;[\s\S]*white-space: normal/);
  assert.match(css, /\.commerce-report-page \.commerce-report-primary-metrics[\s\S]*margin-bottom: var\(--commerce-report-gap\) !important/);
});

test("V11.43 balances report list gutters and long stock movement panels", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /\.commerce-report-list-card \.commerce-ranked-list,[\s\S]*padding-inline: 20px/);
  assert.match(css, /\.commerce-report-list-card \.settings-list > div \{[\s\S]*padding-inline: 20px/);
  assert.match(css, /\.commerce-report-stock-list \{[\s\S]*max-height: 520px;[\s\S]*overflow-y: auto/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*max-height: 420px/);
});
