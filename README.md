# Holy Life Platform — প্রজেক্টটি কীভাবে কাজ করে (Step-by-Step বাংলা গাইড)

**Holy Life** হলো একটি সম্পূর্ণ **Doctor-led Preventive Healthcare, Telemedicine, Fitness, Nutrition, Wellness Coaching, E-Learning (LMS), এবং Healthy E-commerce** প্ল্যাটফর্ম। এটি একসাথে তিনটি আলাদা ইন্টারফেস (পাবলিক ওয়েবসাইট + মেম্বার ড্যাশবোর্ড, ডাক্তার/স্টাফ অ্যাডমিন প্যানেল, এবং ওনার সুপার অ্যাডমিন প্যানেল) এবং একটি ইউনিফাইড PostgreSQL ডেটাবেজ ব্যবহার করে চলে।

---

## ১. প্রজেক্টের প্রযুক্তি ও আর্কিটেকচার (Tech Stack)

- **ফ্রন্টএন্ড ও ব্যাকএন্ড (Full-stack):** Next.js 16 (App Router) + React 19 + Strict TypeScript
- **ডেটাবেজ ও ORM:** PostgreSQL 17 + Prisma 7 ORM (`prisma/schema.prisma`)
- **ডিজাইন ও থিম:** কাস্টম CSS সিস্টেম (`src/app/globals.css`, `src/app/admin/doctor-workspace.css`, `src/app/dashboard/member-dashboard.css`, `src/components/home/home-experience.css`), বাংলা (`BN`) ও ইংরেজি (`EN`) দ্বিভাষিক সাপোর্ট এবং **Light / Dark Mode**
- **কন্টেইনার আর্কিটেকচার (`compose.yaml`):**
  1. **`db` সার্ভিস:** PostgreSQL 17 ডেটাবেজ চালায় এবং ডেটা `holy_life_postgres_data` ভলিউমে স্থায়ীভাবে রাখে।
  2. **`migrate` সার্ভিস:** ডেটাবেজ হেলদি হলে স্বয়ংক্রিয়ভাবে সব Prisma মাইগ্রেশন চালায় এবং `prisma/seed.ts` দিয়ে প্রারম্ভিক ডেটা/কোর্স/ডাক্তার/পণ্য/রোল সিড করে।
  3. **`app` সার্ভিস:** Next.js প্রোডাকশন সার্ভার (`http://localhost:3000`) চালু করে।

---

## ২. ইউজার রোল ও ৩টি আলাদা প্যানেল

| প্যানেল | রুট | কারা ব্যবহার করে | কাজ কী |
| --- | --- | --- | --- |
| **পাবলিক ওয়েবসাইট** | `/` | সাধারণ ভিজিটর ও রোগী | হিরো ওভারভিউ, ডাক্তার ডিরেক্টরি (`/our-expertise`), অ্যাপয়েন্টমেন্ট বুকিং (`/appointment`), কোর্স (`/courses`), শপ (`/shop`), ব্লগ (`/blog`) |
| **মেম্বার ড্যাশবোর্ড** | `/dashboard` | রোগী, শিক্ষার্থী ও ক্রেতা | অ্যাপয়েন্টমেন্ট দেখা ও পেমেন্ট করা, ভিডিও কনসালটেশনে যোগ দেওয়া, ডিজিটাল প্রেসক্রিপশন ডাউনলোড, কোর্স করা, অর্ডার ও ইনভয়েস/রিসিট প্রিন্ট |
| **অ্যাডমিন / ডাক্তার প্যানেল** | `/admin` | ডাক্তার ও অপারেশনাল স্টাফ (RBAC নিয়ন্ত্রিত) | ডাক্তারের শিডিউল, রোগীর অ্যাপয়েন্টমেন্ট পরিচালনা, **Telemedicine Prescription Pad**, পণ্য/অর্ডার, কোর্স ও পেমেন্ট ভেরিফিকেশন |
| **সুপার অ্যাডমিন প্যানেল** | `/super-admin` | প্ল্যাটফর্ম মালিক (Owner Only) | অ্যাডমিন তৈরি/সাসপেন্ড, রোল ও পারমিশন ম্যাট্রিক্স, প্যানেল ও ন্যাভিগেশন কন্ট্রোল, সিকিউরিটি সেটিংস, অডিট লগ, ব্যাকআপ |

