# Phase 5 — Doctor and Appointment Operations

Phase 5 converts the public appointment placeholder into a database-backed healthcare workflow. It follows the existing Holy Life modular-monolith architecture, Prisma/PostgreSQL persistence, server-side RBAC, audit logging, and immutable CI/CD deployment.

## Delivered scope

### Doctor directory

- Medical departments with create, edit, archive, active ordering, and doctor/history safeguards.
- Doctor profile, code, slug, designation, specialization, qualification, experience, fees, image URL, room, location, public visibility, featured order, and archive state.
- Public doctor profile and appointment links.
- Permission-protected create, edit, archive, and schedule management.

### Schedule and availability

- Recurring weekly windows.
- Configurable slot duration and per-slot patient capacity.
- Optional break range.
- Date-specific available, blocked, partial-block, and leave overrides.
- Live slot calculation from schedule, overrides, and existing bookings.

### Appointment workflow

- Authenticated and verified public booking.
- Reception/admin booking.
- Pending, confirmed, checked-in, in-consultation, completed, cancelled, and no-show states.
- Valid status-transition enforcement.
- Admin rescheduling against recalculated availability.
- Patient self-cancellation for pending/confirmed appointments.
- Serial number, appointment code, fee snapshot, payment-status update, source, and audit history.
- Print-friendly appointment slip.
- Serializable booking transaction and unique doctor/date/time/capacity slot protection.

### Patient and dashboard surfaces

- Patient identity record created or reused during booking.
- Admin patient directory with appointment count and latest visit.
- User dashboard upcoming/history/detail views.
- Admin dashboard live doctor, patient, appointment, and queue metrics.

## Main routes

Public:

- `/appointment`
- `/appointment/success`
- `/doctors/[slug]`

Member dashboard:

- `/dashboard/healthcare/appointments`
- `/dashboard/healthcare/appointments/upcoming`
- `/dashboard/healthcare/appointments/history`
- `/dashboard/healthcare/appointments/[appointmentId]`

Admin:

- `/admin/healthcare/departments`
- `/admin/healthcare/doctors`
- `/admin/healthcare/doctors/create`
- `/admin/healthcare/doctors/[doctorId]`
- `/admin/healthcare/schedules`
- `/admin/healthcare/appointments`
- `/admin/healthcare/appointments/create`
- `/admin/healthcare/appointments/[appointmentId]`
- `/admin/healthcare/patients`

## Seed data

The idempotent seed creates three medical departments, three demonstration doctor profiles, and recurring weekly schedules. Existing users and passwords are not overwritten.

## Out of scope for this phase

- Prescription and clinical encounter records.
- Medical files, diagnoses, laboratory data, and sensitive clinical notes.
- Online payment gateway settlement.
- SMS, WhatsApp, or email delivery.
- Video consultation.

Those features require their own privacy, authorization, provider, and reconciliation gates.
