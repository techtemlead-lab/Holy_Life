# Phase 7 — Course and Learning Management

Phase 7 adds the learning department to the Holy Life modular monolith.

## Delivered
- Course categories and instructor profiles
- Course identity, pricing, publishing and featured catalog
- Ordered modules, lessons and downloadable resources
- Public course catalog and detail pages
- Account-based self-enrollment and admin enrollment
- Student course dashboard, learning player and progress tracking
- Atomic enrollment progress recalculation and completion
- Quiz schema, quiz configuration and deterministic scoring utilities
- Verified certificate issue workflow for completed enrollments
- Course reviews and moderation-ready data model
- Learning reports foundation, navigation, permissions and audit-ready APIs
- Advanced assignment workflow: course/module/lesson assignment, due date, attempts, text/file submission, late tracking, review, scoring and feedback
- Private DB-backed assignment evidence with authenticated owner/reviewer download controls
- Prisma migration, idempotent demo seed, tests and CI/CD runner

## Boundaries
- External video content remains owned and hosted by its original publisher; Holy Life links or privacy-enhanced embeds the original source rather than re-uploading it.
- Real-time classroom providers remain an external integration boundary.
- Paid-course access uses the unified payment/gateway capability delivered by later platform phases.
- Assignment file submission is complete in V11.65; students must never submit credentials, private keys, tokens or production secrets.


## V11.66 department control center

The learning department now has a connected `/admin/learning` control center covering catalog, curriculum, enrollments, assignments, quizzes, certificates, review moderation, learning-only payment operations, and course performance reporting. Course-specific payment screens remain backed by the shared audited finance ledger rather than a duplicate LMS payment store.
