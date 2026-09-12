# V11.65 — Advanced LMS Assignments + Real Linux/DevOps/Security Course

## Purpose

V11.65 closes the only material Phase 2 proposal gap confirmed by the V11.64 907-file forensic audit: the LMS assignment workflow. It also publishes one real, production-visible course built around the five YouTube training sources supplied for Holy Life.

## Proposal coverage after V11.65

- Phase 1: **100.00%**
- Phase 2: **100.00%**
- Combined functional proposal coverage: **100.00%**

This score refers to software/functionality coverage. Production provider/account approval for payment, SMS and WhatsApp remains an operational/external boundary exactly as recorded in the earlier audit.

## Advanced assignment workflow

V11.65 adds a first-class learning-assignment domain:

- Admin/Course Manager assignment create and edit.
- `DRAFT`, `PUBLISHED`, and `ARCHIVED` lifecycle.
- Course-wide, module-linked, or lesson-linked assignments.
- Due date, required/optional state, maximum score, passing score and maximum attempts.
- Text submission and optional file submission.
- Private DB-backed assignment evidence; files are never placed in a public upload directory.
- TXT, Markdown, PDF, ZIP and DOCX validation with a 10 MB ceiling and basic file-signature checks.
- Late submission tracking.
- Submission attempt history.
- Instructor/Admin review with score and feedback.
- `SUBMITTED`, `REVIEWED`, and `NEEDS_REVISION` submission states.
- Student dashboard assignment list.
- Course player and public course curriculum assignment visibility.
- Student review notification.
- RBAC enforcement through `learning.assessments.assignment.manage`.
- Audit events for create/update/status/review/submission activity.
- Paid-course access enforcement before assignment access/submission.
- Certificate issuance blocks when a published required assignment does not yet have a passing reviewed attempt.
- Authenticated owner/reviewer-only file download with `private, no-store` and `nosniff` headers.

## Real course published by this migration

**Course:** `Linux for DevOps & Security - Practical Bootcamp`  
**Slug:** `linux-devops-security-practical-bootcamp`  
**V11.65 launch price:** Free / BDT 0

> V11.66 supersedes the launch price with an editable introductory paid-course example: BDT 999, compare-at BDT 1,499. Payment continues through the canonical Holy Life finance ledger.  
**Level:** All levels  
**Language:** English + Bangla learning guidance  
**Certificate:** Enabled  
**Self enrollment:** Enabled

The course is a Holy Life curated learning path. The underlying videos remain hosted on YouTube and owned by their original publishers. Holy Life does not download, mirror, redistribute, or claim ownership of the video content.

### Source lessons

1. **Linux Full Course - 10 Hours [2026] | Linux Tutorial For Beginners**  
   Source: Edureka  
   Original: `https://www.youtube.com/watch?v=oDgkM7G8ezU`

2. **Linux For DevOps In One Shot | Complete Beginners to Advanced Linux**  
   Source: Shubham Londhe  
   Original: `https://www.youtube.com/watch?v=e01GGTKmtpc`

3. **Introduction to Linux - Full Course for Beginners**  
   Source: freeCodeCamp.org  
   Original: `https://www.youtube.com/watch?v=sWbUDq4S6Y8`

4. **Linux Tutorial For Beginners | Complete Linux Course for DevOps**  
   Original: `https://www.youtube.com/watch?v=ldgl9Bd3lLg`

5. **Hackers Warmup- 1 | Ethical Hacking Course in Bangla**  
   Original: `https://www.youtube.com/watch?v=1Pou5BB0JHQ`

The lesson player converts supported YouTube URLs to a privacy-enhanced `youtube-nocookie.com` embed and still exposes an explicit link to the original YouTube page. The production CSP allows only that privacy-enhanced frame origin for external course video frames.

## Course learning structure

The five source videos are intentionally organized into five modules instead of being presented as an unstructured playlist:

1. Linux Foundation Deep Dive.
2. Linux for DevOps Operations.
3. Linux Core Reinforcement.
4. Complete Linux for DevOps Practice.
5. Security Mindset Warm-up.

Known durations are only stored where source metadata was reliable. Unknown durations are left at `0`; V11.65 does not invent metadata.

## Practical work

The course ships with three published, required assignments:

1. **Linux Workspace & Command-Line Evidence** — safe command-line and filesystem practice.
2. **Users, Permissions, Networking & Text Processing Lab** — users/groups, permissions, networking, grep/find/sed/awk and LVM concepts.
3. **Capstone: Secure Linux DevOps Operations Runbook** — a defensive, authorized operations runbook with an explicit security-testing authorization boundary.

Assignment text explicitly prohibits submitting passwords, private keys, tokens, API secrets or sensitive production/customer data.

## Knowledge check

The course includes a published **Linux for DevOps Final Knowledge Check**:

- 10 questions.
- 70% passing score.
- Maximum 3 attempts.
- Topics include Linux configuration, permissions, grep/find, LVM, logs, least privilege, safe labs and authorized security practice.

## Security and copyright boundaries

- Videos remain external YouTube content.
- No video binary is stored in Holy Life.
- Assignment uploads are private and access controlled.
- Security-related practice is limited to owned or explicitly authorized systems/labs.
- The course does not grant authorization to probe third-party systems.
- User submissions must not contain credentials or production secrets.

## Migration behavior

The V11.65 migration is additive:

- creates assignment enums and tables;
- adds indexes and foreign keys;
- inserts one new technology course/category/instructor learning path;
- inserts five modules, five lessons and original-source resources;
- inserts three assignments;
- inserts one 10-question quiz.

V11.64 archived courses remain archived and their learning/payment/history data remains preserved. No existing course is hard-deleted or republished.
