import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("public navigation has a real mobile drawer", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const mobileMenu = read("src/components/layout/public-mobile-menu.tsx");

  assert.match(shell, /<PublicMobileMenu/);
  assert.match(mobileMenu, /id="public-mobile-drawer"/);
  assert.match(mobileMenu, /aria-expanded=\{open\}/);
  assert.match(mobileMenu, /xl:hidden/);
});

test("responsive overhaul keeps panels, tables, forms and touch targets usable", () => {
  const css = read("src/app/globals.css");
  const panelShell = read("src/components/layout/panel-shell.tsx");
  assert.match(css, /2026 responsive \+ typography system overhaul/);
  assert.match(panelShell, /size-9/);
  assert.match(css, /\.simple-table,\s*\.data-table \{ min-width: 720px; \}/);
  assert.match(css, /\.filter-panel,[\s\S]*\.finance-review-row,[\s\S]*grid-template-columns: 1fr;/);
  assert.match(css, /@media \(hover: none\) and \(pointer: coarse\)/);
});

test("home page keeps concise quick access and removes the mismatched final CTA", () => {
  const home = read("src/app/page.tsx");
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const experience = read("src/components/home/home-experience.tsx");

  assert.match(home, /insertBeforeFinalCta=\{<HomeExperience \/>\}/);
  assert.match(home, /hideFinalCta/);
  assert.match(renderer, /insertBeforeFinalCta\?: ReactNode/);
  assert.match(renderer, /hideFinalCta\?: boolean/);
  assert.match(experience, /home\.quickTitle/);
  assert.doesNotMatch(experience, /home\.confidenceTitle/);
  assert.match(experience, /getUiPreferences/);
});
test("public site keeps the semantic theme tokens scoped cleanly away from admin panels", () => {
  const css = read("src/app/globals.css");
  const shell = read("src/components/layout/public-shell.tsx");
  assert.match(css, /2026 public colorful premium refinement/);
  assert.match(shell, /bg-background text-foreground/);
  assert.match(shell, /border-t border-emerald-700\/20/);
  assert.doesNotMatch(css, /\.panel-app\s*\{[^}]*--public-health:/);
});
