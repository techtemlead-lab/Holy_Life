import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.68 English dictionary contains no stray Bangla copy on auth, appointment, learning, or checkout labels", () => {
  const dictionary = read("src/lib/i18n/dictionary.ts");
  const enMatch = dictionary.match(/const en = \{([\s\S]*?)\n\} as const;/);
  assert.ok(enMatch, "Expected `const en = { ... } as const;` block in dictionary.ts");

  const enBlock = enMatch[1];
  const nonCommonBanglaLines = enBlock
    .split(/\r?\n/)
    .filter((line) => /[\u0980-\u09FF]/.test(line) && !line.includes('"common.bangla"'));

  assert.deepEqual(
    nonCommonBanglaLines,
    [],
    `Unexpected Bangla characters in English dictionary:\n${nonCommonBanglaLines.join("\n")}`,
  );
});

test("V11.68 public pages avoid duplicating the '| Holy Life' brand suffix and humanize signed-out alert", () => {
  for (const path of [
    "src/app/our-expertise/page.tsx",
    "src/app/shop/page.tsx",
    "src/app/courses/page.tsx",
  ]) {
    const source = read(path);
    assert.doesNotMatch(source, /title:\s*"[^"]*\|\s*Holy Life"/);
  }

  const loginPage = read("src/app/login/page.tsx");
  assert.match(loginPage, /params\.success === "signed-out"/);
  assert.match(loginPage, /You have been signed out\./);
});

test("V11.68 UI/UX polish layer resolves typography, header, auth contrast, card alignment, and padding defects", () => {
  const css = read("src/app/globals.css");
  const startMarker = "/* === V11.68 UI/UX, TYPOGRAPHY, SPACING & ALIGNMENT POLISH === */";
  const endMarker = "/* === END V11.68 UI/UX, TYPOGRAPHY, SPACING & ALIGNMENT POLISH === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.68 CSS start marker should exist");
  assert.ok(end > start, "V11.68 CSS end marker should follow start marker");

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /letter-spacing:\s*-0\.024em/);
  assert.match(scoped, /\.public-header-v20 \.public-primary-button[\s\S]*white-space:\s*nowrap/);
  assert.match(scoped, /\.auth-brand-panel \.public-brand[\s\S]*color:\s*#ffffff !important/);
  assert.match(scoped, /\.doctor-card[\s\S]*flex-direction:\s*column/);
  assert.match(scoped, /\.doctor-avatar-large[\s\S]*width:\s*72px;[\s\S]*height:\s*72px/);
  assert.match(scoped, /\.healthcare-auto-filter-many/);
  assert.match(scoped, /\.unified-profile-progress[\s\S]*padding:\s*16px 18px/);
  assert.match(scoped, /\.panel-content \.metric-label[\s\S]*white-space:\s*normal/);
  assert.match(scoped, /\.clinical-appointment-detail-page \.section-card-body[\s\S]*padding:\s*18px 20px 20px/);
  assert.match(scoped, /\.clinical-appointment-detail-page \.section-card-body > \.admin-form-stack[\s\S]*padding:\s*0/);
  assert.match(scoped, /\.clinical-appointment-detail-page \.clinical-operational-list > div[\s\S]*padding:\s*9px 0/);
});