---

## ৩. প্রজেক্টটি ধাপে ধাপে কীভাবে কাজ করে (Step-by-Step Flow)

### ধাপ ১ — অথেনটিকেশন, সেশন ও সিকিউরিটি
1. ইউজার `/register` বা `/login` (অথবা স্টাফ `/admin-login`, ওনার `/super-admin`) পেজ দিয়ে ইমেইল বা বাংলাদেশি মোবাইল নম্বর দিয়ে সাইন ইন করেন।
2. পাসওয়ার্ড `scrypt` ও ইউনিক সল্ট দিয়ে হ্যাশ করা হয়; লগইনের পর ডেটাবেজে **Opaque HttpOnly Session Token** তৈরি হয় (ব্রুট-ফোর্স আটকাতে ডেটাবেজ-ভিত্তিক লগইন থ্রটলিং ও CSRF/Same-Origin প্রোটেকশন চালু থাকে)।
3. প্রতিটি রিকোয়েস্টে সার্ভার-সাইড সেশন ও `RBAC Permission + Data Scope` (`OWN`, `ASSIGNED`, `DEPARTMENT`, `ALL`) যাচাই হয়।

---

### ধাপ ২ — ডাক্তার অ্যাপয়েন্টমেন্ট → পেমেন্ট → মিটিং → ডিজিটাল প্রেসক্রিপশন (Core Flow)
1. **অ্যাপয়েন্টমেন্ট বুকিং:**
   - রোগী `/our-expertise` বা `/appointment` পেজে গিয়ে ডাক্তার, তারিখ এবং অনলাইন/চেম্বার স্লট সিলেক্ট করে বুকিং করেন (স্লট ক্যাপাসিটি ডেটাবেজে কনকারেন্সি-সেফভাবে লক হয়)।
   - বুকিংয়ের সাথে সাথেই ফিন্যান্স মডিউলে একটি `PaymentAccount` ও ইনভয়েস তৈরি হয়।
2. **পেমেন্ট সম্পন্ন করা (`bKash` / `SSLCommerz` / `Manual`):**
   - রোগী `/dashboard/healthcare/appointments` বা `/dashboard/payments` পেজে গিয়ে `Pay now` বাটনে ক্লিক করলে **Appointment Pay Modal** খোলে।
   - সেখানে **bKash**, **SSLCommerz** (সার্ভার-সাইড ওয়েবহুক/কলব্যাক ভেরিফিকেশনসহ) অথবা ম্যানুয়াল ট্রানজ্যাকশন রেফারেন্স দিয়ে পেমেন্ট করা যায়।
   - একই সারিতে `Invoice` বা `Receipt` বাটনে ক্লিক করলে মডালে ডকুমেন্ট ওপেন হয় এবং ১-ক্লিকে **১টি সিঙ্গেল A4 পেজে** প্রিন্ট বা PDF সেভ করা যায়।
3. **ডাক্তারের স্ট্যাটাস ও মিটিং লিংক:**
   - ডাক্তার `/admin/healthcare/appointments/[appointmentId]` পেজ থেকে ভিজিট `Confirm` করেন এবং অনলাইন কনসালটেশনের জন্য মিটিং লিংক/নির্দেশনা সেট করেন।
   - রোগী ভিজিটে এলে বা যুক্ত হলে ডাক্তার ধাপে ধাপে স্ট্যাটাস `Check-in` → `In consultation` → `Completed` করেন।
4. **Telemedicine Prescription Pad ও ১-পেজ A4 প্রিন্ট:**
   - ডাক্তার রোগীর পেজ `/admin/healthcare/patients/[patientId]` অথবা `/admin/healthcare/prescriptions/library` থেকে **২-কলাম A4 Telemedicine Prescription Pad** ব্যবহার করে ওষুধ সার্চ, অ্যালার্জি কনফ্লিক্ট চেক, ক্লিনিক্যাল প্রিসেট ও উপদেশ লিখে **প্রেসক্রিপশন ড্রাফট সেভ** বা **১ পেজে A4 প্রিন্ট** করেন।
   - প্রেসক্রিপশন `Sign & Lock` হয়ে গেলে সেটি অপরিবর্তনীয় (immutable) হয়ে যায়; পরবর্তীতে সংশোধন দরকার হলে অডিট ট্রেইলসহ নতুন **Revision** তৈরি হয়।
   - রোগী তাঁর ড্যাশবোর্ডের `/dashboard/healthcare/prescriptions` থেকে সাইনড প্রেসক্রিপশন দেখতে, প্রিন্ট করতে এবং PDF ডাউনলোড করতে পারেন।

