import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.51 adds bKash as a first-class gateway provider without removing SSLCOMMERZ", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260909164500_v11_51_bkash_online_gateway/migration.sql");
  assert.match(schema, /enum PaymentGatewayProvider \{[\s\S]*SSLCOMMERZ[\s\S]*BKASH/);
  assert.match(schema, /providerPaymentId\s+String\?\s+@unique/);
  assert.match(migration, /ADD VALUE IF NOT EXISTS 'BKASH'/);
  assert.match(migration, /ADD COLUMN "providerPaymentId" TEXT/);
});

test("V11.51 implements bKash grant, refresh, create, execute and query APIs", () => {
  const source = read("src/lib/payments/gateway/bkash.ts");
  assert.match(source, /tokenized\/checkout\/token\/\$\{kind\}/);
  assert.match(source, /requestToken\("grant"\)/);
  assert.match(source, /requestToken\("refresh", cachedToken\.refreshToken\)/);
  assert.match(source, /tokenized\/checkout\/create/);
  assert.match(source, /tokenized\/checkout\/execute/);
  assert.match(source, /tokenized\/checkout\/payment\/status/);
  assert.match(source, /mode: "0011"/);
  assert.match(source, /merchantInvoiceNumber/);
  assert.match(source, /payerReference/);
});

test("V11.51 keeps bKash tokens ephemeral and restricts provider URLs", () => {
  const source = read("src/lib/payments/gateway/bkash.ts");
  const config = read("src/lib/payments/gateway/config.ts");
  assert.match(source, /let cachedToken: CachedToken \| null = null/);
  assert.match(source, /cachedToken\.expiresAt > Date\.now\(\) \+ 60_000/);
  assert.match(config, /official bKash host/);
  assert.match(config, /parsed\.protocol !== "https:"/);
  assert.doesNotMatch(source, /db\./);
});

test("V11.51 validates provider evidence before crediting the finance ledger", () => {
  const source = read("src/lib/payments/gateway/service.ts");
  assert.match(source, /function bkashEvidenceIssue/);
  assert.match(source, /BKASH_PAYMENT_ID_MISMATCH/);
  assert.match(source, /BKASH_INVOICE_MISMATCH/);
  assert.match(source, /BKASH_PAYER_REFERENCE_MISMATCH/);
  assert.match(source, /CURRENCY_MISMATCH/);
  assert.match(source, /AMOUNT_MISMATCH/);
  assert.match(source, /recordVerifiedGatewayPaymentInTransaction/);
  assert.match(source, /note: `BKASH \$\{attempt\.providerPaymentId\}`/);
});

test("V11.51 success callback executes server-side while failure and cancel cannot credit", () => {
  const callback = read("src/app/api/payments/gateway/bkash/callback/route.ts");
  assert.match(callback, /status === "success"/);
  assert.match(callback, /executeAndApplyBkash\(paymentId\)/);
  assert.match(callback, /markBkashGatewayAttemptTerminal/);
  assert.match(callback, /status: "FAILED"/);
  assert.match(callback, /status: "CANCELLED"/);
  assert.doesNotMatch(callback, /recordVerifiedGatewayPaymentInTransaction/);
});

test("V11.51 exposes provider choice in unified member payments and commerce checkout", () => {
  const payments = read("src/app/dashboard/payments/page.tsx");
  const checkoutFields = read("src/components/commerce/checkout-payment-fields.tsx");
  const checkoutRoute = read("src/app/api/commerce/checkout/route.ts");
  assert.match(payments, /availablePaymentGatewayProviders/);
  assert.match(payments, /api\/payments\/gateway\/initiate/);
  assert.match(payments, /provider === "BKASH" \? "bKash" : "SSLCOMMERZ"/);
  assert.match(checkoutFields, /name="gatewayProvider"/);
  assert.match(checkoutRoute, /paymentGatewayProviderAvailable\(gatewayProvider\)/);
  assert.match(checkoutRoute, /provider: gatewayProvider \?\? "SSLCOMMERZ"/);
});

test("V11.51 reconciliation and admin revalidation dispatch by provider", () => {
  const source = read("src/lib/payments/gateway/service.ts");
  assert.match(source, /if \(attempt\.provider === "BKASH"\)/);
  assert.match(source, /queryBkashPayment\(attempt\.providerPaymentId\)/);
  assert.match(source, /querySslCommerzTransaction\(attempt\.providerTransactionId\)/);
  assert.match(source, /provider: \{ in: providers \}/);
});

test("V11.51 ships safe bKash production configuration without credentials", () => {
  const env = read(".env.production.example");
  const compose = read("compose.production.yml");
  const setup = read("setup/CONFIGURE_BKASH_WINDOWS.ps1");
  assert.match(env, /BKASH_ENVIRONMENT=sandbox/);
  assert.match(env, /BKASH_APP_KEY=\r?\nBKASH_APP_SECRET=\r?\nBKASH_USERNAME=\r?\nBKASH_PASSWORD=/);
  assert.match(compose, /BKASH_APP_SECRET: \$\{BKASH_APP_SECRET:-\}/);
  assert.match(setup, /Read-Host "bKash App Secret" -AsSecureString/);
  assert.match(setup, /PAYMENT_GATEWAY_MODE = "both"/);
});
