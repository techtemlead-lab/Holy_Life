# Product Requirements Baseline

## Product goal

Holy Life will provide one integrated platform for public healthcare access, online learning, and health-product shopping. A public user will use one account and one dashboard across all three departments.

## Primary surfaces

### Public website

- Home
- Doctors and services
- Appointment
- Courses
- Shop
- Programs
- Blog
- About
- Contact
- Login and registration

### Unified user dashboard

- Overview
- Healthcare
- Learning
- Shopping
- Notifications
- Support
- Profile and security

### Admin Panel

Operational panel. Every menu, page, record, and action is authorized by explicit permissions.

### Super Admin Panel

Owner-only control plane for administrators, roles, permissions, public website configuration, user-dashboard configuration, audit, security, and system settings.

## Administrative model

- Super Admin is the immutable project owner authority.
- Master Admin may receive full operational access but cannot control owner identity or owner-only security actions.
- Custom Admin receives granular permissions.
- Permissions are enforced in server code, not only by hiding navigation.

## Navigation rule

The internal navigation may use at most three levels:

1. Section
2. Subsection
3. Sub-subsection

Tabs are used for related views inside the same record or module. Deeper sidebar nesting is prohibited.

## Design rule

Internal panels prioritize hierarchy, readable grouping, form structure, data separation, and predictable navigation. The public website may use stronger branding and controlled color.
