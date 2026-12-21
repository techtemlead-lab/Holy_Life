import assert from "node:assert/strict";
import fs from "node:fs";
import { before, test } from "node:test";
import {
  PAYMENT_GATEWAYS_CATALOG,
  getGatewaySpec,
  isSupportedGatewayProvider,
} from "../src/lib/payments/gateway/catalog";
import {
  isSupersededExternalGatewayTx,
  isUncompletedExternalGatewayTx,
} from "../src/lib/finance/status";

let encryptGatewaySecret: typeof import("../src/lib/payments/gateway/vault").encryptGatewaySecret;
let decryptGatewaySecret: typeof import("../src/lib/payments/gateway/vault").decryptGatewaySecret;
let maskGatewaySecret: typeof import("../src/lib/payments/gateway/vault").maskGatewaySecret;
let mergeStoredCredentials: typeof import("../src/lib/payments/gateway/vault").mergeStoredCredentials;
let buildGatewayCallbackUrls: typeof import("../src/lib/payments/gateway/vault").buildGatewayCallbackUrls;
let mergeActiveGatewayLists: typeof import("../src/lib/payments/gateway/runtime").mergeActiveGatewayLists;
let epsBaseOrigin: typeof import("../src/lib/payments/gateway/runtime").epsBaseOrigin;
let epsHmacHash: typeof import("../src/lib/payments/gateway/runtime").epsHmacHash;
let parseCallbackParams: typeof import("../src/lib/payments/gateway/runtime").parseCallbackParams;

before(async () => {
  process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:5432/test?schema=public";
  process.env.AUTH_SECRET ??= "holy-life-test-only-auth-secret-32-chars-minimum";
  const vault = await import("../src/lib/payments/gateway/vault");
  const runtime = await import("../src/lib/payments/gateway/runtime");
  encryptGatewaySecret = vault.encryptGatewaySecret;
  decryptGatewaySecret = vault.decryptGatewaySecret;
  maskGatewaySecret = vault.maskGatewaySecret;
  mergeStoredCredentials = vault.mergeStoredCredentials;
  buildGatewayCallbackUrls = vault.buildGatewayCallbackUrls;
  mergeActiveGatewayLists = runtime.mergeActiveGatewayLists;
  epsBaseOrigin = runtime.epsBaseOrigin;
  epsHmacHash = runtime.epsHmacHash;
  parseCallbackParams = runtime.parseCallbackParams;
});

function read(relPath: string): string {
  return fs.readFileSync(relPath, "utf8");
}

test("payment gateway catalog covers all 8 BD/MFS/International providers cleanly", () => {
  const providers = PAYMENT_GATEWAYS_CATALOG.map((item) => item.provider);
  assert.deepEqual(providers, [
    "sslcommerz",
    "bkash",
    "nagad",
    "aamarpay",
    "shurjopay",
    "eps",
    "uddoktapay",
    "stripe",
  ]);
  for (const id of providers) {
    assert.equal(isSupportedGatewayProvider(id), true);
    const spec = getGatewaySpec(id);
    assert.ok(spec);
    assert.ok(spec.fields.some((f) => f.required));
    assert.ok(spec.fields.some((f) => f.isSecret));
  }
  assert.equal(isSupportedGatewayProvider("unknown"), false);
});

test("vault AES-256-GCM encryption roundtrips secrets and preserves saved secrets when left blank", () => {
  const plain = "sk_test_holy_life_super_secret_9911";
  const encrypted = encryptGatewaySecret(plain);
  assert.ok(encrypted.startsWith("v1:"));
  assert.notEqual(encrypted, plain);
  assert.equal(decryptGatewaySecret(encrypted), plain);
  assert.equal(maskGatewaySecret(plain), "••••9911");

  const stripeSpec = getGatewaySpec("stripe")!;
  const initial = mergeStoredCredentials(stripeSpec, {
    publishable_key: "pk_test_123",
    secret_key: plain,
  });
  assert.equal(initial.publishable_key.value, "pk_test_123");
  assert.equal(initial.secret_key.encrypted, true);
  assert.equal(initial.secret_key.hint, "••••9911");

  // Submitting blank secret must retain the existing encrypted secret
  const updated = mergeStoredCredentials(
    stripeSpec,
    {
      publishable_key: "pk_test_updated",
      secret_key: "",
    },
    initial,
  );
  assert.equal(updated.publishable_key.value, "pk_test_updated");
  assert.equal(updated.secret_key.value, initial.secret_key.value);
  assert.equal(decryptGatewaySecret(updated.secret_key.value), plain);
});

