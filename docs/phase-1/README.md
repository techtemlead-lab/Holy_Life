# Phase 1 — Design System and Application Layout

## Goal

Create one consistent interface foundation before authentication and business CRUD are connected.

## Delivered surfaces

1. Public website
2. Unified member dashboard
3. Operational Admin panel
4. Owner-only Super Admin panel

## Navigation rule

Only the navigation pattern is inspired by the existing school-management project. Holy Life keeps its own visual identity and module structure.

Maximum hierarchy:

```text
Section
└── Subsection
    └── Sub-subsection
```

A fourth sidebar level is prohibited because it damages scanning, mobile usability, and permission discoverability.

## Department separation

- Healthcare: green accent
- Learning: indigo accent
- E-commerce: warm amber accent

Color supports recognition. It does not replace labels, icons, statuses, or headings.

## Scope boundary

Phase 1 includes sample business data to demonstrate layout states. Phase 2 now makes authentication and protected panel access live, but appointment, order, course, and granular permission-management workflows remain future business phases.
