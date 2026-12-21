import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import { before, test } from "node:test";
import { refundBkashPayment } from "../src/lib/payments/gateway/bkash";
import { parseBkashIpnPayload, verifyBkashIpnRequest } from "../src/lib/payments/gateway/signature";
import { refundSslCommerzTransaction } from "../src/lib/payments/gateway/sslcommerz";

let selectGatewayRefundTarget: typeof import("../src/lib/payments/gateway/refund").selectGatewayRefundTarget;
let isAbandonedOnlineOrderEligible: typeof import("../src/lib/payments/gateway/service").isAbandonedOnlineOrderEligible;

before(async () => {
  process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:5432/test?schema=public";
  const refundMod = await import("../src/lib/payments/gateway/refund");
  const serviceMod = await import("../src/lib/payments/gateway/service");
  selectGatewayRefundTarget = refundMod.selectGatewayRefundTarget;
  isAbandonedOnlineOrderEligible = serviceMod.isAbandonedOnlineOrderEligible;
});

function read(relPath: string): string {
  return fs.readFileSync(relPath, "utf8");
}

function makeSslConfig() {
  return {
    environment: "sandbox" as const,
    storeId: "test_store",
    storePassword: "ssl-pw-value-18",
    appOrigin: "https://holylife.example",
    timeoutMs: 5_000,
    attemptTtlMinutes: 30,
  };
}

function makeBkashConfig() {
  return {
    environment: "sandbox" as const,
    baseUrl: "https://tokenized.sandbox.bka.sh/v1.2.0-beta",
    appKey: "bkash-key-1",
    appSecret: "bk-app-val-18",
    username: "bkash_merchant",
    merchantPassword: "bk-pw-val-18",
    appOrigin: "https://holylife.example",
    timeoutMs: 5_000,
    attemptTtlMinutes: 30,
  };
}