test("callback and webhook URLs scope cleanly by platform vs doctor", () => {
  const origin = "https://holylife.example";
  const platBkash = buildGatewayCallbackUrls("bkash", { scope: "platform" }, origin);
  assert.equal(platBkash.webhook_url, `${origin}/api/payments/gateway/bkash/ipn`);
  assert.equal(platBkash.ipn_url, `${origin}/api/payments/gateway/bkash/callback`);

  const docSsl = buildGatewayCallbackUrls(
    "sslcommerz",
    { scope: "doctor", doctorProfileId: "doc_123" },
    origin,
  );
  assert.equal(docSsl.webhook_url, `${origin}/api/payments/gateway/sslcommerz/ipn?doctorId=doc_123`);
  assert.equal(docSsl.ipn_url, `${origin}/api/payments/gateway/sslcommerz/success`);

  const docStripe = buildGatewayCallbackUrls(
    "stripe",
    { scope: "doctor", doctorProfileId: "doc_123" },
    origin,
  );
  assert.equal(docStripe.webhook_url, `${origin}/api/payments/gateway/webhooks/stripe?doctorId=doc_123`);
  assert.equal(docStripe.ipn_url, `${origin}/api/payments/gateway/ipn/stripe?doctorId=doc_123`);
});

test("runtime gateway precedence orders default first, doctor over platform, and platform over env", () => {
  const merged = mergeActiveGatewayLists({
    doctorGateways: [
      {
        id: "doctor:bkash",
        provider: "bkash",
        displayName: "Dr. Rahman bKash",
        mode: "live",
        isActive: true,
        isDefault: false,
        isConfigured: true,
        currencies: ["BDT"],
        credentials: { app_key: "k" },
      },
      {
        id: "doctor:nagad",
        provider: "nagad",
        displayName: "Disabled Nagad",
        mode: "sandbox",
        isActive: false,
        isDefault: true,
        isConfigured: true,
        currencies: ["BDT"],
        credentials: {},
      },
    ],
    platformGateways: [
      {
        id: "platform:bkash",
        provider: "bkash",
        displayName: "Clinic bKash",
        mode: "sandbox",
        isActive: true,
        isDefault: false,
        isConfigured: true,
        currencies: ["BDT"],
        credentials: { app_key: "p" },
      },
      {
        id: "platform:stripe",
        provider: "stripe",
        displayName: "Clinic Stripe",
        mode: "sandbox",
        isActive: true,
        isDefault: true,
        isConfigured: true,
        currencies: ["USD", "BDT"],
        credentials: { secret_key: "sk_test_1" },
      },
    ],
    envProviders: ["SSLCOMMERZ", "BKASH"],
    sslEnvMode: "sandbox",
    bkashEnvMode: "sandbox",
  });

  // Stripe (default), Doctor bKash (doctor overrides platform & env), Env SSLCommerz (fallback)
  assert.deepEqual(
    merged.map((m) => ({ provider: m.provider, source: m.source, isDefault: m.isDefault })),
    [
      { provider: "stripe", source: "platform", isDefault: true },
      { provider: "bkash", source: "doctor", isDefault: false },
      { provider: "sslcommerz", source: "env", isDefault: false },
    ],
  );
  assert.equal(merged[1]?.name, "Dr. Rahman bKash");
});

