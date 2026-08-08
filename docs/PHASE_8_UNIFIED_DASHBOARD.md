# Phase 8 — Unified Public User Dashboard

Phase 8 connects the existing healthcare, commerce, learning, profile, and security workflows inside one authenticated member workspace. Existing Phase 5–7 tables remain the source of truth; Phase 8 adds only in-app notifications and typed saved-item references.

## Primary routes

```text
/dashboard
/dashboard/activity
/dashboard/notifications
/dashboard/payments
/dashboard/saved
/dashboard/profile
/dashboard/profile/addresses
```

## Unified overview

The overview reads live data for:

- upcoming and recent appointments;
- active and recent orders;
- active course enrollment and progress;
- unread notifications;
- saved-item totals;
- reusable profile completion;
- quick links across all three business departments.

## Notification center

`DashboardNotification` provides database-backed in-app notifications. Best-effort notification writes are added after:

- public appointment booking;
- appointment status changes;
- order placement;
- order status changes;
- course enrollment;
- certificate issuance.

A notification failure is logged but cannot reverse a successful business operation. Members can mark one notification or all notifications as read.

## Saved items

`SavedItem` stores a user-scoped typed reference to an active doctor, product, or published course. Public detail pages provide save/remove actions. Archived or unpublished targets are not displayed and cannot be newly saved.

## Profile and address book

The profile page updates reusable patient details without bypassing verified email or phone workflows. The shared `CommerceAddress` table remains authoritative for checkout and dashboard address management.

Members can:

- create up to ten addresses;
- edit an owned address;
- set an owned address as default;
- remove an owned address;
- automatically promote a replacement when the default is removed.

## Payments and activity

The unified payments page aggregates appointment-fee records, commerce order payment records, and paid-course enrollment records. It does not introduce a new accounting ledger or enable an online gateway.

The activity page merges appointments, orders, enrollments, and certificates into one date-ordered timeline.

## Data model

Phase 8 adds:

- `DashboardNotificationKind`;
- `SavedItemType`;
- `DashboardNotification`;
- `SavedItem`.

Migration:

```text
prisma/migrations/20260803170000_phase8_unified_dashboard/migration.sql
```

## Security boundaries

- Every write route requires same-origin validation.
- Every dashboard operation requires an authenticated session.
- Addresses, notifications, profiles, and saved items are scoped to the current user.
- Profile, address, saved-item, and module status changes retain existing audit behavior.
- Verified account email and phone cannot be silently replaced by the dashboard form.
- No environment file, credential, private key, or external-service token is included.

## Explicitly outside Phase 8

- online payment gateway activation;
- external email, SMS, Telegram, or push delivery;
- prescription and clinical-record modules;
- off-server backup services;
- external object storage;
- course assignment uploads.