test("SSLCommerz refund API calls official endpoint and returns refund reference", async () => {
  let capturedUrl = "";
  let capturedMethod = "";
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedMethod = init?.method ?? "GET";
    return new Response(
      JSON.stringify({
        APIConnect: "DONE",
        bank_tran_id: "BANK-TX-001",
        refund_ref_id: "SSL-RFD-9988",
        status: "success",
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  const result = await refundSslCommerzTransaction(
    {
      bankTransactionId: "BANK-TX-001",
      amount: 1250.5,
      remarks: "Customer return approved",
      referenceId: "RFD-REQ-12",
    },
    { config: makeSslConfig(), fetchImpl: mockFetch },
  );

  assert.equal(capturedMethod, "GET");
  const parsed = new URL(capturedUrl);
  assert.equal(parsed.origin, "https://sandbox.sslcommerz.com");
  assert.equal(parsed.pathname, "/validator/api/merchantTransIDvalidationAPI.php");
  assert.equal(parsed.searchParams.get("bank_tran_id"), "BANK-TX-001");
  assert.equal(parsed.searchParams.get("refund_amount"), "1250.50");
  assert.equal(parsed.searchParams.get("refund_remarks"), "Customer return approved");
  assert.equal(parsed.searchParams.get("refe_id"), "RFD-REQ-12");
  assert.equal(parsed.searchParams.get("store_id"), "test_store");
  assert.equal(parsed.searchParams.get("v"), "1");
  assert.equal(parsed.searchParams.get("format"), "json");
  assert.deepEqual(result, {
    provider: "SSLCOMMERZ",
    status: "success",
    refundReference: "SSL-RFD-9988",
    bankTransactionId: "BANK-TX-001",
  });
});

test("SSLCommerz refund API rejects failures and redacts merchant password from errors", async () => {
  const cfg = makeSslConfig();
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        APIConnect: "DONE",
        status: "failed",
        errorReason: `Rejected for credential ${cfg.storePassword}`,
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch;

  await assert.rejects(
    () =>
      refundSslCommerzTransaction(
        { bankTransactionId: "BANK-TX-002", amount: 500, remarks: "Return" },
        { config: cfg, fetchImpl: mockFetch },
      ),
    (err: Error) => {
      assert.doesNotMatch(err.message, /ssl-pw-value-18/);
      assert.match(err.message, /\[REDACTED\]/);
      return true;
    },
  );

  await assert.rejects(
    () =>
      refundSslCommerzTransaction(
        { bankTransactionId: "", amount: 500, remarks: "Return" },
        { config: cfg, fetchImpl: mockFetch },
      ),
    /bank transaction id is required/i,
  );
});

test("bKash refund API calls official refund endpoint and returns refundTrxID", async () => {
  let capturedUrl = "";
  let capturedBody: Record<string, unknown> = {};
  let capturedAuth = "";
  let capturedAppKey = "";

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    const headers = new Headers(init?.headers);
    capturedAuth = headers.get("authorization") ?? "";
    capturedAppKey = headers.get("x-app-key") ?? "";
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        statusCode: "0000",
        statusMessage: "Successful",
        transactionStatus: "Completed",
        originalTrxID: "BKSHTRX101",
        refundTrxID: "BKSHREFUND202",
        amount: "799.00",
        currency: "BDT",
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  const result = await refundBkashPayment(
    {
      paymentId: "PAY-ID-77",
      trxId: "BKSHTRX101",
      amount: 799,
      sku: "ORD-2026-0007",
      reason: "Order item returned",
    },
    { config: makeBkashConfig(), fetchImpl: mockFetch, idToken: "ephemeral-id-token" },
  );

  assert.equal(capturedUrl, "https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout/payment/refund");
  assert.equal(capturedAuth, "ephemeral-id-token");
  assert.equal(capturedAppKey, "bkash-key-1");
  assert.deepEqual(capturedBody, {
    paymentID: "PAY-ID-77",
    amount: "799.00",
    trxID: "BKSHTRX101",
    sku: "ORD-2026-0007",
    reason: "Order item returned",
  });
  assert.deepEqual(result, {
    provider: "BKASH",
    status: "completed",
    refundReference: "BKSHREFUND202",
    originalTrxId: "BKSHTRX101",
  });
});

test("bKash refund API rejects incomplete responses and redacts secrets/tokens", async () => {
  const cfg = makeBkashConfig();
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        statusCode: "2056",
        statusMessage: `Denied ${cfg.appSecret} tok-val-99`,
        transactionStatus: "Failed",
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch;

  await assert.rejects(
    () =>
      refundBkashPayment(
        { paymentId: "P-1", trxId: "T-1", amount: 100, sku: "SKU-1", reason: "Refund" },
        { config: cfg, fetchImpl: mockFetch, idToken: "tok-val-99" },
      ),
    (err: Error) => {
      assert.doesNotMatch(err.message, /bk-app-val-18/);
      assert.doesNotMatch(err.message, /tok-val-99/);
      assert.match(err.message, /\[REDACTED\]/);
      return true;
    },
  );
});

test("selectGatewayRefundTarget handles COD/manual, eligible SSL/bKash, and conflict guards", () => {
  assert.deepEqual(selectGatewayRefundTarget([], 500), {
    eligible: false,
    reason: "NO_GATEWAY_PAYMENT",
  });

  const multiple = selectGatewayRefundTarget(
    [
      { id: "a1", provider: "SSLCOMMERZ", status: "SUCCEEDED", amount: 300, providerPaymentId: null, bankTransactionId: "B1" },
      { id: "a2", provider: "BKASH", status: "SUCCEEDED", amount: 200, providerPaymentId: "P2", bankTransactionId: "T2" },
    ],
    500,
  );
  assert.deepEqual(multiple, { eligible: false, reason: "MULTIPLE_GATEWAY_PAYMENTS" });

  const overAmount = selectGatewayRefundTarget(
    [{ id: "a1", provider: "SSLCOMMERZ", status: "SUCCEEDED", amount: 400, providerPaymentId: null, bankTransactionId: "B1" }],
    500,
  );
  assert.deepEqual(overAmount, { eligible: false, reason: "AMOUNT_EXCEEDS_GATEWAY_ATTEMPT" });

  const missingBankTx = selectGatewayRefundTarget(
    [{ id: "a1", provider: "SSLCOMMERZ", status: "SUCCEEDED", amount: 500, providerPaymentId: null, bankTransactionId: null }],
    500,
  );
  assert.deepEqual(missingBankTx, { eligible: false, reason: "MISSING_BANK_TRANSACTION_ID" });

  const missingBkashPid = selectGatewayRefundTarget(
    [{ id: "a1", provider: "BKASH", status: "SUCCEEDED", amount: 500, providerPaymentId: null, bankTransactionId: "T1" }],
    500,
  );
  assert.deepEqual(missingBkashPid, { eligible: false, reason: "MISSING_BKASH_PAYMENT_ID" });

  const validSsl = selectGatewayRefundTarget(
    [
      { id: "a0", provider: "SSLCOMMERZ", status: "FAILED", amount: 500, providerPaymentId: null, bankTransactionId: null },
      { id: "a1", provider: "SSLCOMMERZ", status: "SUCCEEDED", amount: 500, providerPaymentId: null, bankTransactionId: "BANK-1" },
    ],
    500,
  );
  assert.equal(validSsl.eligible, true);
});

test("bKash IPN authentication fails closed and supports Bearer, header, and HMAC-SHA256", () => {
  const sharedKey = ["bkash-ipn", "shared-key"].join("-");
  const body = JSON.stringify({ paymentID: "PID-1", transactionStatus: "Completed" });
  const hmacHex = createHmac("sha256", sharedKey).update(body, "utf8").digest("hex");

  // Fail closed on missing/weak expected secret
  assert.equal(verifyBkashIpnRequest({ authorization: `Bearer ${sharedKey}`, rawBody: body, expectedSecret: undefined }), false);
  assert.equal(verifyBkashIpnRequest({ authorization: "Bearer short", rawBody: body, expectedSecret: "short" }), false);

  // Reject mismatches
  assert.equal(verifyBkashIpnRequest({ authorization: "Bearer wrong-key-value-1234", rawBody: body, expectedSecret: sharedKey }), false);
  assert.equal(verifyBkashIpnRequest({ secretHeader: "wrong-key-value-1234", rawBody: body, expectedSecret: sharedKey }), false);
  assert.equal(verifyBkashIpnRequest({ signatureHeader: "sha256=" + "0".repeat(64), rawBody: body, expectedSecret: sharedKey }), false);

  // Accept valid Bearer, direct header, and HMAC signature (with or without sha256= prefix)
  assert.equal(verifyBkashIpnRequest({ authorization: `Bearer ${sharedKey}`, rawBody: body, expectedSecret: sharedKey }), true);
  assert.equal(verifyBkashIpnRequest({ secretHeader: sharedKey, rawBody: body, expectedSecret: sharedKey }), true);
  assert.equal(verifyBkashIpnRequest({ signatureHeader: `sha256=${hmacHex}`, rawBody: body, expectedSecret: sharedKey }), true);
  assert.equal(verifyBkashIpnRequest({ signatureHeader: hmacHex.toUpperCase(), rawBody: body, expectedSecret: sharedKey }), true);
});

test("bKash IPN parser handles direct JSON, AWS SNS Notification, and SSRF-safe SubscriptionConfirmation", () => {
  const direct = parseBkashIpnPayload(
    JSON.stringify({
      paymentID: "PAY-100",
      merchantInvoiceNumber: "HL123",
      trxID: "TRX-9",
      transactionStatus: "Completed",
    }),
  );
  assert.deepEqual(direct, {
    kind: "notification",
    paymentId: "PAY-100",
    merchantInvoiceNumber: "HL123",
    trxId: "TRX-9",
    transactionStatus: "Completed",
  });

  const snsNotification = parseBkashIpnPayload(
    JSON.stringify({
      Type: "Notification",
      MessageId: "sns-msg-1",
      Message: JSON.stringify({
        paymentId: "PAY-200",
        status: "Cancelled",
      }),
    }),
  );
  assert.deepEqual(snsNotification, {
    kind: "notification",
    paymentId: "PAY-200",
    merchantInvoiceNumber: null,
    trxId: null,
    transactionStatus: "Cancelled",
  });

  const snsConfirm = parseBkashIpnPayload(
    JSON.stringify({
      Type: "SubscriptionConfirmation",
      MessageId: "confirm-1",
      TopicArn: "arn:aws:sns:ap-southeast-1:123456789012:bkash",
      SubscribeURL: "http://169.254.169.254/latest/meta-data/",
    }),
  );
  assert.deepEqual(snsConfirm, {
    kind: "subscription_confirmation",
    messageId: "confirm-1",
    topicArn: "arn:aws:sns:ap-southeast-1:123456789012:bkash",
  });
  assert.equal("SubscribeURL" in snsConfirm, false);

  assert.equal(parseBkashIpnPayload("not-json").kind, "invalid");
  assert.equal(parseBkashIpnPayload(JSON.stringify({ amount: "100" })).kind, "invalid");
});

test("isAbandonedOnlineOrderEligible enforces cutoff, payment, ledger, and active-attempt grace rules", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  const cutoff = new Date(now.getTime() - 60 * 60_000);
  const oldOrderTime = new Date(now.getTime() - 90 * 60_000);
  const expiredOldAttempt = {
    status: "EXPIRED",
    expiresAt: new Date(now.getTime() - 30 * 60_000),
    updatedAt: new Date(now.getTime() - 15 * 60_000),
  };

  // Eligible case
  assert.deepEqual(
    isAbandonedOnlineOrderEligible({
      orderStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: "ONLINE_GATEWAY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: {
        paidAmount: 0,
        openingPaidAmount: 0,
        transactions: [],
        gatewayAttempts: [expiredOldAttempt],
      },
    }),
    { eligible: true },
  );

  // Reject COD / MANUAL
  assert.equal(
    isAbandonedOnlineOrderEligible({
      orderStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: "CASH_ON_DELIVERY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: null,
    }).eligible,
    false,
  );

  // Reject non-PENDING order or non-UNPAID order
  assert.equal(
    isAbandonedOnlineOrderEligible({
      orderStatus: "CONFIRMED",
      paymentStatus: "UNPAID",
      paymentMethod: "ONLINE_GATEWAY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: null,
    }).eligible,
    false,
  );

  // Reject paid or pending payment ledger transactions
  assert.equal(
    isAbandonedOnlineOrderEligible({
      orderStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: "ONLINE_GATEWAY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: {
        paidAmount: 100,
        openingPaidAmount: 0,
        transactions: [],
        gatewayAttempts: [],
      },
    }).eligible,
    false,
  );
  assert.equal(
    isAbandonedOnlineOrderEligible({
      orderStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: "ONLINE_GATEWAY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: {
        paidAmount: 0,
        openingPaidAmount: 0,
        transactions: [{ type: "PAYMENT", status: "PENDING" }],
        gatewayAttempts: [],
      },
    }).eligible,
    false,
  );

  // Reject in-flight / review / succeeded gateway attempts and attempts inside 5m grace window
  for (const status of ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED", "SUCCEEDED"]) {
    assert.equal(
      isAbandonedOnlineOrderEligible({
        orderStatus: "PENDING",
        paymentStatus: "UNPAID",
        paymentMethod: "ONLINE_GATEWAY",
        orderCreatedAt: oldOrderTime,
        cutoff,
        now,
        account: {
          paidAmount: 0,
          openingPaidAmount: 0,
          transactions: [],
          gatewayAttempts: [{ status, expiresAt: oldOrderTime, updatedAt: oldOrderTime }],
        },
      }).eligible,
      false,
    );
  }

  assert.equal(
    isAbandonedOnlineOrderEligible({
      orderStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: "ONLINE_GATEWAY",
      orderCreatedAt: oldOrderTime,
      cutoff,
      now,
      account: {
        paidAmount: 0,
        openingPaidAmount: 0,
        transactions: [],
        gatewayAttempts: [
          {
            status: "FAILED",
            expiresAt: oldOrderTime,
            updatedAt: new Date(now.getTime() - 2 * 60_000),
          },
        ],
      },
    }).eligible,
    false,
  );
});

