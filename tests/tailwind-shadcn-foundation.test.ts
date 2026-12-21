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
