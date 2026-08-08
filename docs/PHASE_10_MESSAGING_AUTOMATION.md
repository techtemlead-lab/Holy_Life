# Phase 10 — Messaging & Notification Automation

Phase 10 adds provider-neutral external messaging while preserving Phase 9 in-app notifications as the always-available local channel.

## Architecture

Holy Life does not send SMTP, SMS, or WhatsApp traffic directly from business request handlers. Business events continue to create `DashboardNotification` records. When `MESSAGING_AUTO_CHANNELS` is configured, the notification helper also writes idempotent `MessagingDelivery` rows to a PostgreSQL outbox.

The outbox is dispatched asynchronously by a signed webhook adapter:

`business event -> DashboardNotification -> MessagingDelivery -> dispatcher -> signed provider webhook -> status callback`

This keeps appointments, orders, enrollments, certificates, and finance writes independent from external provider availability.

## Included

- Email, SMS, and WhatsApp channel abstractions.
- Reusable plain-text message templates with safe `{{variable}}` substitution.
- Single-user and all-active-user campaigns.
- Service/transactional and marketing purposes.
- Explicit marketing opt-in and per-channel user preferences.
- Verified-contact enforcement for external delivery.
- DB-backed outbox with unique dedupe keys.
- Scheduled delivery through `nextAttemptAt`.
- Retry with exponential backoff and terminal failure state.
- Stale `SENDING` lock recovery after worker interruption.
- Provider message identifiers and delivery status reconciliation.
- Signed outbound webhook requests.
- Signed provider status callback with timestamp replay window.
- Admin retry workflow and audit log entries.
- Masked recipient identifiers in admin delivery history.
- Communication Manager RBAC preset.
- VPS systemd dispatcher timer running once per minute when installed.

## Default-safe operation

External delivery is disabled by default:

```env
MESSAGING_MODE=disabled
MESSAGING_AUTO_CHANNELS=
```

No external message is sent until an operator intentionally configures webhook mode.

## Provider webhook contract

Set:

```env
MESSAGING_MODE=webhook
MESSAGING_WEBHOOK_URL=https://messaging-relay.example.com/holy-life/messages
MESSAGING_WEBHOOK_SECRET=<random-secret>
MESSAGING_CALLBACK_SECRET=<different-random-secret>
MESSAGING_DISPATCH_SECRET=<different-random-secret>
MESSAGING_AUTO_CHANNELS=EMAIL,SMS
```

Holy Life sends `POST MESSAGING_WEBHOOK_URL` with JSON:

```json
{
  "deliveryId": "...",
  "campaignId": "...",
  "channel": "EMAIL",
  "purpose": "SERVICE",
  "target": "verified-recipient",
  "subject": "optional subject",
  "body": "plain text body"
}
```

Headers:

- `content-type: application/json`
- `x-holy-life-timestamp: <unix-seconds>`
- `x-holy-life-signature: sha256=<hmac>`

The HMAC input is `<timestamp>.<raw-json-body>` using `MESSAGING_WEBHOOK_SECRET` and SHA-256.

A successful relay returns HTTP 2xx and may return:

```json
{
  "providerMessageId": "provider-id",
  "status": "SENT"
}
```

`status` may be `SENT` or `DELIVERED`; anything else is treated as `SENT` until a callback arrives.

## Status callback

The relay can POST to:

`/api/integrations/messaging/status`

with the same timestamp/signature scheme, using `MESSAGING_CALLBACK_SECRET`:

```json
{
  "deliveryId": "...",
  "providerMessageId": "provider-id",
  "status": "DELIVERED",
  "providerStatus": "delivered"
}
```

Allowed callback statuses are `SENT`, `DELIVERED`, and `FAILED`. Timestamps outside the five-minute replay window are rejected.

## Dispatcher

`POST /api/internal/messaging/dispatch` requires:

`Authorization: Bearer <MESSAGING_DISPATCH_SECRET>`

The VPS helper `ops/messaging/dispatch.sh` calls this loopback endpoint. `holy-life-messaging-dispatch.timer` runs it every minute after `ops/install-operations.sh` installs the unit.

If `MESSAGING_MODE=disabled`, the dispatcher exits without contacting any external service.

## Consent rules

- External email requires a verified email address.
- External SMS/WhatsApp requires a verified phone number.
- Email and SMS service messaging default to enabled unless the user opts out.
- WhatsApp defaults to disabled until the user opts in.
- Marketing always requires explicit `marketingEnabled=true`, in addition to the channel being enabled.
- Admin bulk campaigns cannot exceed `MESSAGING_CAMPAIGN_MAX_RECIPIENTS`.

## Template variables

The renderer supports literal substitution only. It does not execute expressions or HTML templates.

Available campaign variables:

- `{{name}}`
- `{{email}}`
- `{{phone}}`
- `{{appUrl}}`

Missing variables fail the campaign instead of sending a malformed message.

## Operational limits

Defaults:

- 5 delivery attempts.
- 50 deliveries per dispatcher run.
- 5,000 eligible recipients per campaign.
- 60-second retry base with exponential backoff capped at one hour.
- 10-second provider timeout.
- 10-minute stale delivery lock threshold.

All limits are environment-configurable within server-side safety bounds.

## Provider boundary

Phase 10 intentionally does not hard-code Twilio, SendGrid, Meta, SMTP credentials, or any other vendor SDK. The provider relay is the adapter boundary. This avoids vendor lock-in and prevents provider secrets from spreading through business modules.

A relay can later route `EMAIL`, `SMS`, and `WHATSAPP` to approved regional providers without changing Holy Life's ledger, appointment, commerce, learning, or dashboard code.

## Provider idempotency requirement

The relay must treat `deliveryId` as an idempotency key. If Holy Life loses the provider response after the provider accepted a request, stale-lock recovery can safely retry the same `deliveryId`. The relay must return the original provider result instead of sending the message twice.

## Campaign cancellation

Queued deliveries can be canceled from the Communications Center. A delivery already in `SENDING` may already have crossed the provider boundary and cannot be recalled. The UI states this explicitly and records campaign cancellation in the audit log.