test("security & concurrency contracts hold across refund route, bKash IPN route, and gateway service", () => {
  const refundRoute = read("src/app/api/admin/commerce/refunds/[refundId]/route.ts");
  assert.match(refundRoute, /executeGatewayRefundForAccount/);
  assert.ok(
    refundRoute.indexOf("executeGatewayRefundForAccount") < refundRoute.indexOf("db.$transaction"),
    "Provider refund HTTP call must execute before opening the Serializable DB transaction.",
  );
  assert.match(refundRoute, /gatewayRefundProvider/);
  assert.match(refundRoute, /gatewayRefundReference/);

  const ipnRoute = read("src/app/api/payments/gateway/bkash/ipn/route.ts");
  assert.match(ipnRoute, /MAX_IPN_BODY_BYTES/);
  assert.match(ipnRoute, /verifyBkashIpnRequest/);
  assert.match(ipnRoute, /requireBkashConfig/);
  assert.match(ipnRoute, /parseBkashIpnPayload/);
  assert.match(ipnRoute, /verifyAndApplyBkashFromIpn/);
  assert.doesNotMatch(ipnRoute, /recordVerifiedGatewayPaymentInTransaction/);
  assert.doesNotMatch(ipnRoute, /\bfetch\s*\(/);

  const gatewayService = read("src/lib/payments/gateway/service.ts");
  assert.match(gatewayService, /A cancelled order cannot accept online payment\./);
  assert.match(gatewayService, /ORDER_ALREADY_CANCELLED/);
  assert.match(gatewayService, /referenceType:\s*"CommerceOrderCancellation"/);
  assert.match(gatewayService, /type:\s*"SALE_REVERSAL"/);
  assert.match(gatewayService, /cancelAbandonedOnlineOrders/);
  assert.match(gatewayService, /reconcileGatewayAttempts/);
});
