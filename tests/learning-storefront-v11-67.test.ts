import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.67 renders courses with the same product-grid purchase language as the shop", () => {
  const page = read("src/app/courses/page.tsx");
  const card = read("src/components/learning/course-card.tsx");

  assert.match(page, /grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3/);
  assert.doesNotMatch(page, /learning-course-grid-single/);
  assert.doesNotMatch(page, /learning-coming-card/);

  assert.match(card, /rounded-\[22px\] border border-\[#E5E1D6\] bg-white p-5/);
  assert.match(card, /aspect-\[16\/10\] w-full overflow-hidden/);
  assert.match(card, /learning\.buyCourse/);
  assert.match(card, /formatMoney/);
});

test("V11.67 keeps paid purchase wording connected to the existing V11.66 payment flow", () => {
  const detail = read("src/app/courses/[slug]/page.tsx");
  const enroll = read("src/app/api/learning/enroll/route.ts");

  assert.match(detail, /learning\.buyCourse/);
  assert.doesNotMatch(detail, /learning\.signInBuy/);
  assert.match(detail, /action="\/api\/learning\/enroll"/);
  assert.match(detail, /Complete payment/);
  assert.match(enroll, /reconcilePaymentAccountForReference/);
  assert.match(enroll, /domain: "LEARNING"/);
});

test("V11.67 keeps bilingual purchase labels and responsive shop-style cards", () => {
  const dictionary = read("src/lib/i18n/dictionary.ts");
  const card = read("src/components/learning/course-card.tsx");
  const page = read("src/app/courses/page.tsx");

  assert.match(dictionary, /"learning\.buyCourse": "Buy course"/);
  assert.match(dictionary, /"learning\.buyCourse": "কোর্স কিনুন"/);
  assert.match(dictionary, /"learning\.signInBuy": "Sign in to buy"/);
  assert.match(dictionary, /"learning\.signInBuy": "কিনতে সাইন ইন করুন"/);

  assert.match(page, /grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3/);
  assert.match(card, /flex h-full flex-col justify-between/);
  assert.match(card, /bg-\[#0E5849\]/);
});
