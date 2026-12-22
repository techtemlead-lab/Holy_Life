import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildPageWindow,
  computePaginationMeta,
  parsePageNumber,
} from "../src/lib/commerce/pagination";

const read = (path: string) => readFileSync(path, "utf8");

test("parsePageNumber normalizes valid and invalid page query inputs", () => {
  assert.equal(parsePageNumber(undefined), 1);
  assert.equal(parsePageNumber(null), 1);
  assert.equal(parsePageNumber(""), 1);
  assert.equal(parsePageNumber("0"), 1);
  assert.equal(parsePageNumber("-3"), 1);
  assert.equal(parsePageNumber("abc"), 1);
  assert.equal(parsePageNumber("2"), 2);
  assert.equal(parsePageNumber("12"), 12);
  assert.equal(parsePageNumber(3.9), 3);
});

test("computePaginationMeta clamps out-of-bounds pages and computes exact SQL skip/range", () => {
  const empty = computePaginationMeta({ totalItems: 0, page: 5, pageSize: 12 });
  assert.deepEqual(empty, {
    page: 1,
    pageSize: 12,
    totalItems: 0,
    totalPages: 1,
    skip: 0,
    startItem: 0,
    endItem: 0,
    hasPreviousPage: false,
    hasNextPage: false,
  });

  const middle = computePaginationMeta({ totalItems: 35, page: 2, pageSize: 12 });
  assert.deepEqual(middle, {
    page: 2,
    pageSize: 12,
    totalItems: 35,
    totalPages: 3,
    skip: 12,
    startItem: 13,
    endItem: 24,
    hasPreviousPage: true,
    hasNextPage: true,
  });

  const clamped = computePaginationMeta({ totalItems: 35, page: 99, pageSize: 12 });
  assert.equal(clamped.page, 3);
  assert.equal(clamped.skip, 24);
  assert.equal(clamped.startItem, 25);
  assert.equal(clamped.endItem, 35);
  assert.equal(clamped.hasNextPage, false);
});

test("buildPageWindow returns compact windowed page lists with ellipses", () => {
  assert.deepEqual(buildPageWindow(1, 3), [1, 2, 3]);
  assert.deepEqual(buildPageWindow(1, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(buildPageWindow(1, 10), [1, 2, "ellipsis", 10]);
  assert.deepEqual(buildPageWindow(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  assert.deepEqual(buildPageWindow(10, 10), [1, "ellipsis", 9, 10]);
});

test("public shop and admin product pages use real backend Prisma pagination", () => {
  const queries = read("src/lib/commerce/queries.ts");
  const shop = read("src/app/shop/page.tsx");
  const adminProducts = read("src/components/commerce/admin-product-list.tsx");

  assert.match(queries, /export async function listStoreProductsPaginated\(/);
  assert.match(queries, /export async function listAdminProductsPaginated\(/);
  assert.match(queries, /skip:\s*meta\.skip,\s*take:\s*meta\.pageSize/);
  assert.match(queries, /db\.product\.count\(\{ where \}\)/);

  assert.match(shop, /listStoreProductsPaginated\(/);
  assert.match(shop, /aria-label="Pagination"/);
  assert.match(shop, /page:\s*targetPage\s*>\s*1\s*\?\s*String\(targetPage\)\s*:\s*undefined/);

  assert.match(adminProducts, /listAdminProductsPaginated\(/);
  assert.match(adminProducts, /aria-label="Pagination"/);
  assert.doesNotMatch(adminProducts, /take:\s*250/);
});
