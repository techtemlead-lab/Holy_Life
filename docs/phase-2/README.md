# Phase 2 — Authentication, Users, and Security Foundation

## Goal

Turn the Phase 1 panel previews into protected account surfaces without pretending the business modules are already implemented.

## Delivered flows

1. Register with email and/or Bangladesh mobile number.
2. Verify the selected contact by six-digit code or one-time token URL.
3. Sign in with normalized email/phone and password.
4. Recover an account without disclosing whether the account exists.
5. Reset a password and revoke every prior session.
6. View and revoke active sessions.
7. Suspend/activate non-owner accounts and force logout from the owner panel.
8. Review authentication and account-status audit events.

## Access boundaries

- Member: unified personal dashboard.
- Admin role: operational Admin panel.
- Master Admin: full operational permission shortcut, not ownership.
- Super Admin: explicit `isSuperAdmin` owner flag and owner-only panel.

`Role.isAdminRole` is the boundary that permits an account to enter the Admin panel. A role name or any non-member role is not treated as admin automatically.

## Session design

- The browser receives an opaque random token.
- Only its SHA-256 hash is stored in PostgreSQL.
- Cookie is HttpOnly, SameSite=Lax, path-wide, and Secure when `APP_URL` uses HTTPS.
- Sessions are checked against account status and `sessionVersion` on every protected request.
- Password reset, suspension, and owner force-logout increment/revoke session state.
- Oldest sessions are revoked when the configured active-session limit is exceeded.

## Verification design

- Code and URL token are generated independently.
- Token is stored as SHA-256; code is stored as an HMAC using `AUTH_SECRET`.
- Challenges expire, have a resend cooldown, and cap failed attempts.
- Creating a replacement challenge consumes older active challenges for the same target/purpose.
- Development log delivery is restricted to localhost.

## Not included yet

- OAuth/social login
- TOTP/MFA
- Admin invitation workflow
- Full role/permission CRUD UI
- Department/module/action assignment UI
- SMTP or a specific SMS vendor SDK
- Appointment/order/course business CRUD

These should be separate phases because they introduce provider, authorization, and operational dependencies.