---

### ধাপ ৩ — হেলদি শপ (E-commerce) ও স্টক লেজার
1. ক্রেতা `/shop` থেকে পণ্য ব্রাউজ করে কার্টে (`/cart`) যোগ করেন এবং `/checkout` পেজে শিপিং ও কুপন দিয়ে অর্ডার কনফার্ম করেন।
2. অর্ডার হওয়ার সাথে সাথেই পণ্যের **Stock Ledger**-এ স্টক রিজার্ভ হয়।
3. অনলাইন পেমেন্ট (bKash / SSLCommerz) অসম্পূর্ণ রেখে চলে গেলে নির্দিষ্ট সময় পর এক্সপায়ারি জব স্বয়ংক্রিয়ভাবে অর্ডার ক্যানসেল করে স্টক রিস্টক করে।
4. ক্রেতা `/dashboard/shopping/orders` থেকে অর্ডার ট্র্যাকিং, ইনভয়েস প্রিন্ট এবং রিফান্ড অনুরোধ করতে পারেন; অ্যাডমিন `/admin/commerce/refunds` থেকে রিফান্ড প্রক্রিয়া করেন।

---

### ধাপ ৪ — কোর্স ও লার্নিং (LMS)
1. ভিজিটর `/courses` থেকে হেলথ ও ওয়েলনেস কোর্স দেখে এনরোল করেন (পেইড কোর্সে ফিন্যান্স পেমেন্ট গেট পাস হওয়ার পর অ্যাক্সেস চালু হয়)।
2. শিক্ষার্থী `/dashboard/learning/courses` থেকে ভিডিও/পাঠ সম্পন্ন করেন, কুইজ ও অ্যাসাইনমেন্ট (`/dashboard/learning/assignments`) জমা দেন এবং পাস করলে স্বয়ংক্রিয়ভাবে **Certificate** (`/dashboard/learning/certificates`) পান।

---

### ধাপ ৫ — ওয়েলনেস প্রোগ্রাম ও হেলথ ট্র্যাকিং
1. মেম্বাররা `/dashboard/healthcare/programs` ও `/dashboard/healthcare/records` থেকে কোচ-নির্দেশিত ওয়েলনেস মাইলস্টোন, ওজন/BMI/BP/গ্লুকোজ লগ ও **Transformation Report** ট্র্যাক ও প্রিন্ট করতে পারেন।

---

### ধাপ ৬ — অ্যাডমিন ও প্রোডাকশন অপারেশন (CMS, মেসেজিং, অ্যানালিটিক্স ও লঞ্চ গেট)
- **ওয়েবসাইট ও ব্লগ CMS:** `/admin/website` থেকে হোমপেজ, প্রাইভেসি/টার্মস ও ব্লগ পোস্ট প্রকাশ করা হয়।
- **মেসেজিং (Email / SMS / WhatsApp):** নোটিফিকেশন ও ক্লিনিক্যাল রিমাইন্ডার ডেটাবেজ আউটবক্সের মাধ্যমে পাঠানো হয়; WhatsApp কুইক অ্যাকশন দিয়ে ডাক্তার/স্টাফ রোগীর সাথে সরাসরি যোগাযোগ করতে পারেন।
- **অ্যানালিটিক্স, অডিট ও ব্যাকআপ:** `/admin/analytics`, `/super-admin/audit`, ও `/super-admin/backup` থেকে আয়, রোগী/কোর্স/পণ্য রিপোর্ট এবং এনক্রিপ্টেড ব্যাকআপ অবস্থা দেখা যায়।
- **Launch Readiness Gate:** `/admin/launch-readiness` পেজে সব টেকনিক্যাল, সিকিউরিটি, লিগ্যাল ও UAT শর্ত পূর্ণ না হওয়া পর্যন্ত প্রোডাকশন লঞ্চ স্ট্যাটাস নিরাপদে **LAUNCH BLOCKED** থাকে।

