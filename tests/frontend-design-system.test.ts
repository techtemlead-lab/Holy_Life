import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("root bootstraps locale and light/dark/system preference before hydration", () => {
  const layout = read("src/app/layout.tsx");
  const config = read("src/lib/i18n/config.ts");
  const preferences = read("src/components/ui/preferences-menu.tsx");

  assert.match(layout, /data-theme-preference=\{(?:themePreference|effectivePreference)\}/);
  assert.match(layout, /dangerouslySetInnerHTML/);
  assert.match(layout, /prefers-color-scheme: dark/);
  assert.match(config, /export type Locale = "bn" \| "en"/);
  assert.match(config, /export type ThemePreference = "light" \| "dark" \| "system"/);
  assert.match(preferences, /THEME_STORAGE_KEY/);
  assert.match(preferences, /LOCALE_STORAGE_KEY/);
  assert.match(preferences, /themePreference === "system"/);
  assert.doesNotMatch(preferences, /media\.addEventListener\("change"/);
});

test("bilingual UI is centralized and default CMS content is translated safely", () => {
  const dictionary = read("src/lib/i18n/dictionary.ts");
  const defaults = read("src/lib/i18n/default-cms.ts");
  const publicRenderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(dictionary, /const en = \{/);
  assert.match(dictionary, /const bn: Record<keyof typeof en, string> = \{/);
  assert.match(dictionary, /"home\.quickTitle": "আজ আপনি কী করতে চান\?"/);
  assert.match(defaults, /authorized editor enters in the CMS is preserved verbatim/);
  assert.match(publicRenderer, /localizeDefaultCmsText/);
});

test("public heroes are context-aware instead of repeating one generic glass panel", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(renderer, /type HeroVisualVariant = "health" \| "doctors" \| "appointment" \| "learning" \| "commerce" \| "about"/);
  assert.match(renderer, /HERO_VISUAL_ACCENT\[variant\]/);
  assert.doesNotMatch(renderer, /Care, learn, and live healthier/);
});

test("mobile public navigation is truly off canvas and page-level horizontal overflow is blocked", () => {
  const css = read("src/app/globals.css");
  const menu = read("src/components/layout/public-mobile-menu.tsx");

  assert.match(css, /html,\s*\nbody \{[\s\S]*overflow-x: clip/);
  assert.match(menu, /fixed inset-y-0 right-0/);
  assert.match(menu, /pointer-events-none translate-x-full/);
  assert.match(menu, /translate-x-0/);
  assert.match(menu, /inert=\{!open \? true : undefined\}/);
  assert.match(menu, /document\.documentElement\.style\.overflowY = "hidden"/);
});

test("doctor cards cannot overlap action buttons and the course catalog keeps the shop-style purchasable grid", () => {
  const courses = read("src/app/courses/page.tsx");
  const courseCard = read("src/components/learning/course-card.tsx");

  assert.match(courses, /grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3/);
  assert.doesNotMatch(courses, /learning-course-grid-single/);
  assert.doesNotMatch(courses, /learning-coming-card/);
  assert.match(courseCard, /rounded-\[22px\] border border-\[#E5E1D6\] bg-white p-5/);
});

test("dark mode uses semantic layered surfaces across public, auth, panels, tables and forms", () => {
  const css = read("src/app/globals.css");
  const publicShell = read("src/components/layout/public-shell.tsx");

  assert.match(css, /--hl-background: #0b1417/);
  assert.match(css, /--hl-surface: #121c20/);
  assert.match(css, /--hl-surface-raised: #182428/);
  assert.match(publicShell, /bg-background text-foreground/);
  const authShell = read("src/components/auth/auth-shell.tsx");
  assert.match(authShell, /bg-card/);
  assert.match(css, /html\[data-theme="dark"\] :is\(\.data-table,\.simple-table\) th/);
  assert.match(css, /html\[data-theme="dark"\] :is\(input,select,textarea\)/);
});

test("Bangla and English share identical typography sizing and spacing rules", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /--font-sans-stack:\s*var\(--font-sans-ui\),\s*var\(--font-bengali\)/);
  assert.match(css, /body\s*\{[\s\S]*?font-family:\s*var\(--font-sans-stack\);/);
  assert.match(css, /body,\s*\nbutton,\s*\ninput,\s*\nselect,\s*\ntextarea \{\s*\n  font: inherit;/);
  assert.doesNotMatch(css, /html\[lang\^="bn"\]/);
  assert.doesNotMatch(css, /line-height: 1\.68/);
  assert.match(css, /@media \(max-width: 480px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(max-width: 1180px\)/);
});

test("frontend shell avoids lint-unsafe render/effect patterns", () => {
  const menu = read("src/components/layout/public-mobile-menu.tsx");
  const layout = read("src/app/layout.tsx");

  assert.doesNotMatch(menu, /useEffect\(\(\) => close\(\), \[pathname\]\)/);
  assert.match(menu, /const \[openPath, setOpenPath\] = useState<string \| null>\(null\)/);
  assert.match(menu, /const open = openPath === pathname/);
  assert.match(menu, /setOpenPath\(\(current\) => \(current === pathname \? null : pathname\)\)/);
  assert.doesNotMatch(layout, /catch \(_\)/);
  assert.match(layout, /catch \{\}/);
});


test("public desktop header uses a centered Tailwind navigation bar", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const nav = read("src/components/layout/public-desktop-nav.tsx");
  const dictionary = read("src/lib/i18n/dictionary.ts");

  assert.match(shell, /max-w-\[1440px\] items-center justify-between/);
  assert.match(shell, /hidden min-w-0 flex-1 items-center justify-center xl:flex/);
  assert.match(shell, /flex shrink-0 items-center/);
  assert.match(nav, /bg-emerald-50 px-2\.5 py-1\.5 text-\[13px\] font-semibold text-\[#0e5849\]/);
  assert.match(dictionary, /"public\.createAccount": "অ্যাকাউন্ট তৈরি"/);
  assert.match(dictionary, /"appointment\.createAccount": "অ্যাকাউন্ট তৈরি"/);
});
