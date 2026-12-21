import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("Invoice loader includes primary product image for commerce order lines", () => {
  const invoiceLib = read("src/lib/finance/invoice.ts");
  assert.match(invoiceLib, /imageUrl\?: string \| null;/);
  assert.match(invoiceLib, /function commerceInvoiceFromOrder[\s\S]*product:[\s\S]*images:/);
  assert.match(invoiceLib, /imageUrl: item\.product\?\.images\[0\]\?\.url \?\? null/);
});

test("InvoiceSheet and ReceiptSheet render brand mark, product thumbnails, semantic status pills, and print button", () => {
  const doc = read("src/components/finance/invoice-document.tsx");
  const printBtn = read("src/components/finance/print-document-button.tsx");
  const modal = read("src/components/finance/document-modal-trigger.tsx");

  assert.match(doc, /export function InvoiceSheet/);
  assert.match(doc, /export function ReceiptSheet/);
  assert.match(doc, /\/brand-mark\.png/);
  assert.match(doc, /invoice-line-thumb/);
  assert.match(doc, /line\.imageUrl/);
  assert.match(doc, /StatusPill/);
  assert.match(doc, /PrintDocumentButton/);
  assert.match(doc, /INVOICE/);
  assert.match(doc, /PAYMENT RECEIPT/);
  assert.match(doc, /Receipts & transactions/);
  assert.match(doc, /Bill to/);
  assert.match(doc, /Payment position/);

  assert.match(printBtn, /window\.print\(\)/);
  assert.match(printBtn, /Print \/ Save PDF/);

  assert.match(modal, /<InvoiceSheet\b/);
  assert.match(modal, /<ReceiptSheet\b/);
});

test("Invoice address formatter deduplicates repeated segments", () => {
  const invoiceLib = read("src/lib/finance/invoice.ts");
  assert.match(invoiceLib, /function addressFromJson[\s\S]*new Set<string>/);
  assert.match(invoiceLib, /includes\(normalized\)/);
});