---

## ৪. প্রজেক্ট চালানো ও যাচাই করার কমান্ডসমূহ

### Docker দিয়ে চালানো ও বন্ধ করা
```powershell
# প্রজেক্ট বিল্ড ও চালু করা
docker compose up -d --build

# লগ দেখা
docker compose logs -f app

# ডেটাবেজ ভলিউম অক্ষুণ্ণ রেখে বন্ধ করা
docker compose down
```

### কোড কোয়ালিটি, টেস্ট ও সিকিউরিটি যাচাই
```powershell
# TypeScript ও ESLint চেক
npm run typecheck
npm run lint

# ইউনিট ও স্ট্যাটিক টেস্ট (৭৪০টি টেস্ট কেস)
npm run test

# লাইভ PostgreSQL DB + HTTP E2E ইন্টিগ্রেশন টেস্ট (Docker DB ও App চালু থাকা অবস্থায়)
npm run test:integration

# সিক্রেট স্ক্যান
python scripts/secret-scan.py .
```

### বিস্তারিত ডকুমেন্টেশন লিংক
- রোল ও ফিচার বিস্তারিত তালিকা: `FEATURES_AND_ROLES_GUIDE.md`
- বাকি কাজ ও চেকলিস্ট: `REMAINING_TASKS_README.md`
- প্রোডাকশন ভ্যালিডেশন ও হ্যান্ডওভার: `VALIDATION.md` ও `docs/` ফোল্ডার

---

## English Technical & Phase Reference (Legacy Archive)

# Holy Life Platform — Phase 0 + Phase 1 + Phase 2

This package combines the project foundation, the approved layout system, and the authentication/security foundation into one Docker-based project.

## Included

### Phase 0 — Architecture and data foundation

- Next.js App Router with strict TypeScript
- PostgreSQL 17 and Prisma ORM
- Docker Compose services for PostgreSQL, migration/seed, and the application
- Modular-monolith module map for Healthcare, E-commerce, Learning, Website, and System
- Super Admin, Master Admin, custom-role, permission, navigation, CMS-section, setting, and audit-log data models
- Initial and Phase 2 database migrations
- Idempotent seed data
- Database-aware `/api/health` endpoint
- Architecture decision to defer Kubernetes

### Phase 1 — UX, layouts, and navigation

- Public home, appointment, course, and shop pages
- Unified member dashboard
- Operational Admin panel shell
- Owner-only Super Admin panel shell
- Three-level navigation pattern: section → subsection → sub-subsection
- Accordion sidebar, active state, breadcrumb, horizontal tabs, grouped forms/tables, filters, cards, status badges, loading/empty patterns, and mobile drawer
- Separate but restrained visual accents for Healthcare, Learning, and E-commerce

### Phase 2 — Authentication, users, and security

- Registration with email and/or Bangladesh mobile number
- Email/phone normalization and duplicate prevention
- Scrypt password hashing with per-password random salt
- Password policy and confirmation validation
- Login with email or phone
- Database-backed login throttling
- Contact verification with a six-digit code or secure one-time link
- Resend cooldown and maximum verification attempts
- Forgot/reset password by code or secure one-time link
- Opaque, hashed, HttpOnly database sessions
- Session limit, history, self-revocation, and force logout
- Immediate session invalidation when an account is suspended or a password changes
- Member, Admin, Master Admin, and owner-only Super Admin access boundaries
- Owner account protection against self-suspension and unsafe owner changes
- Authentication/security audit log
- Security response headers and same-origin form protection
- Real protected `/dashboard`, `/admin`, and `/super-admin` layouts
- Local log delivery plus a provider-neutral production webhook adapter for email/SMS delivery
- Authentication primitive tests

## Scope boundary

Phase 2 makes identity, verification, session, account status, and panel access real. Appointment, patient, prescription, product/order, payment, and LMS CRUD workflows are still placeholders and belong to their business implementation phases.

Granular role assignment and the full permission-management UI are not falsely presented as complete. The Phase 0 data model supports them, while their management workflows belong to the next permission phase.

## Requirements

