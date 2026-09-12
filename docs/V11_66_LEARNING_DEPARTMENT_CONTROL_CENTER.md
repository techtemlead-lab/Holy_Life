# V11.66 — Learning Department Control Center & Real Paid Course Operations

V11.66 turns the learning area from a collection of separate screens into a department-level operating workspace.

## Department control center

`/admin/learning` is the operational home for the course department. It brings together:

- course publishing state;
- active and completed learners;
- average progress;
- assignments and quizzes;
- certificates and pending review moderation;
- learning-only payment totals when the signed-in admin has finance permission;
- configured online provider availability without exposing credentials;
- direct access to every course-management workspace.

## Real payment operation

The learning department continues to use the shared audited finance ledger rather than inventing a second course-payment database.

Paid-course flow:

1. student enrolls;
2. a `LEARNING / CourseEnrollment` payment account is reconciled;
3. course content stays locked until verified payment is complete;
4. the student can submit a manual reference for finance verification;
5. bKash and/or SSLCOMMERZ can be used when the production provider is configured;
6. admin course payment pages can be filtered to an individual course;
7. invoices, receipts, revalidation and refund records stay in the canonical finance system.

V11.66 changes the curated Linux course from the original free demonstration price to an editable introductory price of **BDT 999**, with **BDT 1,499** as compare-at price. The data migration only changes that course while its price is still zero, so an admin price change made before migration is not overwritten.

## Full course controls

The department now has connected control over:

- courses and commercial settings;
- categories and instructors;
- modules, lessons, content and resources;
- assignments and submission review;
- quizzes and questions;
- enrollments and access cancellation/reactivation;
- payment accounts, online attempts and transaction history filtered per course;
- certificates;
- review moderation;
- department reporting.

## Safety

- No duplicate payment subsystem is introduced.
- No payment-provider credentials are stored in course records or UI.
- Review and enrollment status mutations are same-origin protected, permission checked and audited.
- Completed enrollment history cannot be reopened from the simple access-control action.
- Existing archived V11.64 courses stay archived.
- The V11.65 assignment system remains intact.
