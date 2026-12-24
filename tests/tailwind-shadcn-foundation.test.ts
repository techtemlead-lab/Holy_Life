import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { cn } from "../src/lib/utils";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

test("Tailwind v4 PostCSS and shadcn components.json configuration exist and are valid", () => {
  const postcss = read("postcss.config.mjs");
  assert.match(postcss, /@tailwindcss\/postcss/);

  const componentsConfig = JSON.parse(read("components.json")) as {
    style: string;
    rsc: boolean;
    tsx: boolean;
    tailwind: { css: string; baseColor: string; cssVariables: boolean };
    aliases: { ui: string; utils: string };
  };
  assert.equal(componentsConfig.style, "new-york");
  assert.equal(componentsConfig.rsc, true);
  assert.equal(componentsConfig.tsx, true);
  assert.equal(componentsConfig.tailwind.css, "src/app/tailwind.css");
  assert.equal(componentsConfig.tailwind.baseColor, "zinc");
  assert.equal(componentsConfig.tailwind.cssVariables, true);
  assert.equal(componentsConfig.aliases.ui, "@/components/ui");
  assert.equal(componentsConfig.aliases.utils, "@/lib/utils");
});

test("cn utility merges and deduplicates Tailwind utility classes", () => {
  assert.equal(cn("px-4 py-2", "px-6"), "py-2 px-6");
  assert.equal(cn("text-sm", false && "hidden", "font-medium"), "text-sm font-medium");
});

test("core shadcn/ui component primitives exist in src/components/ui", () => {
  const expectedFiles = [
    "src/components/ui/alert.tsx",
    "src/components/ui/badge.tsx",
    "src/components/ui/button.tsx",
    "src/components/ui/card.tsx",
    "src/components/ui/dialog.tsx",
    "src/components/ui/input.tsx",
    "src/components/ui/label.tsx",
    "src/components/ui/progress.tsx",
    "src/components/ui/separator.tsx",
    "src/components/ui/table.tsx",
    "src/components/ui/tabs.tsx",
    "src/components/ui/textarea.tsx",
  ];
  for (const file of expectedFiles) {
    assert.equal(existsSync(path.join(root, file)), true, `Missing shadcn primitive: ${file}`);
  }
});