test("dashboard routes, navigation, RBAC, webhooks, and checkouts are wired end-to-end", () => {
  const adminPage = read("src/app/admin/payment-gateways/page.tsx");
  const superAdminPage = read("src/app/super-admin/payment-gateways/page.tsx");
  const apiRoute = read("src/app/api/admin/payment-gateways/route.ts");
  const nav = read("src/config/navigation.ts");
  const rbacNav = read("src/lib/rbac/navigation.ts");
  const payModal = read("src/components/appointments/appointment-pay-modal.tsx");
  const checkoutFields = read("src/components/commerce/checkout-payment-fields.tsx");
  const initiateRoute = read("src/app/api/payments/gateway/initiate/route.ts");
  const webhookRoute = read("src/app/api/payments/gateway/webhooks/[provider]/route.ts");
  const ipnRoute = read("src/app/api/payments/gateway/ipn/[provider]/route.ts");

  assert.match(adminPage, /PaymentGatewaysWorkspace/);
  assert.match(superAdminPage, /PaymentGatewaysWorkspace/);
  assert.match(apiRoute, /resolvePaymentGatewayManagerAccess/);
  assert.match(apiRoute, /saveGatewayRecord/);
  assert.match(nav, /href: "\/admin\/payment-gateways"/);
  assert.match(nav, /href: "\/super-admin\/payment-gateways"/);
  assert.match(rbacNav, /\/admin\/payment-gateways/);
  assert.match(rbacNav, /healthcare\.doctors\.schedule\.manage/);
  assert.match(payModal, /activeGateways/);
  assert.match(checkoutFields, /activeGateways/);
  assert.match(checkoutFields, /name="gatewayProvider"/);
  assert.match(initiateRoute, /initiateExternalGatewayPayment/);
  assert.match(webhookRoute, /verifyAndSettleExternalWebhook/);
  assert.match(ipnRoute, /verifyAndSettleExternalWebhook/);
});

test("EPS gateway uses sandboxpgapi.eps.com.bd, computes SHA-512 base64 HMAC, and wires callback verification", () => {
  const catalogSrc = read("src/lib/payments/gateway/catalog.ts");
  const runtimeSrc = read("src/lib/payments/gateway/runtime.ts");
  const vaultSrc = read("src/lib/payments/gateway/vault.ts");
  const ipnRoute = read("src/app/api/payments/gateway/ipn/[provider]/route.ts");

  assert.equal(
    getGatewaySpec("eps")?.sandboxEndpoint,
    "https://sandboxpgapi.eps.com.bd/v1/EPSEngine/InitializeEPS",
  );
  assert.doesNotMatch(catalogSrc, /sandboxapi\.eps\.com\.bd/);
  assert.doesNotMatch(runtimeSrc, /sandboxapi\.eps\.com\.bd/);
  assert.doesNotMatch(vaultSrc, /sandboxapi\.eps\.com\.bd/);

  assert.equal(epsBaseOrigin("sandbox"), "https://sandboxpgapi.eps.com.bd");
  assert.equal(epsBaseOrigin("live"), "https://pgapi.eps.com.bd");

  const sig = epsHmacHash("user", "key");
  assert.ok(sig.length > 20);
  assert.equal(Buffer.from(sig, "base64").toString("base64"), sig);

  assert.match(runtimeSrc, /verifyEpsCallbackTransaction/);
  assert.match(ipnRoute, /verifyExternalGatewayCallback/);
  assert.match(ipnRoute, /rejectExternalPendingTransaction/);
});

test("uncompleted external gateway sessions do not block payment retries as manual pending verification", () => {
  const financeService = read("src/lib/finance/service.ts");
  const gatewayService = read("src/lib/payments/gateway/service.ts");
  const runtimeSrc = read("src/lib/payments/gateway/runtime.ts");
  const checkoutRoute = read("src/app/api/commerce/checkout/route.ts");

  assert.equal(
    isUncompletedExternalGatewayTx({
      method: "OTHER",
      transactionReference: "GW-EPS-13E876EC",
      note: "Initiated via EPS Payment (SANDBOX)",
    }),
    true,
  );
  assert.equal(
    isUncompletedExternalGatewayTx({
      method: "BKASH",
      transactionReference: "123ref312",
      note: "DDE",
    }),
    false,
  );
  assert.equal(
    isUncompletedExternalGatewayTx({
      method: "OTHER",
      transactionReference: "MANUAL-REF-1",
      note: "Initiated via bKash manual note",
    }),
    false,
  );
  assert.equal(
    isSupersededExternalGatewayTx({
      method: "OTHER",
      transactionReference: "GW-EPS-13E876EC",
      note: "Superseded by a new online payment session.",
    }),
    true,
  );

  assert.match(financeService, /isUncompletedExternalGatewayTx/);
  assert.match(gatewayService, /isUncompletedExternalGatewayTx/);
  assert.match(runtimeSrc, /Superseded by a new online payment session\./);
  assert.match(checkoutRoute, /url\.searchParams\.set\("pay", paymentAccount\.id\)/);
});