- Docker Engine with Docker Compose v2, or Docker Desktop
- At least 4 GB free RAM recommended for the first image build
- Internet access during the first Docker build so npm packages and container images can be downloaded
- Ports `3000` and `5433` available, or changed in `.env`

Kubernetes is not required for this release.

## Run once with Docker

### Ubuntu

```bash
cd ~/Downloads
unzip -o holy-life-phase-0-1-2.zip
cd holy-life-phase-0-1-2
chmod +x RUN_UBUNTU.sh STOP_UBUNTU.sh
./RUN_UBUNTU.sh
```

### Windows PowerShell

```powershell
Set-Location "$HOME\Downloads"
Expand-Archive -Path .\holy-life-phase-0-1-2.zip -DestinationPath . -Force
Set-Location .\holy-life-phase-0-1-2
Set-ExecutionPolicy -Scope Process Bypass
.\RUN_WINDOWS.ps1
```

The run script generates a private `.env`, starts PostgreSQL, applies migrations, seeds the development owner/member accounts, builds the Next.js application, waits for the health check, and prints the generated credentials.

## Open these routes

- Public website: `http://localhost:3000`
- Login: `http://localhost:3000/login`
- Register: `http://localhost:3000/register`
- Member dashboard: `http://localhost:3000/dashboard`
- Account security: `http://localhost:3000/dashboard/profile/security`
- Admin panel: `http://localhost:3000/admin`
- Super Admin panel: `http://localhost:3000/super-admin`
- Owner security control: `http://localhost:3000/super-admin/security`
- Audit log: `http://localhost:3000/super-admin/audit`
- Health check: `http://localhost:3000/api/health`

## Local verification and password-reset messages

The default local setting is:

```env
AUTH_DELIVERY_MODE=log
```

Verification codes and secure links are written to the application log:

```bash
docker compose logs -f app
```

`log` mode intentionally refuses to run when `APP_URL` is not localhost. Before production, configure a real delivery service through the webhook adapter:

```env
APP_URL=https://your-domain.example
AUTH_DELIVERY_MODE=webhook
AUTH_DELIVERY_WEBHOOK_URL=https://your-private-delivery-service.example/auth-message
AUTH_DELIVERY_WEBHOOK_SECRET=replace-with-a-private-secret
```

The webhook endpoint must deliver the supplied message through your approved email/SMS provider. Do not expose the webhook publicly without authentication, request validation, rate limiting, and monitoring.

## Stop without deleting data

Ubuntu:

```bash
./STOP_UBUNTU.sh
```

Windows:

```powershell
.\STOP_WINDOWS.ps1
```

Do not run `docker compose down -v` unless you intentionally want to delete the PostgreSQL volume.

## Development mode

Use Node.js 22 and Docker for PostgreSQL.

Ubuntu:

```bash
chmod +x scripts/bootstrap-ubuntu.sh
./scripts/bootstrap-ubuntu.sh
npm run dev
```

Windows PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\bootstrap-windows.ps1
npm run dev
```

## QA commands

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run qa
```

## Production risks to resolve before launch

- Replace development owner/member credentials and protect `.env`.
- Configure HTTPS and set `APP_URL` to the final HTTPS origin.
- Enable `TRUST_PROXY=true` only behind a trusted reverse proxy that overwrites forwarded-IP headers.
- Connect an approved email/SMS delivery provider; local log mode is forbidden outside localhost.
- Add off-server encrypted backups and perform restore tests.
- Add observability, alerting, retention/cleanup jobs for expired sessions/challenges/throttles, and incident procedures.
- Complete the granular role/permission administration phase before delegating admin access.
- Never share patient or prescription data until module-level authorization and sensitive-data audit tests are complete.

## Data and credential safety

- `.env` is generated only when absent and is excluded from Git and Docker build context.
- PostgreSQL data is stored in the `holy_life_postgres_data` named volume.
- Seed reruns do not overwrite an existing account password.
- Preserve the original `.env` when preserving the Docker volume. Deleting `.env` while keeping the existing volume can make newly generated credentials inconsistent with the existing database.

## Documentation

- Phase 0: `docs/phase-0`
- Phase 1: `docs/phase-1`
- Phase 2: `docs/phase-2`
- Validation status: `VALIDATION.md`

---

## Phase 3: RBAC and production delivery

