import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.19 desktop navigation exposes the current page with aria-current and active styling", () => {
  const nav = read("src/components/layout/public-desktop-nav.tsx");

  assert.match(nav, /usePathname/);
  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(nav, /bg-emerald-50 px-2\.5 py-1\.5 text-\[13px\] font-semibold text-\[#0e5849\]/);
});

test("V11.20 uses one compact premium header with centered navigation and right-side utilities", () => {
  const shell = read("src/components/layout/public-shell.tsx");

  assert.match(shell, /max-w-\[1440px\] items-center justify-between/);
  assert.match(shell, /hidden min-w-0 flex-1 items-center justify-center xl:flex/);
  assert.match(shell, /flex shrink-0 items-center/);
  assert.match(shell, /<PreferencesMenu/);
  assert.match(shell, /h-16/);
});

test("V11.19 shortens Bengali Home and About hero copy without changing English CMS copy", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(renderer, /"চিকিৎসা, শেখা, সুস্থতা—একসাথে।"/);
  assert.match(renderer, /"ডাক্তার, কোর্স ও প্রয়োজনীয় পণ্য—এক অ্যাকাউন্টে।"/);
  assert.match(renderer, /"বিশ্বস্ত যত্ন, সহজ অভিজ্ঞতা।"/);
  assert.match(renderer, /"ডাক্তার-নির্দেশিত সেবা, শেখা ও সুস্থতার পণ্য।"/);
  assert.match(renderer, /: localizedTitle/);
  assert.match(renderer, /: localizedDescription/);
});

test("V11.19 removes the replaced illustration assets from the active renderer", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.doesNotMatch(renderer, /holy-life-home-care\.svg/);
  assert.doesNotMatch(renderer, /holy-life-about-team\.svg/);
});
