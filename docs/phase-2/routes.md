# Phase 2 Routes

## Pages

- `GET /login`
- `GET /register`
- `GET /verify`
- `GET /forgot-password`
- `GET /reset-password`
- `GET /dashboard/profile`
- `GET /dashboard/profile/security`
- `GET /super-admin/security`
- `GET /super-admin/audit`

## Form endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/verify`
- `POST /api/auth/resend-verification`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `POST /api/auth/sessions/:sessionId/revoke`
- `POST /api/super-admin/users/:userId/status`
- `POST /api/super-admin/users/:userId/revoke-sessions`

All mutating endpoints use server-side checks. Owner endpoints verify a live owner session and do not trust hidden fields or frontend navigation.
