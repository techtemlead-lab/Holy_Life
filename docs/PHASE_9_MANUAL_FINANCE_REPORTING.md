# Phase 9 — Local/Manual Payment, Notification & Reporting

Deployment mode: **local/manual only**.

Phase 9 intentionally runs without any external payment gateway, email provider,
SMS provider, or push provider.

## Payment ledger

`PaymentAccount` provides one unified balance for each appointment, commerce
order, or paid course enrollment. `PaymentTransaction` is the immutable-style
operational ledger for payment submissions, verified payments, refunds, and
review outcomes.

Supported manual methods:

- Cash
- bKash
- Nagad
- Rocket
- Bank transfer
- Other manual method

A browser redirect or user-entered reference never marks an account paid.
Public users submit a reference as `PENDING`; an authorized finance admin must
verify it. Admin-entered cash/manual payments can be recorded directly as
verified transactions.

## Historical migration

Existing appointment and commerce payment statuses are imported as opening
balances only where the old system had reliable full-payment evidence. Legacy
`PARTIAL` rows do not contain a trustworthy historical amount, so the Phase 9
account starts `UNPAID` until a finance admin reconciles the known amount.
Existing commerce `PENDING_VERIFICATION` rows that contain a checkout payment
reference are converted into pending full-order verification transactions.
Paid course enrollments had no historical finance ledger, so paid courses are
backfilled as unpaid accounts rather than fabricating payment evidence.

## Notifications

Phase 9 keeps notifications inside the Holy Life dashboard. Admins can send
in-app notifications to one public user or all active public users. Payment
verification, rejection, direct payment, and refund events generate dashboard
notifications.

External email, SMS, push, webhooks, and gateway callbacks remain disabled.

## Reports

`/admin/reports` provides:

- verified revenue
- verified refunds
- current outstanding balance
- healthcare revenue
- commerce revenue
- learning revenue
- date-range filtering
- CSV transaction export
- print-friendly CSS

## Security

Every Phase 9 write route requires same-origin validation and an authenticated
session. Admin payment, verification, refund, report, export, and notification
actions are permission-gated and audit logged.

New permission keys:

- `system.finance.payment.view`
- `system.finance.payment.record`
- `system.finance.payment.verify`
- `system.finance.payment.refund`
- `system.reports.financial-report.view`
- `system.reports.financial-report.export`
- `system.notifications.notification.manage`

A `FINANCE_MANAGER` system role preset is included. Existing `MASTER_ADMIN`
receives the Phase 9 permissions idempotently during seed.
