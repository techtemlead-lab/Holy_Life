# Phase 2 Security Checklist

## Implemented

- Scrypt password hashing with random salt
- Generic login error messages
- Dummy hash verification for unknown users
- Identifier/source throttling
- Contact verification expiry, cooldown, and attempt limits
- One-time token consumption
- Hashed server-side session tokens
- HttpOnly and SameSite cookies
- HTTPS-dependent Secure cookie
- Session cap and revocation
- Password-change session invalidation
- Suspended-account session invalidation
- Owner-only security controls
- Same-origin form checks
- Safe local return-path validation
- Security headers
- Authentication audit events

## Required before production

- HTTPS reverse proxy
- Trusted-proxy header overwrite and correct `TRUST_PROXY` setting
- Approved email/SMS provider
- Provider delivery retry/dead-letter policy
- Application and infrastructure rate limits
- Secret manager or protected environment storage
- Database and file backup/restore tests
- Central logs, metrics, and alerts
- Expired session/challenge/throttle cleanup job
- Dependency and container vulnerability scanning
- Permission test matrix before any medical data is stored
