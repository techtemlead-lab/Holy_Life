# V11.51 — bKash Online Gateway

V11.51 adds bKash Tokenized Checkout as a second online provider while preserving the existing SSLCOMMERZ flow and the unified `PaymentAccount` / `PaymentTransaction` ledger as the financial source of truth.

## Provider modes

`PAYMENT_GATEWAY_MODE` accepts:

- `disabled`
- `sslcommerz`
- `bkash`
- `both`

A provider is exposed to members only when its credentials are configured and `APP_URL` is HTTPS (localhost is allowed for development).

## bKash configuration

```env
BKASH_ENVIRONMENT=sandbox
BKASH_BASE_URL=
BKASH_APP_KEY=
BKASH_APP_SECRET=
BKASH_USERNAME=
BKASH_PASSWORD=
```

The default sandbox base URL is `https://tokenized.sandbox.bka.sh/v1.2.0-beta`. The default live base URL is `https://tokenized.pay.bka.sh/v1.2.0-beta`. `BKASH_BASE_URL` can override the onboarding URL but is restricted to HTTPS bKash-owned hosts.

Credentials are never committed. Use `setup/CONFIGURE_BKASH_WINDOWS.ps1` after bKash onboarding.

## Trust flow

```text
Member / checkout
  -> create internal PaymentGatewayAttempt
  -> server gets/reuses bKash access token
  -> server calls Create Payment (mode 0011)
  -> bKash paymentID + hosted URL are persisted
  -> member completes hosted bKash checkout
  -> bKash returns browser to callbackURL
  -> success callback triggers server-side Execute Payment
  -> if Execute has no usable response, server queries Payment Status
  -> paymentID, merchant invoice, payer reference, amount, currency, status and trxID are verified
  -> one VERIFIED PaymentTransaction is written inside the existing serializable finance flow
  -> duplicate callbacks/reconciliation cannot create a second finance transaction
```

Failure/cancel browser callbacks never create a ledger credit. Reconciliation can recover completed bKash attempts when a success callback is interrupted.

## Token lifecycle

The application caches the bKash `id_token` in process memory until close to expiry. It uses Refresh Token when possible and falls back to Grant Token if refresh fails or the process restarts. Secrets and tokens are not written to the database or logs.

## Routes

```text
POST /api/payments/gateway/initiate
GET  /api/payments/gateway/bkash/callback
POST /api/internal/payments/reconcile
```

Existing SSLCOMMERZ routes remain supported.

## Data model

`PaymentGatewayProvider` adds `BKASH`. `PaymentGatewayAttempt.providerPaymentId` stores the provider-issued bKash `paymentID`; the existing internal `providerTransactionId` is used as `merchantInvoiceNumber`, and `bankTransactionId` stores the bKash `trxID` after verification.

## Production acceptance

Code deployment does not mean bKash commercial activation. Final acceptance requires credentials supplied by bKash, sandbox UAT, successful Create → hosted checkout → Execute → ledger credit, failure/cancel tests, duplicate callback test, reconciliation test, and then approved live credentials.
