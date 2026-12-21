import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("Customer order queries include product images, category, brand, and shipping method", () => {
  const queries = read("src/lib/commerce/queries.ts");

  assert.match(queries, /export async function listCustomerOrders[\s\S]*shippingMethod:/);
  assert.match(queries, /export async function listCustomerOrders[\s\S]*images:/);
  assert.match(queries, /export async function listCustomerOrders[\s\S]*category:/);
  assert.match(queries, /export async function listCustomerOrders[\s\S]*brand:/);

  assert.match(queries, /export async function getCustomerOrder[\s\S]*shippingMethod:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*coupon:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*images:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*category:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*brand:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*variant:/);
  assert.match(queries, /export async function getCustomerOrder[\s\S]*reviews:/);
});

test("Member shopping orders list shows product images, details, payment status, and keeps MemberStatStrip without TabBar", () => {
  const orderList = read("src/components/commerce/order-list.tsx");

  assert.match(orderList, /<MemberStatStrip\b/);
  assert.doesNotMatch(orderList, /\bTabBar\b/);
  assert.match(orderList, /<img\b/);
  assert.match(orderList, /item\.product\?\.images/);
  assert.match(orderList, /item\.product\?\.shortDescription/);
  assert.match(orderList, /order\.paymentStatus/);
  assert.match(orderList, /\/dashboard\/shopping\/orders\/detail\?code=/);
  assert.match(orderList, /\/dashboard\/shopping\/orders\/invoice\?code=/);
  assert.match(orderList, /\/shop\/\$\{primarySlug\}/);
});

test("Member shopping order detail page displays product photos, details, stepper, shipping info, timeline, and invoice link", () => {
  const detail = read("src/app/dashboard/shopping/orders/detail/page.tsx");

  assert.match(detail, /<img\b/);
  assert.match(detail, /product\?\.images/);
  assert.match(detail, /product\?\.shortDescription/);
  assert.match(detail, /\/shop\/\$\{product\.slug\}/);
  assert.match(detail, /item\.variantName/);
  assert.match(detail, /item\.sku/);
  assert.match(detail, /PROGRESS_STEPS/);
  assert.match(detail, /Order timeline/);
  assert.match(detail, /Delivery & shipping/);
  assert.match(detail, /DocumentModalTrigger/);
  assert.match(detail, /shopping\/orders\/invoice\?code=/);
  assert.match(detail, /\/dashboard\/payments\?pay=/);
});
