# Holy Life — Phase 0 Foundation

## Status

Phase 0 baseline is prepared. It freezes the first architecture decisions and creates a runnable repository foundation. It does not implement authentication, appointments, commerce, courses, or final dashboard design.

## Confirmed product structure

1. Doctor Appointment and Patient Care
2. E-commerce
3. Course and Learning
4. Unified public user dashboard
5. Permission-controlled Admin Panel
6. Owner-only Super Admin Panel
7. CMS-controlled public website

## Confirmed technical structure

- Next.js App Router with TypeScript
- PostgreSQL
- Prisma ORM 7 stable line
- Docker Compose
- Modular monolith
- Single organization for the initial release
- One public account across healthcare, learning, and shopping
- Dynamic role and permission model
- Maximum three navigation levels: section, subsection, sub-subsection

## Phase 0 output

- Product scope and sitemap
- Module boundaries
- Authorization model
- Initial ERD
- Navigation hierarchy
- Architecture decision records
- Docker and database foundation
- Placeholder routes for public site, user dashboard, Admin, and Super Admin
- Database health endpoint

## Not included yet

- Login and registration
- Final UI design system
- Real Admin/Super Admin shell
- CRUD screens
- Payment gateway
- Messaging automation
- Production infrastructure
