import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("only Super Admin Master Admin operations enables the extra sidebar level", () => {
  assert.match(
    shell,
    /surface === "super-admin" && item\.id === "super-admin-master-operations"/,
  );
  assert.match(shell, /nestedChildrenEnabled=\{/);
  assert.match(shell, /function SidebarNestedItem/);
  assert.match(shell, /sidebar-submenu-depth-2/);
  assert.match(shell, /sidebar-link-depth-2/);
});

test("Master Admin operation modules act as a single-open nested accordion", () => {
  assert.match(shell, /function activeNestedSectionId/);
  assert.match(shell, /const \[openNestedOverride, setOpenNestedOverride\]/);
  assert.match(
    shell,
    /openNestedOverride\?\.pathname === pathname \? openNestedOverride\.id : activeNestedId/,
  );
  assert.match(shell, /currentOpenId === id \? null : id/);
  assert.match(shell, /onToggleChildren\(item\.id\)/);
  assert.match(shell, /isOpen=\{nestedOpenId === child\.id\}/);
});

test("Super Admin avoids duplicating the expanded module as the first workspace tab row", () => {
  assert.match(shell, /const ownerOperationsSidebar =/);
  assert.match(
    shell,
    /surface === "super-admin" && mainSection\.id === "super-admin-master-operations"/,
  );
  assert.match(shell, /if \(!ownerOperationsSidebar\) \{/);
  assert.match(
    shell,
    /groups\.push\(\{ label: selectedChild\.label, items: selectedChild\.children \}\)/,
  );
});

test("normal Admin keeps depth-two sidebar rows hidden", () => {
  assert.match(
    css,
    /\.sidebar-submenu-depth-2,\s*\.sidebar-link-depth-2\s*\{\s*display: none !important;/,
  );
  assert.match(
    css,
    /\.panel-surface-super-admin[\s\S]*\.sidebar-master-operations[\s\S]*\.sidebar-submenu-depth-2\s*\{\s*display: block !important;/,
  );
  assert.match(
    css,
    /\.panel-surface-super-admin[\s\S]*\.sidebar-master-operations[\s\S]*\.sidebar-link-depth-2\s*\{\s*display: flex !important;/,
  );
});
