import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

const page = read("src/app/admin/finance/payments/page.tsx");
const queries = read("src/lib/finance/queries.ts");
const css = read("src/app/globals.css");

test("V11.47 paginates payment verification instead of rendering the historical account backlog at once", () => {
  assert.match(page, /const PAGE_SIZE = 20/);
  assert.match(page, /skip: \(currentPage - 1\) \* PAGE_SIZE/);
  assert.match(page, /take: PAGE_SIZE \+ 1/);
  assert.match(page, /const hasNextPage = accountBatch\.length > PAGE_SIZE/);
  assert.match(page, /aria-label="Payment account pages"/);
  assert.match(page, /paymentPageHref\(pageFilters, currentPage \+ 1\)/);
});

test("V11.47 keeps account balances and pending submissions visible while collapsing manual actions", () => {
  assert.match(page, /className="finance-account-card"/);
  assert.match(page, /className="finance-balance-grid"/);
  assert.match(page, /Pending user submissions/);
  assert.match(page, /<details className="finance-account-operations">/);
  assert.match(page, /Payment & refund actions/);
  assert.match(page, /Open only when you need to record a verified payment or refund\./);
  assert.match(page, /Record verified payment/);
  assert.match(page, /Record refund/);
});

test("V11.47 adds bounded server-side offset support without changing finance account filtering semantics", () => {
  assert.match(queries, /take\?: number;\s*skip\?: number;/);
  assert.match(queries, /skip: Math\.max\(0, input\?\.skip \?\? 0\)/);
  assert.match(queries, /take: Math\.min\(500, Math\.max\(1, input\?\.take \?\? 150\)\)/);
  assert.match(queries, /referenceCode: \{ contains: search, mode: "insensitive" \}/);
  assert.match(queries, /orderBy: \{ updatedAt: "desc" \}/);
});

test("V11.47 scopes compact finance cards, disclosure actions and responsive pagination", () => {
  assert.match(css, /V11\.47 - compact, paginated finance payment verification workspace/);
  assert.match(css, /\.finance-payment-page \.finance-account-list\s*\{[\s\S]*gap: 12px/);
  assert.match(css, /\.finance-account-operations > summary\s*\{[\s\S]*min-height: 50px/);
  assert.match(css, /\.finance-payment-page \.finance-account-operations \.finance-admin-actions\s*\{[\s\S]*margin-top: 0/);
  assert.match(css, /\.finance-pagination\s*\{[\s\S]*justify-content: space-between/);
  assert.match(css, /@media \(max-width: 620px\)[\s\S]*\.finance-payment-page \.finance-balance-grid\s*\{[\s\S]*grid-template-columns: 1fr/);
});
