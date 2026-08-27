import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.22 keeps internal KPI cards compact and in one desktop row when space allows", () => {
  const css = read("src/app/globals.css");

  assert.match(
    css,
    /\.panel-content \.metric-grid \{[\s\S]*grid-template-columns: repeat\(auto-fit, minmax\(190px, 1fr\)\) !important;/,
  );
  assert.match(
    css,
    /\.panel-content \.metric-grid-four \{[\s\S]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\) !important;/,
  );
  assert.match(
    css,
    /\.panel-content \.metric-card \{[\s\S]*min-height: 64px !important;[\s\S]*grid-template-columns: 32px minmax\(0, 1fr\) auto;/,
  );
  assert.match(css, /\.panel-content \.metric-card::after \{[\s\S]*display: none !important;/);
});

test("V11.22 keeps metric information visible instead of decorative empty space", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /\.panel-content \.metric-value \{[\s\S]*font-size: 20px !important;/);
  assert.match(css, /\.panel-content \.metric-label \{[\s\S]*text-overflow: ellipsis;/);
  assert.match(css, /\.panel-content \.metric-helper \{[\s\S]*text-align: right;/);
  assert.match(
    css,
    /\.panel-content \.rbac-summary-card \{[\s\S]*min-height: 60px !important;[\s\S]*grid-template-columns: minmax\(0, 1fr\) auto;/,
  );
});

test("V11.22 is scoped to panel content and remains responsive without touching public-site cards", () => {
  const css = read("src/app/globals.css");

  assert.match(
    css,
    /@media \(max-width: 760px\)[\s\S]*\.panel-content \.metric-grid,[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important;/,
  );
  assert.match(
    css,
    /@media \(max-width: 480px\)[\s\S]*\.panel-content \.metric-grid,[\s\S]*grid-template-columns: 1fr !important;/,
  );
  assert.doesNotMatch(
    css.slice(css.lastIndexOf("Holy Life V11.22")),
    /\.public-site \.metric-card/,
  );
});
