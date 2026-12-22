import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("public mobile menu renders via body portal with ghost-click guard and safe scroll lock", () => {
  const menu = read("src/components/layout/public-mobile-menu.tsx");
  assert.match(menu, /createPortal\(drawerContent,\s*document\.body\)/);
  assert.match(menu, /useSyncExternalStore/);
  assert.match(menu, /openedAtRef/);
  assert.match(menu, /Date\.now\(\) - openedAtRef\.current < 250/);
  assert.match(menu, /event\.stopPropagation\(\)/);
  assert.match(menu, /document\.documentElement\.style\.overflowY = "hidden"/);
  assert.doesNotMatch(menu, /document\.body\.style\.overflow = "hidden"/);
});

test("panel mobile sidebar protects against ghost-click auto-hide, preserves sticky topbar, and locks finance pan", () => {
  const shell = read("src/components/layout/panel-shell.tsx");
  assert.match(shell, /mobileOpenedAtRef/);
  assert.match(shell, /Date\.now\(\) - mobileOpenedAtRef\.current < 250/);
  assert.match(shell, /aria-expanded=\{mobileOpen\}/);
  assert.match(shell, /pathname\.startsWith\("\/admin\/finance"\)/);
  assert.match(shell, /document\.documentElement\.style\.overflowY = "hidden"/);
  assert.doesNotMatch(shell, /document\.body\.style\.overflow = "hidden"/);
});

test("mobile drawer and sidebar CSS use elevated z-index, solid surface, and safe cart badge positioning", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.public-mobile-backdrop\s*\{[^}]*z-index:\s*110\s*!important/);
  assert.match(css, /\.public-mobile-drawer\s*\{[^}]*z-index:\s*120\s*!important/);
  assert.match(css, /\.panel-app\.is-compact \.panel-sidebar\.is-mobile-open/);
  assert.match(css, /\.public-header-v20 \.public-cart-count\s*\{[^}]*position:\s*absolute/);
});

test("shop and courses pages move filters into a safe mobile drawer while preserving desktop sidebar", () => {
  const drawer = read("src/components/ui/mobile-filter-drawer.tsx");
  assert.match(drawer, /createPortal\(drawerNode,\s*document\.body\)/);
  assert.match(drawer, /document\.documentElement\.style\.overflowY = "hidden"/);
  assert.doesNotMatch(drawer, /document\.body\.style\.overflow = "hidden"/);
  assert.match(drawer, /Date\.now\(\) - openedAtRef\.current < 250/);
  assert.doesNotMatch(drawer, /type="submit"/);

  for (const pagePath of ["src/app/shop/page.tsx", "src/app/courses/page.tsx"]) {
    const page = read(pagePath);
    assert.match(page, /<MobileFilterDrawer/);
    assert.match(page, /hidden lg:block lg:sticky lg:top-24/);
  }
});
