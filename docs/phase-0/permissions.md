# Authorization Model

## Permission key format

`department.module.resource.action`

Examples:

- `healthcare.appointments.appointment.view`
- `healthcare.appointments.appointment.manage`
- `commerce.catalog.product.publish`
- `commerce.orders.refund.approve`
- `learning.courses.lesson.edit`
- `website.cms.section.publish`
- `system.authorization.permission.manage`

## Permission levels

1. Department
2. Module
3. Resource
4. Action

## Standard actions

- view
- create
- edit
- delete
- manage
- assign
- approve
- publish
- import
- export
- refund
- configure

## Enforcement requirements

- Server-side authorization is mandatory for every protected operation.
- Navigation visibility is derived from permissions but is not a security boundary.
- Sensitive patient-data reads create audit events.
- Permission changes create immutable audit events.
- Record ownership and assignment constraints may be stored as JSON constraints on a role permission.

## Owner-only actions

These permissions are never delegated to Master Admin:

- Change or delete the Super Admin owner
- Disable owner security controls
- Destroy all backups
- Replace root encryption or signing secrets
- Bypass audit recording