test("Tailwind CSS v4 entry and Neutral Slate/Zinc shadcn theme layer are wired in RootLayout", () => {
  const tailwindCss = read("src/app/tailwind.css");
  assert.match(tailwindCss, /@import "tailwindcss";/);
  assert.match(tailwindCss, /@import "tw-animate-css";/);
  assert.match(tailwindCss, /@custom-variant dark/);
  assert.match(tailwindCss, /--shadcn-primary:\s*#18181b;/);
  assert.match(tailwindCss, /html\[data-theme="dark"\]/);

  const themeCss = read("src/app/shadcn-theme.css");
  assert.match(themeCss, /--background:\s*#fafafa;/);
  assert.match(themeCss, /--sidebar:\s*#09090b;/);
  assert.match(themeCss, /@layer legacy \{/);

  const globalsCss = read("src/app/globals.css");
  assert.match(globalsCss, /@layer theme, base, legacy, components, utilities;/);
  assert.match(globalsCss, /@layer legacy \{/);

  const doctorCss = read("src/app/admin/doctor-workspace.css");
  assert.match(doctorCss, /@layer legacy \{/);

  const rootLayout = read("src/app/layout.tsx");
  assert.match(rootLayout, /import "\.\/globals\.css";/);
  assert.match(rootLayout, /import "\.\/tailwind\.css";/);
  assert.match(rootLayout, /import "\.\/shadcn-theme\.css";/);
});

test("HomeExperience removed home-experience.css and uses shadcn + Tailwind utilities", () => {
  assert.equal(existsSync(path.join(root, "src/components/home/home-experience.css")), false);

  const home = read("src/components/home/home-experience.tsx");
  assert.doesNotMatch(home, /home-experience\.css/);
  assert.match(home, /@\/components\/ui\/card/);
  assert.match(home, /@\/components\/ui\/badge/);
  assert.match(home, /@\/components\/ui\/button/);
});

test("panel-ui and auth-shell wrap shadcn/ui primitives while keeping semantic hooks", () => {
  const panelUi = read("src/components/ui/panel-ui.tsx");
  assert.match(panelUi, /@\/components\/ui\/badge/);
  assert.match(panelUi, /@\/components\/ui\/button/);
  assert.match(panelUi, /@\/components\/ui\/card/);
  assert.match(panelUi, /@\/components\/ui\/progress/);

  const authShell = read("src/components/auth/auth-shell.tsx");
  assert.match(authShell, /@\/components\/ui\/alert/);
  assert.match(authShell, /@\/components\/ui\/badge/);
  assert.match(authShell, /@\/components\/ui\/card/);
});

test("Member Dashboard retired member-dashboard.css and clinical/modal kits use shadcn + Tailwind", () => {
  assert.equal(existsSync(path.join(root, "src/app/dashboard/member-dashboard.css")), false);
  const dashboardLayout = read("src/app/dashboard/layout.tsx");
  assert.doesNotMatch(dashboardLayout, /member-dashboard\.css/);

  const tailwindCss = read("src/app/tailwind.css");
  assert.match(tailwindCss, /body\.is-printing-doc-modal/);

  for (const file of [
    "src/components/dashboard/member-ui.tsx",
    "src/components/appointments/appointment-pay-modal.tsx",
    "src/components/clinical/doctor-ui.tsx",
    "src/components/clinical/patient-chart-tabs.tsx",
    "src/components/telemedicine/DoctorConfirmModal.tsx",
    "src/components/telemedicine/PatientHistoryModal.tsx",
  ]) {
    const content = read(file);
    assert.match(content, /@\/lib\/utils/, `${file} should use cn() from @/lib/utils`);
  }
});

test("Tailwind v4 @layer components modernizes shared legacy primitives and core admin hubs use shadcn Table", () => {
  const tailwindCss = read("src/app/tailwind.css");
  assert.match(tailwindCss, /@layer components \{/);
  for (const selector of [
    ".data-table-wrap",
    ".ui-button",
    ".form-alert",
    ".panel-form",
    ".rbac-summary-card",
    ".finance-balance-grid",
    ".settings-toggle-row",
    ".admin-two-column",
    ".dashboard-summary-card",
    ".public-primary-button",
    ".commerce-checkout-section",
  ]) {
    assert.ok(tailwindCss.includes(selector), `Expected ${selector} in tailwind.css @layer components`);
  }

  const convertedTableFiles = [
    "src/components/commerce/admin-product-list.tsx",
    "src/components/commerce/admin-order-list.tsx",
    "src/components/learning/admin-course-list.tsx",
    "src/app/admin/learning/enrollments/page.tsx",
    "src/components/finance/department-payment-workspace.tsx",
    "src/app/admin/website/blog/page.tsx",
    "src/app/super-admin/administration/admins/page.tsx",
    "src/app/super-admin/administration/users/page.tsx",
    "src/app/admin/finance/page.tsx",
    "src/app/admin/finance/billing/page.tsx",
    "src/app/admin/finance/expenses/page.tsx",
    "src/app/admin/finance/payouts/page.tsx",
    "src/app/admin/finance/refunds/page.tsx",
    "src/app/admin/finance/transactions/page.tsx",
    "src/app/admin/finance/audit/page.tsx",
    "src/app/admin/analytics/page.tsx",
    "src/app/admin/reports/page.tsx",
    "src/app/admin/healthcare/departments/page.tsx",
    "src/app/admin/healthcare/finance/page.tsx",
    "src/app/admin/healthcare/patients/history/page.tsx",
    "src/app/admin/healthcare/patients/records/page.tsx",
    "src/app/admin/healthcare/prescriptions/compare/page.tsx",
    "src/app/admin/healthcare/programs/page.tsx",
    "src/app/admin/learning/page.tsx",
    "src/app/admin/learning/certificates/page.tsx",
    "src/app/admin/learning/reports/page.tsx",
    "src/app/admin/learning/reviews/page.tsx",
    "src/app/admin/commerce/products/inventory/page.tsx",
    "src/app/admin/commerce/orders/returns/page.tsx",
    "src/app/admin/website/page.tsx",
    "src/app/admin/website/blog/categories/page.tsx",
    "src/app/admin/website/blog/tags/page.tsx",
    "src/app/admin/messages/page.tsx",
    "src/app/admin/audit/page.tsx",
    "src/app/admin/operations/backups/page.tsx",
    "src/components/navigation/navigation-visibility-table.tsx",
    "src/app/super-admin/page.tsx",
    "src/app/super-admin/audit/page.tsx",
    "src/app/super-admin/backup/page.tsx",
    "src/app/super-admin/security/page.tsx",
    "src/app/super-admin/departments/blog/page.tsx",
    "src/app/super-admin/departments/commerce/page.tsx",
    "src/app/super-admin/departments/healthcare/page.tsx",
    "src/app/super-admin/departments/learning/page.tsx",
    "src/components/super-admin/super-admin-settings-workspace.tsx",
    "src/app/dashboard/page.tsx",
    "src/app/dashboard/payments/page.tsx",
    "src/app/dashboard/healthcare/prescriptions/page.tsx",
    "src/components/healthcare/health-records-interactive.tsx",
  ];

  for (const file of convertedTableFiles) {
    const content = read(file);
    assert.match(content, /@\/components\/ui\/table/, `Expected shadcn Table import in ${file}`);
    assert.doesNotMatch(content, /<table\b/, `Expected no raw <table> tag in ${file}`);
  }
});

function stripMediaPrintBlocks(css: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const idx = css.indexOf("@media print", i);
    if (idx === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, idx);
    const open = css.indexOf("{", idx);
    if (open === -1) break;
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    i = j;
  }
  return out;
}

test("Phase 1 migrated Shared Core UI classes are removed from non-print globals.css and implemented with Tailwind", () => {
  const globalsCss = read("src/app/globals.css");
  const nonPrintCss = stripMediaPrintBlocks(globalsCss);
  for (const removedSelector of [
    /\.icon-button\b/,
    /\.panel-sidebar\b/,
    /\.panel-topbar\b/,
    /\.workspace-search\b/,
    /\.public-mobile-drawer\b/,
    /\.theme-toggle-button\b/,
  ]) {
    assert.doesNotMatch(
      nonPrintCss,
      removedSelector,
      `Expected migrated Phase 1 selector ${removedSelector} to be deleted from non-print globals.css`,
    );
  }

  const panelShell = read("src/components/layout/panel-shell.tsx");
  assert.match(panelShell, /bg-card\/95/);
  assert.doesNotMatch(panelShell, /className="panel-topbar"/);
  assert.doesNotMatch(panelShell, /className="panel-app/);

  const sidebar = read("src/components/ui/sidebar.tsx");
  assert.match(sidebar, /bg-zinc-950/);
  assert.doesNotMatch(sidebar, /panel-sidebar/);
});

test("Phase 2 migrated Public Site classes are removed from non-print globals.css and implemented with Tailwind", () => {
  const globalsCss = read("src/app/globals.css");
  const nonPrintCss = stripMediaPrintBlocks(globalsCss);
  for (const removedSelector of [
    /\.public-header\b/,
    /\.public-footer\b/,
    /\.cms-hero\b/,
    /\.blog-card\b/,
    /\.commerce-cart-layout\b/,
    /\.commerce-order-success-page\b/,
    /\.learning-store-card\b/,
  ]) {
    assert.doesNotMatch(
      nonPrintCss,
      removedSelector,
      `Expected migrated Phase 2 selector ${removedSelector} to be deleted from non-print globals.css`,
    );
  }

  const publicShell = read("src/components/layout/public-shell.tsx");
  assert.doesNotMatch(publicShell, /public-header-v20/);
  assert.doesNotMatch(publicShell, /public-footer-grid/);
  assert.match(publicShell, /sticky top-0 z-40/);

  const renderer = read("src/components/cms/public-page-renderer.tsx");
  assert.doesNotMatch(renderer, /cms-hero-grid/);
  assert.match(renderer, /HERO_TONE_BG/);
});

test("Phase 3 migrated Member Dashboard and Auth classes are removed from non-print globals.css", () => {
  const globalsCss = read("src/app/globals.css");
  const nonPrintCss = stripMediaPrintBlocks(globalsCss);
  for (const removedSelector of [
    /\.member-hero-banner\b/,
    /\.member-kpi-grid\b/,
    /\.unified-notification-list\b/,
    /\.unified-saved-grid\b/,
    /\.auth-brand-panel\b/,
    /\.auth-card\b/,
    /\.auth-demo-box\b/,
    /\.session-list\b/,
  ]) {
    assert.doesNotMatch(
      nonPrintCss,
      removedSelector,
      `Expected migrated Phase 3 selector ${removedSelector} to be deleted from non-print globals.css`,
    );
  }

  const demoLogin = read("src/components/auth/demo-login-panel.tsx");
  assert.match(demoLogin, /closest\("\[data-auth-card\]"\)/);
  assert.doesNotMatch(demoLogin, /closest\("\.auth-card"\)/);
});
