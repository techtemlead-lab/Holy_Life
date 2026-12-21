import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.67 renders courses with the same product-grid purchase language as the shop", () => {
  const page = read("src/app/courses/page.tsx");
  const card = read("src/components/learning/course-card.tsx");

  assert.match(page, /commerce-product-grid learning-store-grid/);
  assert.doesNotMatch(page, /learning-course-grid-single/);
  assert.doesNotMatch(page, /learning-coming-card/);

  assert.match(card, /commerce-product-card learning-store-card/);
  assert.match(card, /commerce-product-media learning-store-media/);
  assert.match(card, /commerce-product-copy learning-store-copy/);
  assert.match(card, /learning\.buyCourse/);
  assert.match(card, /learning-store-price/);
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
  const css = read("src/app/globals.css");

  assert.match(dictionary, /"learning\.buyCourse": "Buy course"/);
  assert.match(dictionary, /"learning\.buyCourse": "কোর্স কিনুন"/);
  assert.match(dictionary, /"learning\.signInBuy": "Sign in to buy"/);
  assert.match(dictionary, /"learning\.signInBuy": "কিনতে সাইন ইন করুন"/);

  assert.match(css, /\.learning-store-grid/);
  assert.match(css, /\.learning-store-card/);
  assert.match(css, /\.learning-store-buy/);
});
