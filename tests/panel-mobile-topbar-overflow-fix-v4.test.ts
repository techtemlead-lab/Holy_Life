import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelShell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const preferences = readFileSync("src/components/ui/preferences-menu.tsx", "utf8");

test("phone panel main is bounded to the viewport instead of widening with topbar controls", () => {
  assert.match(panelShell, /<div className="flex min-w-0 flex-1 flex-col">/);
  assert.match(panelShell, /<main className="min-w-0 flex-1 p-5 sm:p-6 lg:p-8">/);
});

test("phone admin topbar uses compact sticky Tailwind controls that fit small viewports", () => {
  assert.match(panelShell, /<header className="sticky top-0 z-30 flex h-\[68px\] shrink-0 items-center justify-between gap-3 border-b border-border\/80 bg-card\/90 px-5/);
  assert.match(panelShell, /<div className="flex shrink-0 items-center gap-2">/);
  assert.match(panelShell, /hidden h-9 items-center gap-1\.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary md:inline-flex/);
});

test("phone theme control collapses to a compact icon-only button", () => {
  assert.match(preferences, /className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary"/);
  assert.match(preferences, /<Moon className="size-4" \/>/);
  assert.match(preferences, /<Sun className="size-4" \/>/);
});

test("collapsed phone theme trigger keeps an accessible label", () => {
  assert.match(preferences, /aria-label=\{themeToggleLabel\}/);
});