test("CSP permits HTTPS gateway redirects, callback parser handles second query string, and payments UI resets per row", () => {
  const nextCfg = read("next.config.ts");
  const runtimeSrc = read("src/lib/payments/gateway/runtime.ts");
  const vaultSrc = read("src/lib/payments/gateway/vault.ts");
  const ipnRoute = read("src/app/api/payments/gateway/ipn/[provider]/route.ts");
  const themeCss = read("src/app/shadcn-theme.css");
  const paymentsPage = read("src/app/dashboard/payments/page.tsx");

  assert.match(nextCfg, /"form-action 'self' https:"/);

  const parsed = parseCallbackParams(
    "https://holylife.local/api/payments/gateway/ipn/shurjopay?ref=GW-SP-123&outcome=success?order_id=NOK999",
  );
  assert.equal(parsed.get("ref"), "GW-SP-123");
  assert.equal(parsed.get("outcome"), "success");
  assert.equal(parsed.get("order_id"), "NOK999");

  assert.match(runtimeSrc, /export async function verifyExternalGatewayCallback/);
  assert.match(runtimeSrc, /input\.provider === "shurjopay"/);
  assert.match(runtimeSrc, /input\.provider === "stripe"/);
  assert.match(runtimeSrc, /input\.provider === "aamarpay"/);
  assert.match(runtimeSrc, /input\.provider === "uddoktapay"/);
  assert.match(vaultSrc, /provider === "shurjopay"/);
  assert.match(ipnRoute, /verifyExternalGatewayCallback/);
  assert.match(themeCss, /\.checkout-v2 \.commerce-manual-payment-fields\s*\{\s*display:\s*block;/);
  assert.match(paymentsPage, /key=\{selectedAccount\.id\}/);
  assert.match(paymentsPage, /gatewayDisplayLabelFromTx/);
});

test("appointment payment callbacks normalize encoded question marks, preserve returnTo, notify doctor, and filter earnings", () => {
  const runtimeSrc = read("src/lib/payments/gateway/runtime.ts");
  const ipnRoute = read("src/app/api/payments/gateway/ipn/[provider]/route.ts");
  const earningsSrc = read("src/lib/dashboard/earnings.ts");

  const encodedParsed = parseCallbackParams(
    "https://holylife.local/api/payments/gateway/ipn/shurjopay?ref=GW-SP-1&outcome=success&doctorId=doc1%3Forder_id%3DNOK777",
  );
  assert.equal(encodedParsed.get("ref"), "GW-SP-1");
  assert.equal(encodedParsed.get("outcome"), "success");
  assert.equal(encodedParsed.get("doctorId"), "doc1");
  assert.equal(encodedParsed.get("order_id"), "NOK777");

  assert.match(runtimeSrc, /resolveExternalCallbackReturnPath/);
  assert.match(runtimeSrc, /dbDoctorId = await resolveDoctorProfileIdForAccount/);
  assert.match(runtimeSrc, /spCode === 1068/);
  assert.match(runtimeSrc, /title: "Appointment fee paid"/);
  assert.match(ipnRoute, /resolveExternalCallbackReturnPath/);
  assert.match(ipnRoute, /application\/x-www-form-urlencoded/);
  assert.match(earningsSrc, /isUncompletedExternalGatewayTx/);
});

test("unified payments, appointment modal, and checkout use online-only gateway chooser modal with no manual payment UI", () => {
  const modalSrc = read("src/components/appointments/appointment-pay-modal.tsx");
  const paymentsPage = read("src/app/dashboard/payments/page.tsx");
  const checkoutFields = read("src/components/commerce/checkout-payment-fields.tsx");

  assert.match(modalSrc, /role="dialog"/);
  assert.match(modalSrc, /role="radiogroup"/);
  assert.match(modalSrc, /Choose payment gateway/);
  assert.doesNotMatch(modalSrc, /Manual payment/);
  assert.doesNotMatch(modalSrc, /Submit for verification/);
  assert.doesNotMatch(modalSrc, /\/api\/dashboard\/payments\/submit/);

  assert.match(paymentsPage, /<GatewayPayModal/);
  assert.match(paymentsPage, /defaultOpen/);
  assert.doesNotMatch(paymentsPage, /ManualPaymentChannelPicker/);
  assert.doesNotMatch(paymentsPage, /\/api\/dashboard\/payments\/submit/);

  assert.doesNotMatch(checkoutFields, /MANUAL_PAYMENT/);
  assert.doesNotMatch(checkoutFields, /manualPaymentReference/);
});
