# Phase 11 — Online Payment Gateway & Payment Automation

## Scope

Phase 11 adds SSLCOMMERZ hosted checkout and payment automation on top of the Phase 9 finance ledger. The gateway is an external payment-evidence source; it is not the financial source of truth.

The Phase 9 `PaymentAccount` / `PaymentTransaction` ledger remains authoritative for healthcare, commerce, and learning balances. A gateway callback never marks an order, appointment, or enrollment paid directly.

## Default deployment mode

Production and demo environments remain safe by default:

```env
PAYMENT_GATEWAY_MODE=disabled
SSLCOMMERZ_ENVIRONMENT=sandbox
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
```

No SSLCOMMERZ credential is committed to Git. Provider activation is a separate operator action after Phase 11 deployment and acceptance testing.

## Payment trust flow

```text
User / checkout
  -> create PaymentGatewayAttempt
  -> server creates SSLCOMMERZ session
  -> user is redirected to hosted gateway
  -> SSLCOMMERZ sends signed IPN
  -> application verifies the IPN hash
  -> application calls SSLCOMMERZ Order Validation API
  -> transaction id, amount, currency, internal references, provider status and risk evidence are checked
  -> safe evidence creates one VERIFIED PaymentTransaction
  -> existing finance account/status synchronization updates the business domain
```

The success browser redirect also calls the provider validation API, but browser fail/cancel redirects are advisory only. They do not mutate trusted payment state. Signed IPN, server-side validation, and reconciliation own payment state.

## Provider verification rules

A gateway payment is credited only when all required conditions hold:

- provider validation status is `VALID` or `VALIDATED`;
- provider transaction id exactly matches the stored attempt;
- BDT amount matches to the cent;
- currency is BDT;
- returned internal `value_a` / `value_b` references match when present;
- `risk_level=1` is not auto-credited;
- the finance account still has enough outstanding balance;
- the gateway attempt has not already produced a finance transaction.

Any evidence mismatch or high-risk result moves the attempt to `REVIEW_REQUIRED`. Finance can revalidate it against SSLCOMMERZ, but revalidation still uses the same automated evidence checks; there is no admin button that bypasses amount/currency/risk validation.

## Idempotency and concurrency

`PaymentGatewayAttempt` stores:

- a unique application attempt code;
- a unique SSLCOMMERZ `tran_id`;
- a unique user/idempotency-key pair;
- optional session, validation and bank transaction references;
- provider/risk evidence;
- lifecycle state and timestamps.

`PaymentTransaction.gatewayAttemptId` is unique. The gateway-to-ledger credit runs inside a Serializable Prisma transaction and inherits the finance layer's account synchronization. Concurrent duplicate browser submissions cannot create two ledger credits.

## Reconciliation

`holy-life-payment-reconcile.timer` runs every five minutes. It queries SSLCOMMERZ for stale active attempts before expiring them. This is intentionally ordered so a missed IPN near the attempt timeout can still be recovered.

The internal route is protected by a random bearer secret:

```text
POST /api/internal/payments/reconcile
```

The secret is generated during production setup and is never passed as a command-line argument by the timer.

## Checkout safety

Online gateway checkout is shown only when:

- `PAYMENT_GATEWAY_MODE=sslcommerz`;
- SSLCOMMERZ credentials are configured;
- the signed-in user has both a verified email address and a verified phone number.

The API repeats those checks before the commerce order transaction starts. Provider-supported amount limits are validated before the order/address/stock writes are committed.

An online order still follows the existing commerce stock model: stock is deducted when the order is created. Phase 11 does not introduce automatic order cancellation/restocking for abandoned gateway attempts because a late valid IPN can arrive after the browser leaves. Operations should use the existing order-cancellation workflow for abandoned unpaid orders until a dedicated reservation/expiry model is introduced.

## User and admin surfaces

Member:

```text
/dashboard/payments
/payment/gateway/result
/checkout
```

Finance admin:

```text
/admin/finance/gateways
```

New permissions:

```text
system.finance.gateway.view
system.finance.gateway.manage
```

The existing `FINANCE_MANAGER` wildcard includes these permissions. Super Admin remains globally authorized by the existing RBAC model.

## SSLCOMMERZ activation

Deploy Phase 11 first with the gateway disabled. After a real Store ID and Store Password are available, run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1
```

The script prompts for sandbox/live mode, Store ID, and Store Password. The password is read as a PowerShell `SecureString`, streamed to the VPS over SSH stdin, written to `/opt/holy-life/.env.production` with mode `0600`, and is not placed in Git or shell arguments.

Start with SSLCOMMERZ sandbox. Run real payment acceptance tests before switching to `live`.

## Required production callback URLs

The application sends these HTTPS URLs during session creation:

```text
https://<APP_URL>/api/payments/gateway/sslcommerz/success
https://<APP_URL>/api/payments/gateway/sslcommerz/fail
https://<APP_URL>/api/payments/gateway/sslcommerz/cancel
https://<APP_URL>/api/payments/gateway/sslcommerz/ipn
```

`APP_URL` therefore must be the final public HTTPS origin before enabling the gateway.

## Intentional boundaries

Phase 11 does **not**:

- auto-enable SSLCOMMERZ credentials;
- implement provider-side automated refunds;
- treat a browser redirect as payment proof;
- auto-credit high-risk transactions;
- bypass the Phase 9 ledger;
- auto-cancel/restock abandoned online orders.

Existing verified manual refund workflows remain authoritative for refunds until a separate provider-refund/reconciliation phase is designed and accepted.

## Acceptance gate

Before tagging Phase 11 complete, verify at least:

1. sandbox session creation and hosted redirect;
2. valid IPN + Order Validation API -> one verified ledger transaction;
3. repeated IPN/success callbacks -> no duplicate ledger credit;
4. wrong amount/currency/transaction/internal reference -> `REVIEW_REQUIRED`;
5. risk level 1 -> `REVIEW_REQUIRED` and no credit;
6. browser fail/cancel redirect alone -> no trusted state mutation;
7. missed IPN -> reconciliation recovers a provider-confirmed payment;
8. expired unpaid attempt -> no ledger credit;
9. unauthorized reconciliation route -> HTTP 401;
10. unauthorized admin -> no gateway admin access;
11. online commerce order paid status is derived from the finance ledger;
12. existing manual payment/refund flows still work.

## Provider contract

Implementation follows SSLCOMMERZ's documented hosted-session, IPN hash validation, Order Validation API, transaction query, amount/currency verification, and risk-level handling model. Provider documentation should be rechecked before changing protocol fields or enabling a new production store.