Phase 3 adds production-oriented admin lifecycle management, role presets and custom roles, multiple-role assignment, nested permission matrix, data scopes, permission-aware navigation, server-side authorization, session refresh/revocation, invitation acceptance, audit history, Prisma migration and seed data, RBAC tests, GHCR CI/CD, Docker Compose production deployment, database backup/rollback scripts, and a Terraform learning target for the GitHub deployment environment.

Apply and validation commands are included in the Phase 3 replaceable patch. After the patch is applied, terminal-only infrastructure setup starts with:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\setup\SETUP_EVERYTHING.ps1
```

See `docs/PHASE_3_RBAC_AND_DEPLOYMENT.md` before the first live deployment.

---

## Phase 4 + Production DevOps Hardening

Phase 4 adds a structured Public Website CMS with page lifecycle, sections, navigation, SEO, media URLs, branding, revisions, RBAC, and audit-aware publishing.

Production operations support optional encrypted off-site backup and remote alerts. The current Holy Life demo VPS intentionally runs in local-only operations mode:

- five-minute application, database, disk, memory, load, and TLS monitoring in systemd/journald;
- daily local diagnostics snapshots;
- journald retention and diagnostics snapshots;
- Fail2ban, SSH rate limiting, key-only administration, unattended security updates, and hardened containers;
- repository secret scanning, dependency audit, pinned Trivy image scan, and SBOM artifacts;
- manual, approval-ready client production deployment;
- optional HCP Terraform remote state migration;
- terminal-only client installation and new-VPS disaster recovery.

### Apply and run

Use the replaceable ZIP's `APPLY_PHASE4_HARDENING_WINDOWS.ps1`, then run:

```powershell
Set-Location "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
Set-ExecutionPolicy -Scope Process Bypass
.\setup\RUN_PHASE4_AND_HARDENING.ps1
```

External object storage, Telegram/SMTP alerts, HCP Terraform, and automatic SSH lock are optional and are disabled on the current demo VPS by owner decision. They are not required for Phase 5.


---

## Phase 5: Doctor and Appointment Operations

Phase 5 adds database-backed medical departments, doctor profiles, recurring schedules, date-specific availability overrides, live appointment slots, public/member booking, receptionist booking, patient identity records, status workflow, rescheduling, cancellation, queue management, user appointment history, audit logs, and concurrency-safe capacity protection.

Primary routes:

```text
/appointment
/doctors/[slug]
/dashboard/healthcare/appointments
/admin/healthcare/doctors
/admin/healthcare/schedules
/admin/healthcare/appointments
/admin/healthcare/patients
```

Run the replace patch's `APPLY_PHASE5_WINDOWS.ps1`. The patch validates the baseline, creates a rollback copy, commits directly to `main`, watches GitHub Actions, deploys the exact image, and verifies the live health endpoint.

See `docs/PHASE_5_DOCTOR_APPOINTMENT.md`.


## Phase 6 E-commerce

Phase 6 adds transactional catalog, cart, checkout, stock ledger, order, refund, review and commerce reporting workflows. See `docs/PHASE_6_ECOMMERCE.md`.


## Phase 7
Course and Learning Management is available at `/courses`, `/dashboard/learning/courses`, and `/admin/learning/courses`.

## Phase 8 — Unified Public User Dashboard

Phase 8 unifies member-facing appointment, shopping, course, payment, notification, saved-item, profile, and address workflows under `/dashboard`.

Key routes:

```text
/dashboard
/dashboard/activity
/dashboard/notifications
/dashboard/payments
/dashboard/saved
/dashboard/profile
/dashboard/profile/addresses
```

Implementation and security boundaries are documented in `docs/PHASE_8_UNIFIED_DASHBOARD.md`.


## Phase 9 — local/manual finance and reporting

Phase 9 adds an auditable local payment ledger across healthcare, commerce, and
learning; user-submitted manual payment references; admin verification/refunds;
in-app notification management; revenue/transaction reports; CSV export; and
print-friendly reporting.

This deployment is intentionally **local/manual only**. It does not enable an
online payment gateway, email, SMS, push notifications, or external webhooks.

## Phase 10 — Messaging automation

The current platform also includes a DB-backed external messaging outbox, reusable communication templates, service/marketing campaigns, user channel preferences, signed provider webhook delivery, retry/backoff, delivery callbacks, and a Communication Manager role. External messaging is provider-neutral and disabled by default. See `docs/PHASE_10_MESSAGING_AUTOMATION.md` before enabling any provider.

## Phase 11 — Online payment gateway & automation

Phase 11 adds SSLCOMMERZ hosted checkout, signed IPN validation, mandatory server-side provider validation before ledger credit, idempotent `PaymentGatewayAttempt` records, missed-callback reconciliation, finance-admin revalidation, and member payment-result/history surfaces. The Phase 9 finance ledger remains the financial source of truth. The gateway is disabled by default and no provider credential is committed. See `docs/PHASE_11_ONLINE_PAYMENT_GATEWAY.md` before activation.

## Phase 12 — Advanced Healthcare & Prescription

Phase 12 adds longitudinal clinical profiles, per-appointment encounter notes, append-only vitals, versioned prescriptions, authenticated sign-and-lock, immutable signed history, print/PDF-ready prescription views, patient-owned health-record surfaces, and sensitive-data audit events. It reuses the healthcare RBAC permissions reserved in Phase 3. See `docs/PHASE_12_ADVANCED_HEALTHCARE.md`.

Phase 11 SSLCOMMERZ sandbox acceptance remains pending and is not represented as `phase-11-complete`; Phase 12 is based on the successfully deployed Phase 11 commit.


## Phase 13 — Reports, Analytics, Audit & Backup Hardening

Phase 13 adds cross-module platform analytics, ledger-backed revenue summaries, filtered audit exploration/export, and read-only backup/restore assurance. It hardens the existing encrypted restic backup system instead of introducing a second backup stack: PostgreSQL dumps use custom format, archive structure is checked before upload, restored dumps are checksum-verified, restore tests validate critical tables, and a weekly restic repository integrity check samples stored data.

Operational jobs report bounded status evidence into `OperationalRun` through a dedicated bearer-protected endpoint; the VPS reporter uses the loopback application listener by default. Backup encryption keys, database contents, and provider credentials are never stored in operational telemetry. Destructive restore remains terminal-only and still requires `CONFIRM_RESTORE=YES_RESTORE_HOLY_LIFE`; there is intentionally no browser restore button.

Primary routes:

```text
/admin/analytics
/admin/audit
/admin/operations/backups
```

See `docs/PHASE_13_ANALYTICS_AUDIT_BACKUP.md`. Phase 11 SSLCOMMERZ sandbox acceptance and Phase 12 clinical browser acceptance remain pending by project decision.

## Phase 14 — Final Production Readiness & Launch

Phase 14 turns launch readiness into a fail-closed operational gate instead of treating a successful deployment as client-launch approval. It adds `/admin/launch-readiness`, automated configuration/content/backup evidence checks, Primary Super Admin acceptance gates, production metadata/error surfaces, a deployment smoke gate, destructive-migration scanning, rollback-state hardening, and Holy-Life-only release-image retention.

Production safety additions include CSP/HSTS/private no-store headers, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, custom 404/global error recovery, GitHub Actions Node 24-compatible cache/artifact actions, and a deployment smoke suite that must pass health, metadata, security-header, private-cache, 404, and anonymous-admin checks before a release is accepted.

The launch dashboard intentionally remains **LAUNCH BLOCKED** while required production evidence is absent. In the current project state this includes the pending Phase 11 SSLCOMMERZ acceptance, Phase 12 clinical browser acceptance, Phase 13 analytics/audit/backup browser acceptance, reviewed legal/public content, production auth/payment configuration, and encrypted off-site backup/restore/repository evidence. Phase 13 local-only backup mode is valid for the current demo environment but is not treated as client-production launch-ready.

Image retention is scoped only to Holy Life repositories and keeps the current and previous application/migrator releases. It does not run a global Docker prune, delete volumes, backups, logs, other-project images, or build cache. Manual rollback requires `CONFIRM_ROLLBACK=YES_ROLLBACK_HOLY_LIFE`; successful rollback swaps current/previous release state, while database migrations remain forward-only.

See `docs/PHASE_14_PRODUCTION_READINESS.md`. **Code deployment is not launch approval.** No Phase 11, 12, or 13 completion tag is implied by Phase 14.
