import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.21 uses the supplied high-resolution picture logo and PNG favicon", () => {
  const brand = read("src/components/brand/holy-life-brand.tsx");
  const layout = read("src/app/layout.tsx");
  const manifest = read("src/app/manifest.ts");

  assert.match(brand, /\/holy-life-logo-hd\.png/);
  assert.match(layout, /brand-mark\.png/);
  assert.match(manifest, /sizes: "512x512"/);
  assert.ok(statSync("public/holy-life-logo-hd.png").size > 50_000);
  assert.ok(statSync("public/brand-mark.png").size > 5_000);
});

test("V11.21 removes the System appearance choice and uses one icon-only light-dark toggle", () => {
  const preferences = read("src/components/ui/preferences-menu.tsx");

  assert.match(preferences, /aria-label=\{themeToggleLabel\}/);
  assert.match(preferences, /toggleTheme/);
  assert.match(preferences, /inline-flex dark:hidden/);
  assert.match(preferences, /hidden dark:inline-flex/);
  assert.match(preferences, /themePreference === "system"/);
  assert.doesNotMatch(preferences, /aria-haspopup="menu"/);
  assert.doesNotMatch(preferences, /theme-selector-menu/);
  assert.doesNotMatch(preferences, /\["light", "dark", "system"\]/);
});

test("V11.21 shortens the public account label to reclaim header space", () => {
  const dictionary = read("src/lib/i18n/dictionary.ts");

  assert.match(dictionary, /"public\.myAccount": "Account"/);
  assert.match(dictionary, /"public\.myAccount": "অ্যাকাউন্ট"/);
  assert.doesNotMatch(dictionary, /"public\.myAccount": "My account"/);
  assert.doesNotMatch(dictionary, /"public\.myAccount": "আমার অ্যাকাউন্ট"/);
});


test("V11.21.1 normalizes a legacy System preference without synchronous React state updates inside the effect", () => {
  const preferences = read("src/components/ui/preferences-menu.tsx");

  assert.match(preferences, /if \(themePreference === "system"\) \{/);
  assert.match(preferences, /window\.localStorage\.setItem\(THEME_STORAGE_KEY, resolved\)/);
  assert.match(preferences, /writePreferenceCookie\(THEME_COOKIE, resolved\)/);
  assert.doesNotMatch(preferences, /if \(themePreference === "system"\) \{[\s\S]*setThemePreference\(resolved\)/);
});
