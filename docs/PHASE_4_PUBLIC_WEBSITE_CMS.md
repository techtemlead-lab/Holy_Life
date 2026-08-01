# Phase 4 — Public Website CMS

Phase 4 converts the public Holy Life website from hard-coded pages into an owner-controlled structured CMS while preserving the Phase 3 authorization model.

## Delivered capabilities

- Published, draft, and archived page lifecycle.
- Protected system pages and owner-created custom pages.
- Header/footer navigation control and ordering.
- Structured sections: hero, rich text, feature grid, card grid, statistics, call-to-action, FAQ, and contact.
- Metadata, canonical path, SEO title, and SEO description.
- Page revisions with safe restore.
- HTTPS media URL library with required alt text.
- Brand/support settings.
- Permission-aware CMS pages and server-side authorization.
- Audit records for page creation, update, and publishing.
- Idempotent default website seed.

## Public defaults

Home, About, Doctors, Appointment, Programs, Courses, Shop, Blog, Contact, Privacy, and Terms are seeded. Legal starter text must be reviewed by qualified legal counsel before client launch.

## Routes

- `/admin/website`
- `/admin/website/pages/create`
- `/admin/website/pages/[pageId]`
- `/admin/website/media`
- `/admin/website/settings`
- `/[slug]` for custom public pages

## Security

The UI does not grant authority. Every CMS write endpoint checks same-origin requests, the active authenticated session, and the required permission. Reserved application slugs cannot be claimed by CMS pages. System pages cannot be archived or renamed.
