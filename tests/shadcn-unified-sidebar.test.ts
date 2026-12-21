import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("shadcn Sidebar primitive module exports structural sidebar building blocks", () => {
  const sidebar = read("src/components/ui/sidebar.tsx");

  for (const symbol of [
    "export function Sidebar(",
    "export function SidebarHeader(",
    "export function SidebarContent(",
    "export function SidebarGroup(",
    "export function SidebarGroupLabel(",
    "export function SidebarFooter(",
    "export function SidebarSurfaceBadge(",
  ]) {
    assert.ok(sidebar.includes(symbol), `missing ${symbol}`);
  }

  assert.match(sidebar, /panel-sidebar shadcn-sidebar/);
  assert.match(sidebar, /data-shadcn-sidebar="true"/);
  assert.match(sidebar, /data-surface=\{surface\}/);
});

test("PanelShell renders unified shadcn Sidebar primitives across Super Admin, Doctor/Admin, and Patient dashboards", () => {
  const shell = read("src/components/layout/panel-shell.tsx");

  assert.match(shell, /from "@\/components\/ui\/sidebar"/);
  assert.match(shell, /<Sidebar className=\{mobileOpen \? "is-mobile-open" : ""\} surface=\{surface\}>/);
  assert.match(shell, /<SidebarHeader>/);
  assert.match(shell, /<SidebarSurfaceBadge label=\{title\} surface=\{surface\} \/>/);
  assert.match(shell, /<SidebarContent aria-label=\{`\$\{title\} navigation`\}>/);
  assert.match(shell, /<SidebarGroupLabel>/);
  assert.match(shell, /<SidebarFooter>/);
  assert.match(shell, /className="sidebar-footer-card"/);
  assert.match(shell, /<span className="sr-only">\{subtitle\}<\/span>/);
  assert.doesNotMatch(shell, /className="sidebar-context"/);
});

test("shadcn-theme.css unifies all 3 surfaces with light/dark shadcn sidebar tokens", () => {
  const themeCss = read("src/app/shadcn-theme.css");

  assert.match(themeCss, /--sidebar:\s*#09090b;/);
  assert.match(themeCss, /--shadcn-sb-bg:\s*#ffffff;/);
  assert.match(themeCss, /--shadcn-sb-bg:\s*#09090b;/);
  assert.match(themeCss, /\.panel-app\.panel-surface-dashboard \.panel-sidebar\.shadcn-sidebar/);
  assert.match(themeCss, /\.panel-app\.panel-surface-admin \.panel-sidebar\.shadcn-sidebar/);
  assert.match(themeCss, /\.panel-app\.panel-surface-super-admin \.panel-sidebar\.shadcn-sidebar/);
  assert.match(themeCss, /\.panel-app \.panel-sidebar\.shadcn-sidebar \.sidebar-footer-card/);
  assert.match(themeCss, /\.panel-app\.is-compact \.panel-sidebar\.shadcn-sidebar/);
  assert.match(themeCss, /--sidebar-width:\s*264px;/);
  assert.match(themeCss, /--topbar-height:\s*64px;/);
  assert.match(themeCss, /\.panel-app\.is-compact\s*\{\s*grid-template-columns:\s*72px minmax\(0, 1fr\);/);
  assert.match(themeCss, /\.panel-app\.panel-surface-dashboard \.panel-content/);
  assert.match(themeCss, /max-width:\s*none;/);
});
