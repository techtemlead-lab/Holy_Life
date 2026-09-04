import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const orderPage = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
const css = fs.readFileSync("src/app/globals.css", "utf8");

test("V11.41 scopes the order item, timeline, refund and delivery cards explicitly", () => {
  assert.match(orderPage, /commerce-order-items-card/);
  assert.match(orderPage, /commerce-order-timeline-card/);
  assert.match(orderPage, /commerce-order-refunds-card/);
  assert.match(orderPage, /commerce-order-delivery-section/);
});

test("V11.41 gives the order timeline a real horizontal inset", () => {
  assert.match(css, /Holy Life V11\.41 - order operations layout \+ connected timeline polish/);
  assert.match(css, /--timeline-side-inset: 24px/);
  assert.match(css, /padding: 10px var\(--timeline-side-inset\) 14px/);
});

test("V11.41 renders one continuous timeline rail and removes the legacy marker tail", () => {
  assert.match(css, /\.commerce-order-timeline-list::before/);
  assert.match(css, /color-mix\(in srgb, var\(--primary\) 32%, var\(--border\)\)/);
  assert.match(css, /\.commerce-order-timeline-marker::after[\s\S]*display: none/);
  assert.match(css, /\.commerce-order-timeline-list:has\(> li:only-child\)::before/);
});

test("V11.41 compacts the operations rail to reduce dead vertical space", () => {
  assert.match(css, /\.commerce-order-operations-card[\s\S]*gap: 12px[\s\S]*padding: 18px/);
  assert.match(css, /\.commerce-order-summary :is\(input, select\)[\s\S]*min-height: 42px/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) minmax\(350px, 390px\)/);
});

test("V11.41 preserves responsive order detail behavior", () => {
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.commerce-order-workspace[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*--timeline-side-inset: 18px/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*--timeline-side-inset: 16px/);
});
