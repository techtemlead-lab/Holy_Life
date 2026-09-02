import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.31.1 keeps server-backed visibility mutations while adding search and visibility filters", () => {
  const source = read("src/components/navigation/navigation-visibility-table.tsx");

  assert.match(source, /action="\/api\/super-admin\/navigation\/visibility"/);
  assert.match(source, /Search item or path/);
  assert.match(source, /All visibility/);
  assert.match(source, /Visible/);
  assert.match(source, /Hidden/);
  assert.match(source, /Required/);
  assert.match(source, /returnTo/);
});

test("V11.31.1 keeps protected surface roots non-hideable", () => {
  const source = read("src/components/navigation/navigation-visibility-table.tsx");

  assert.match(
    source,
    /row\.href === "\/" \|\| row\.href === "\/dashboard" \|\| row\.href === "\/admin"/,
  );
  assert.match(source, />Required<\/span>/);
});

test("V11.31.1 deduplicates route visibility rows because visibility is href-based", () => {
  const source = read("src/components/navigation/navigation-visibility-table.tsx");

  assert.match(source, /function uniqueRows/);
  assert.match(source, /unique\.has\(row\.href\)/);
  assert.match(source, /const normalizedRows = uniqueRows\(rows\)/);
});

test("V11.31.1 preserves the current department visibility endpoint and adds compact surface counts", () => {
  const source = read("src/app/super-admin/control/departments/page.tsx");

  assert.match(
    source,
    /action=\{`\/api\/super-admin\/departments\/\$\{department\.code\}\/visibility`\}/,
  );
  assert.match(source, /platform-surface-stats/);
  assert.match(source, /Mapped entries/);
  assert.match(source, /Hide department navigation/);
  assert.match(source, /Show department navigation/);
});

test("V11.31.1 navigation landing page reports visible and hidden counts from live visibility settings", () => {
  const source = read("src/app/super-admin/control/navigation/page.tsx");

  assert.match(source, /hiddenNavigationHrefs\("PUBLIC_SITE"\)/);
  assert.match(source, /hiddenNavigationHrefs\("USER_DASHBOARD"\)/);
  assert.match(source, /hiddenNavigationHrefs\("ADMIN_PANEL"\)/);
  assert.match(source, /Configure public navigation/);
  assert.match(source, /Configure dashboard/);
  assert.match(source, /Configure Admin panel/);
});

test("V11.31.1 bounds long navigation tables and prevents character-by-character path wrapping", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /V11\.31\.1 PLATFORM CONTROL CURRENT-SOURCE POLISH/);
  assert.match(css, /\.navigation-control-table[\s\S]*max-height:/);
  assert.match(css, /\.navigation-path-cell code[\s\S]*white-space:\s*nowrap/);
  assert.match(css, /\.navigation-control-table \.data-table thead[\s\S]*position:\s*sticky/);
  assert.match(css, /min-width:\s*820px/);
});
