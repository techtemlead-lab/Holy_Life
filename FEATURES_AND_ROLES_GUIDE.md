# Holy Life Platform — সম্পূর্ণ ফিচার, রোল ও পারমিশন গাইড

এই ডকুমেন্টে **Holy Life Platform (`v0.15.1`)**-এর সোর্স কোড (`src/app`, `src/lib/rbac/catalog.ts`, `src/lib/rbac/scope.ts`, `src/lib/auth/authorization.ts`, `prisma/schema.prisma`) যাচাই করে পুরো সিস্টেমের সব ফিচার, ৪টি প্যানেল সারফেস, ৫টি ডাটা স্কোপ, ১১৬টি পারমিশন এবং প্রতিটি রোলের বিস্তারিত দায়িত্ব ও সীমাবদ্ধতা বাংলায় সাজিয়ে দেওয়া হয়েছে।

---

## ১. প্রজেক্ট পরিচিতি (এক নজরে)

* **প্ল্যাটফর্মের ধরন:** Healthcare, Wellness, E-commerce, Learning (LMS), Blog/CMS, Finance ও Messaging-সমৃদ্ধ একটি পূর্ণাঙ্গ **Modular Monolith** ওয়েব অ্যাপ্লিকেশন।
* **টেক স্ট্যাক:** Next.js 16 (App Router), React 19, TypeScript 6, PostgreSQL 17, Prisma ORM 7 (`@prisma/adapter-pg`), Docker & Docker Compose।
* **প্রজেক্টের পরিধি:** ১৯৬টি API route, ৭১টি Prisma মডেল, ৩৭টি ডাটাবেস মাইগ্রেশন, বাংলা (`bn`) ও ইংরেজি (`en`) ভাষা (i18n) সাপোর্ট এবং `Light` / `Dark` / `System` থিম সাপোর্ট।
* **অ্যাক্সেস কন্ট্রোল (RBAC):** **১১৬টি Granular Permission**, **৫টি Data Scope**, **২০টি System Role Preset**, **Primary Super Admin (Owner)** এবং মালিকের তৈরি **Custom Roles**।

---

## ২. প্ল্যাটফর্মের ৪টি সারফেস ও লগইন বাউন্ডারি

নিরাপত্তার জন্য সিস্টেমের ৪টি সারফেস ও তাদের লগইন/অ্যাক্সেস আলাদা রাখা হয়েছে (`src/lib/auth/authorization.ts`):

1. **Public Website (`/`, `/our-expertise`, `/doctors`, `/appointment`, `/shop`, `/courses`, `/blog`, `/[slug]`):** লগইন ছাড়াই ভিজিট করা যায়।
2. **Member Dashboard (`/dashboard`):** সাধারণ মেম্বার/রোগী/ক্রেতা/শিক্ষার্থীদের জন্য। লগইন: `/login`, রেজিস্ট্রেশন: `/register`, কন্টাক্ট ভেরিফাই: `/verify`, পাসওয়ার্ড রিসেট: `/forgot-password`, `/reset-password`।
3. **Operational Admin Panel (`/admin`):** স্টাফ, ডাক্তার, কোচ ও ম্যানেজারদের জন্য। আলাদা লগইন: `/admin-login`, ইনভাইটেশন অ্যাকসেপ্ট: `/admin-invitation`, অ্যাডমিন পাসওয়ার্ড রিসেট: `/admin-forgot-password`, `/admin-reset-password`।
4. **Owner-Only Super Admin Panel (`/super-admin`):** শুধুমাত্র **`isSuperAdmin = true`** (Primary Owner)-এর জন্য সংরক্ষিত। এমনকি **`MASTER_ADMIN` রোলধারী অ্যাডমিনও `/super-admin`-এ ঢুকতে পারেন না**—ঢুকতে চাইলে `/admin?error=owner-access-required`-এ রিডাইরেক্ট হয়।

---

## ৩. প্রজেক্টের সব ফিচারসমূহ (মডিউল অনুযায়ী)

### ক. Authentication, Account Security ও RBAC
* ইমেইল ও/অথবা বাংলাদেশের মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন ও লগইন (ইমেইল/ফোন নরমালাইজেশন ও ডুপ্লিকেট রোধ)।
* Scrypt পাসওয়ার্ড হ্যাশিং (প্রতি পাসওয়ার্ডে র‍্যান্ডম সল্ট) ও পাসওয়ার্ড পলিসি।
* ৬-ডিজিট কোড বা ওয়ান-টাইম লিংকের মাধ্যমে কন্টাক্ট ভেরিফিকেশন ও পাসওয়ার্ড রিসেট (রিসেন্ড কুলডাউন ও সর্বোচ্চ চেষ্টা সীমা)।
* ডাটাবেস-ভিত্তিক লগইন থ্রটলিং (IP ও অ্যাকাউন্ট-ভিত্তিক লকআউট)।
* Opaque, হ্যাশড, HttpOnly ডাটাবেস সেশন; সর্বোচ্চ সক্রিয় সেশন সীমা, সেশন হিস্ট্রি, নিজের সেশন রিভোক ও অ্যাডমিন কর্তৃক ফোর্স লগআউট।
* পাসওয়ার্ড পরিবর্তন বা অ্যাকাউন্ট সাসপেন্ড হলে সাথে সাথে সব সেশন ইনভ্যালিড হয়ে যাওয়া।
* একইসাথে একাধিক রোল অ্যাসাইনমেন্ট, ইনভাইটেশন ওয়ার্কফ্লো, পারমিশন-ভিত্তিক ডায়নামিক নেভিগেশন এবং অডিট লগ।

### খ. Healthcare: Doctors, Appointments, Clinical Records ও Prescriptions
* **ডিপার্টমেন্ট ও ডাক্তার ম্যানেজমেন্ট:** মেডিকেল ডিপার্টমেন্ট (`/admin/healthcare/departments`), ডাক্তার প্রোফাইল ও ছবি (`/doctors/[slug]`, `/admin/healthcare/doctors`), সাপ্তাহিক শিডিউল ও নির্দিষ্ট তারিখের অ্যাভেইলেবিলিটি ওভাররাইড (`/admin/healthcare/schedules`)।
* **অ্যাপয়েন্টমেন্ট ও কিউ:** পাবলিক/মেম্বার ও রিসেপশনিস্ট অ্যাপয়েন্টমেন্ট বুকিং (`/appointment`, `/admin/healthcare/appointments/create`), কনফার্ম, রিসিডিউল, ক্যানসেল, ডাক্তার অ্যাসাইন, চেক-ইন/কিউ ও কনসালটেশন কমপ্লিশন, এবং প্রিন্ট ভিউ (`/admin/healthcare/appointments/[appointmentId]/print`)।
* **পেশেন্ট ও ক্লিনিক্যাল রেকর্ড:** পেশেন্ট আইডেন্টিটি প্রোফাইল (`/admin/healthcare/patients`), দীর্ঘমেয়াদি ক্লিনিক্যাল প্রোফাইল, প্রতি অ্যাপয়েন্টমেন্টের এনকাউন্টার নোট ও অ্যাপেন্ড-অনলি ভাইটালস (`/admin/healthcare/patients/records`, `/history`)।
* **ডিজিটাল প্রেসক্রিপশন:** ভার্সনড প্রেসক্রিপশন তৈরি ও ড্রাফট এডিট (`/admin/healthcare/prescriptions/create`), মেডিসিন ক্যাটালগ ও প্রেসক্রিপশন টেমপ্লেট লাইব্রেরি (`/admin/healthcare/prescriptions/library`), **Sign-and-Lock** (সাইন করার পর ইম্মিউটেবল/অপরিবর্তনীয়), রিভিশন ও আগের প্রেসক্রিপশনের সাথে তুলনা (`/admin/healthcare/prescriptions/compare`), A4 প্রিন্ট/PDF ভিউ এবং রোগীর নিজস্ব ড্যাশবোর্ডে সাইন করা প্রেসক্রিপশন ও হেলথ রেকর্ড অ্যাক্সেস (`/dashboard/healthcare/prescriptions`, `/dashboard/healthcare/records`)।

### গ. Wellness Programs
* ওয়েলনেস প্রোগ্রাম তৈরি ও ম্যানেজমেন্ট (`/admin/healthcare/programs`)।
* মাইলস্টোন সেট করা, অ্যাডমিন কর্তৃক মেম্বার অ্যাসাইন বা মেম্বারের সেলফ-এনরোলমেন্ট।
* নিয়মিত চেক-ইন, ওয়েট/হেলথ প্রগ্রেস ট্র্যাকিং, কোচ/ডাক্তার ফিডব্যাক, প্রাইভেট Before/After ছবি ও ট্রান্সফরমেশন রিপোর্ট (`/dashboard/healthcare/programs`, `/admin/healthcare/programs/[programId]/participants/[enrollmentId]/transformation-report`)।

### ঘ. E-commerce ও Inventory
* **ক্যাটালগ ও ইনভেন্টরি:** প্রোডাক্ট, মাল্টি-ভ্যারিয়েন্ট, প্রোডাক্ট ছবি, ক্যাটাগরি, ব্র্যান্ড, এবং স্টক মুভমেন্ট লেজার (`/shop`, `/shop/[slug]`, `/admin/commerce/products/*`, `/admin/commerce/products/inventory`)।
* **শপিং ও চেকআউট:** কার্ট (`/cart`), অ্যাড্রেস বুক, শিপিং মেথড ও চার্জ (`/admin/commerce/settings`), কুপন ও রিডেম্পশন (`/admin/commerce/coupons`), চেকআউট (`/checkout`) এবং অর্ডার কনফার্মেশন (`/order-success`)।
* **অর্ডার, রিফান্ড ও রিভিউ:** অর্ডার স্ট্যাটাস ওয়ার্কফ্লো ও স্ট্যাটাস হিস্ট্রি, প্রিন্ট ইনভয়েস (`/admin/commerce/orders/[orderId]/invoice`), অর্ডার ক্যানসেল ও রিফান্ড অ্যাপ্রুভাল, প্রোডাক্ট রিভিউ মডারেশন (`/admin/commerce/reviews`) এবং কমার্স রিপোর্ট (`/admin/commerce/reports`)।

### ঙ. Course ও LMS (Learning Management System)
* **কোর্স ক্যাটালগ ও কনটেন্ট:** কোর্স স্টোরফ্রন্ট (`/courses`, `/courses/[slug]`), ক্যাটাগরি, ইনস্ট্রাক্টর প্রোফাইল, মডিউল, ভিডিও/টেক্সট লেসন ও ডাউনলোডেবল রিসোর্স (`/admin/learning/courses/*`)।
* **এনরোলমেন্ট ও প্রগ্রেস:** ফ্রি ও পেইড কোর্স এনরোলমেন্ট, লেসন প্রগ্রেস ট্র্যাকিং (`/courses/[slug]/learn/[lessonId]`)।
* **মূল্যায়ন ও সার্টিফিকেট:** কুইজ ও অটো-স্কোরিং (`/courses/[slug]/quiz/[quizId]`, `/admin/learning/assessments`), অ্যাসাইনমেন্ট তৈরি, ছাত্রদের টেক্সট/ফাইল সাবমিশন, ইনস্ট্রাক্টর রিভিউ/গ্রেডিং/ফিডব্যাক (`/courses/[slug]/assignments/[assignmentId]`, `/admin/learning/assignments`), কোর্স রিভিউ ও সার্টিফিকেট ইস্যু (`/admin/learning/certificates`, `/dashboard/learning/certificates`)।

### চ. Website CMS ও Blog
* **Public Website CMS:** ডায়নামিক পেজ তৈরি/এডিট, সেকশন লেআউট, ব্র্যান্ডিং/থিম/কন্টাক্ট সেটিংস, রিভিশন হিস্ট্রি, পাবলিশিং ও লাইভ প্রিভিউ (`/admin/website/*`, `/website-preview/[pageId]`), মিডিয়া লাইব্রেরি (`/admin/website/media`) ও অটোমেটিক SEO (`robots.txt`, `sitemap.xml`, `manifest.webmanifest`)।
* **Blog ও Editorial Workflow:** ক্যাটাগরি ও ট্যাগ ম্যানেজমেন্ট, ড্রাফট লেখা → এডিটোরিয়াল রিভিউতে সাবমিট (`submit`) → রিভিউ ও ফেরত পাঠানো (`review`) → তাৎক্ষণিক প্রকাশ (`publish`) বা শিডিউল পাবলিশ (`schedule`) → আর্কাইভ (`archive`), এবং প্রিভিউ (`/blog`, `/blog/[slug]`, `/admin/blog/*`, `/website-preview/blog/[postId]`)।

### ছ. Unified Member Dashboard ও Local Support Tickets
* `/dashboard`-এর একক পোর্টাল থেকে সব সুবিধা: ওভারভিউ, অ্যাক্টিভিটি (`/dashboard/activity`), অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন, ওয়েলনেস প্রোগ্রাম, হেলথ রেকর্ডস, কোর্স/অ্যাসাইনমেন্ট/রিসোর্স/সার্টিফিকেট, অর্ডার/রিফান্ড, পেমেন্ট/ইনভয়েস/রিসিট, সেভড আইটেম (`/dashboard/saved`), ইন-অ্যাপ নোটিফিকেশন, প্রোফাইল/অ্যাড্রেস বুক/সিকিউরিটি।
* **Local Support Tickets:** মেম্বারদের সাপোর্ট টিকিট তৈরি ও কনভারসেশন থ্রেড (`/dashboard/support`) এবং অ্যাডমিন সাপোর্ট কিউ (`/admin/messages/support`)—টিকিট সীমা ও স্ট্যাটাস কন্ট্রোলসহ।

### জ. Unified Finance, Manual Payments ও Online Payment Gateways
* **Unified Ledger:** Healthcare, E-commerce ও Learning—তিনটি মডিউলের জন্য একক অডিটযোগ্য `PaymentAccount` ও `PaymentTransaction` লেজার (Serializable ট্রানজেকশন)।
* **ম্যানুয়াল পেমেন্ট ও রিপোর্ট:** ইউজার-সাবমিটেড ম্যানুয়াল পেমেন্ট রেফারেন্স ভেরিফিকেশন/রিজেকশন, ম্যানুয়াল রিফান্ড, ইনভয়েস ও রিসিট (`/admin/finance/invoices/[accountId]`, `/admin/finance/receipts/[transactionId]`), রেভিনিউ রিপোর্ট (`/admin/reports`) ও CSV/প্রিন্ট এক্সপোর্ট।
* **অনলাইন পেমেন্ট গেটওয়ে (SSLCommerz ও bKash):** ইডেমপোটেন্ট `PaymentGatewayAttempt`, সার্ভার-সাইড সেশন/টোকেন ক্রিয়েশন, SSLCommerz IPN ও Order Validation API ভেরিফিকেশন, bKash Execute/Query ভেরিফিকেশন, গেটওয়ে কনসোল (`/admin/finance/gateways`) ও মিসড-কলব্যাক রিকনসিলিয়েশন (`/api/internal/payments/reconcile`)। *(ডিফল্টভাবে `disabled` থাকে)*

### ঝ. Messaging Automation ও Notifications
* ইন-অ্যাপ ড্যাশবোর্ড নোটিফিকেশন (`/admin/notifications`)।
* DB-ভিত্তিক এক্সটার্নাল মেসেজিং আউটবক্স, রিইউজেবল টেমপ্লেট, সার্ভিস ও কনসেন্ট-ভিত্তিক মার্কেটিং ক্যাম্পেইন, ইউজারের চ্যানেল প্রিফারেন্স, সাইনড ওয়েবহুক ডেলিভারি, এক্সপোনেনশিয়াল রিট্রাই/ব্যাকঅফ, ডেলিভারি রিপোর্ট (`/admin/messages`) এবং WhatsApp ক্লিক-টু-চ্যাট বাটন। *(এক্সটার্নাল প্রোভাইডার ডিফল্টভাবে `disabled`)*

### ঞ. Analytics, Audit Log, Backup Operations ও Launch Readiness
* **ক্রস-মডিউল অ্যানালিটিক্স (`/admin/analytics`):** ভেরিফাইড লেজার-ভিত্তিক রেভিনিউ, অ্যাপয়েন্টমেন্ট, ডাক্তার, প্রোগ্রাম, কোর্স ও কমার্স অ্যানালিটিক্স + CSV এক্সপোর্ট।
* **অডিট লগ (`/admin/audit`):** ফিল্টারযোগ্য সিকিউরিটি ও অপারেশনাল অডিট ইভেন্ট এবং এক্সপোর্ট।
* **ব্যাকআপ ও অপারেশনস মনিটরিং (`/admin/operations/backups`):** অফ-সাইট এনক্রিপ্টেড Restic ব্যাকআপ, আইসোলেটেড রিস্টোর-টেস্ট ও রিপোজিটরি-ইন্টিগ্রিটি টেলিমেট্রি (`OperationalRun`) দেখা।
* **Launch Readiness Gate (`/admin/launch-readiness`):** Fail-closed প্রোডাকশন চেকলিস্ট—অটোমেটেড কনফিগ/কনটেন্ট/ব্যাকআপ চেক ও ৭টি ম্যানুয়াল ওনার অ্যাকসেপ্ট্যান্স গেট।

### ট. Super Admin Platform Control (`/super-admin`)
* অ্যাডমিন অ্যাকাউন্ট তৈরি, ইনভাইট, এডিট, সাসপেন্ড ও সেশন রিভোক (`/super-admin/administration/admins`)।
* সাধারণ ইউজার/মেম্বার অ্যাকাউন্ট কন্ট্রোল (`/super-admin/administration/users`)।
* কাস্টম রোল তৈরি, ক্লোন, আর্কাইভ ও ১১৬টি পারমিশনের নেস্টেড ম্যাট্রিক্স কনফিগার (`/super-admin/administration/roles`)।
* ডিপার্টমেন্ট ভিজিবিলিটি (`/super-admin/control/departments`, `/super-admin/departments/*`), সারফেস-ভিত্তিক নেভিগেশন কন্ট্রোল (`/super-admin/control/public-site`, `dashboard`, `admin-panel`, `navigation`), ওনার সিকিউরিটি (`/super-admin/security`), অডিট (`/super-admin/audit`), ব্যাকআপ (`/super-admin/backup`) এবং গ্লোবাল রানটাইম সেটিংস (`/super-admin/settings`)।

---

## ৪. Data Scope (ডাটা অ্যাক্সেসের ৫টি স্তর)

প্রতিটি রোল অ্যাসাইনমেন্টের সাথে একটি Data Scope থাকে (`src/lib/rbac/scope.ts`):

| স্তর | Data Scope | অর্থ ও অ্যাক্সেস সীমা |
| :--- | :--- | :--- |
| ১ | **`OWN`** | শুধুমাত্র ইউজারের নিজের তৈরি বা নিজের অ্যাকাউন্টের রেকর্ড। |
| ২ | **`ASSIGNED`** | শুধুমাত্র তাকে অ্যাসাইন করা রোগী, অ্যাপয়েন্টমেন্ট বা ওয়েলনেস পার্টিসিপ্যান্টের ডাটা। |
| ৩ | **`DEPARTMENT`** | তার সংশ্লিষ্ট ডিপার্টমেন্টের (যেমন Healthcare বা Support) অধীনস্থ ডাটা। |
| ৪ | **`BRANCH`** | নির্দিষ্ট ব্রাঞ্চ-স্তরের ডাটা (মাল্টি-ব্রাঞ্চ এক্সটেনশনের জন্য সংরক্ষিত)। |
| ৫ | **`ALL`** | পুরো প্ল্যাটফর্মের গ্লোবাল ডাটা (Analytics ও Audit export-এর মতো গ্লোবাল কাজের জন্য `ALL` আবশ্যক)। |

*(নোট: একজন ইউজারকে একাধিক রোল দিলে `effectiveDataScope()` সবচেয়ে প্রশস্ত স্কোপটি কার্যকর করে।)*

---

## ৫. সবগুলো রোল এক নজরে (Summary Table)

| # | রোল কোড / নাম | প্যানেল সারফেস | ডিফল্ট Data Scope | মূল কাজ (সংক্ষেপে) |
| :--- | :--- | :--- | :--- | :--- |
| ০ | **Guest / Visitor** | Public Site | — | পাবলিক পেজ, ডাক্তার, শপ, কোর্স ও ব্লগ দেখা; অ্যাপয়েন্টমেন্ট ও কার্টে আইটেম নেওয়া। |
| ১ | **Primary Super Admin (Owner)** | `/super-admin`, `/admin`, `/dashboard` | `ALL` (Global) | প্ল্যাটফর্মের সর্বোচ্চ মালিক (`isSuperAdmin: true`); অ্যাডমিন/রোল/সিকিউরিটি/নেভিগেশন/গ্লোবাল সেটিংস ও লঞ্চ গেট অনুমোদন। |
| ২ | `MASTER_ADMIN` (**Master Admin**) | `/admin`, `/dashboard` | `ALL` | সব ১১৬টি অপারেশনাল পারমিশন (`*`), কিন্তু `/super-admin`-এ ঢুকতে পারে না ও Owner-কে সাসপেন্ড করতে পারে না। |
| ৩ | `DOCTOR_MANAGER` (**Doctor Manager**) | `/admin` | `DEPARTMENT` | পুরো হেলথকেয়ার ডিপার্টমেন্ট পরিচালনা ও ব্লগ আর্টিকেল রিভিউ। |
| ৪ | `RECEPTIONIST` (**Receptionist**) | `/admin` | `DEPARTMENT` | অ্যাপয়েন্টমেন্ট বুকিং/কনফার্ম/রিসিডিউল ও রোগীর প্রাথমিক পরিচয় ম্যানেজমেন্ট (ক্লিনিক্যাল হিস্ট্রি নয়)। |
| ৫ | `DOCTOR` (**Doctor**) | `/admin` | `ASSIGNED` | অ্যাসাইনড রোগীর কনসালটেশন, ক্লিনিক্যাল রেকর্ড, প্রেসক্রিপশন তৈরি/সাইন/প্রিন্ট ও নিজের ব্লগ লেখা। |
| ৬ | `NUTRITIONIST_COACH` (**Nutritionist / Coach**) | `/admin` | `ASSIGNED` | অ্যাসাইনড ওয়েলনেস প্রোগ্রাম, মাইলস্টোন, চেক-ইন ও রোগীর মৌলিক পরিচয় দেখা। |
| ৭ | `ECOMMERCE_MANAGER` (**E-commerce Manager**) | `/admin` | `ALL` | প্রোডাক্ট, ক্যাটাগরি, স্টক, অর্ডার, রিফান্ড, শিপিং ও কমার্স রিপোর্টসহ পুরো ই-কমার্স। |
| ৮ | `PRODUCT_MANAGER` (**Product Manager**) | `/admin` | `ALL` | প্রোডাক্ট, ক্যাটাগরি, ব্র্যান্ড ও কুপন ম্যানেজমেন্ট। |
| ৯ | `INVENTORY_MANAGER` (**Inventory Manager**) | `/admin` | `ALL` | প্রোডাক্ট দেখা ও স্টক/ইনভেন্টরি আপডেট। |
| ১০ | `ORDER_MANAGER` (**Order Manager**) | `/admin` | `ALL` | অর্ডার প্রসেসিং, ক্যানসেল, রিফান্ড অ্যাপ্রুভাল ও শিপিং সেটিংস। |
| ১১ | `COURSE_MANAGER` (**Course Manager**) | `/admin` | `ALL` | কোর্স, মডিউল, লেসন, এনরোলমেন্ট, কুইজ, অ্যাসাইনমেন্ট, সার্টিফিকেট ও লার্নিং রিপোর্ট। |
| ১২ | `CONTENT_MANAGER` (**Content Manager**) | `/admin` | `ALL` | কোর্স, মডিউল, লেসন ও লার্নিং রিসোর্স তৈরি/এডিট/পাবলিশ। |
| ১৩ | `ENROLLMENT_MANAGER` (**Enrollment Manager**) | `/admin` | `ALL` | স্টুডেন্ট এনরোলমেন্ট, প্রগ্রেস ম্যানেজমেন্ট ও সার্টিফিকেট ইস্যু। |
| ১৪ | `FINANCE_MANAGER` (**Finance Manager**) | `/admin` | `ALL` | ম্যানুয়াল ও অনলাইন গেটওয়ে পেমেন্ট, ভেরিফিকেশন, রিফান্ড, ফিন্যান্স রিপোর্ট ও নোটিফিকেশন। |
| ১৫ | `COMMUNICATION_MANAGER` (**Communication Manager**) | `/admin` | `ALL` | মেসেজিং টেমপ্লেট, ক্যাম্পেইন পাঠানো/ক্যানসেল, ডেলিভারি রিট্রাই ও ইন-অ্যাপ নোটিফিকেশন। |
| ১৬ | `WEBSITE_CONTENT_MANAGER` (**Website Content Manager**) | `/admin` | `ALL` | ওয়েবসাইট CMS পেজ/সেকশন/মেনু পাবলিশিং ও পুরো ব্লগ ম্যানেজমেন্ট। |
| ১৭ | `BLOG_MANAGER` (**Blog Manager**) | `/admin` | `ALL` | ব্লগ এডিটোরিয়াল, রিভিউ, পাবলিশ/শিডিউল, ক্যাটাগরি ও ট্যাগ কন্ট্রোল। |
| ১৮ | `REPORT_VIEWER` (**Report Viewer**) | `/admin` | `ALL` | সব মডিউলের রিপোর্ট, অ্যানালিটিক্স, অডিট লগ ও ব্যাকআপ স্ট্যাটাস দেখা/এক্সপোর্ট (কোনো রাইট অ্যাক্সেস নেই)। |
| ১৯ | `SUPPORT_STAFF` (**Support Staff**) | `/admin` | `DEPARTMENT` | অ্যাপয়েন্টমেন্ট/অর্ডার/এনরোলমেন্ট পড়া (Read-only) এবং সাপোর্ট ও ক্যাম্পেইন মেসেজ হ্যান্ডেল করা। |
| ২০ | `CUSTOM_ADMIN` (**Custom Admin**) | `/admin` | `DEPARTMENT` | খালি টেমপ্লেট রোল—Owner নিজের মতো করে যেকোনো পারমিশন বসাতে পারেন। |
| ২১ | `MEMBER` (**Member**) | `/dashboard` | `OWN` | নিজের অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন, ওয়েলনেস, অর্ডার, কোর্স, পেমেন্ট ও সাপোর্ট টিকিট ব্যবহার। |

---

## ৬. প্রতিটি রোলের বিস্তারিত কাজ ও সীমাবদ্ধতা

### ক. মালিকানা ও সর্বোচ্চ প্রশাসন
1. **Primary Super Admin (Owner — `isSuperAdmin: true`):**
   * **কাজ:** পরিবেশ-ভিত্তিক (`.env`) ওনার অ্যাকাউন্ট। `/super-admin` প্যানেলের একক অধিকারী; অ্যাডমিন তৈরি/ইনভাইট/সাসপেন্ড, রোল ও ১১৬টি পারমিশন কনফিগার, ডিপার্টমেন্ট ও নেভিগেশন কন্ট্রোল, গ্লোবাল সেটিংস, অডিট/ব্যাকআপ/সিকিউরিটি দেখা এবং `/admin/launch-readiness`-এ চূড়ান্ত লঞ্চ অনুমোদন দেওয়া। যেকোনো প্রেসক্রিপশন সাইন/ভয়েড করার ক্ষমতাও আছে।
   * **সুরক্ষা:** কেউ ওনার অ্যাকাউন্ট সাসপেন্ড বা অনিরাপদভাবে পরিবর্তন করতে পারে না; এমনকি ওনার নিজেকেও নিজে সাসপেন্ড করতে পারেন না।
2. **`MASTER_ADMIN` (Master Admin):**
   * **কাজ:** `patterns: ["*"]` অর্থাৎ **১১৬টি অপারেশনাল পারমিশনই** পায় (`ALL` স্কোপে)—Healthcare, Commerce, Learning, Blog, Website, Finance, Messaging, Analytics, Audit ও Settings সব `/admin` মডিউল চালাতে পারে।
   * **সীমাবদ্ধতা:** `isSuperAdmin` না হলে `/super-admin` প্যানেলে প্রবেশ করতে পারে না এবং Primary Owner-কে নিয়ন্ত্রণ করতে পারে না।

### খ. Healthcare ও Wellness রোলসমূহ
3. **`DOCTOR_MANAGER` (Doctor Manager):**
   * **কাজ:** পুরো হেলথকেয়ার ডিপার্টমেন্ট (`healthcare.*`)—ডাক্তার ও ডিপার্টমেন্ট তৈরি/এডিট, শিডিউল, অ্যাপয়েন্টমেন্ট, পেশেন্ট, ক্লিনিক্যাল রেকর্ড, প্রেসক্রিপশন, ওয়েলনেস প্রোগ্রাম পরিচালনা এবং ব্লগ আর্টিকেল দেখা ও রিভিউ (`blog.content.article.view`, `review`)।
   * **সীমাবদ্ধতা:** ই-কমার্স, কোর্স, ফিন্যান্স লেজার বা সিস্টেম অ্যাডমিনিস্ট্রেশনে অ্যাক্সেস নেই।
4. **`RECEPTIONIST` (Receptionist):**
   * **কাজ:** ফ্রন্ট-ডেস্ক অপারেশন—অ্যাপয়েন্টমেন্ট দেখা, তৈরি, এডিট, কনফার্ম, কমপ্লিট, ক্যানসেল, রিসিডিউল, ডাক্তার অ্যাসাইন, এক্সপোর্ট, অ্যাপয়েন্টমেন্ট পেমেন্ট স্ট্যাটাস আপডেট (`healthcare.appointments.*`) এবং রোগীর প্রাথমিক পরিচয় তৈরি/দেখা/এডিট (`healthcare.patients.patient.view/create/edit`)।
   * **সীমাবদ্ধতা:** রোগীর সংবেদনশীল ক্লিনিক্যাল রেকর্ড (`clinical-record`), প্রেসক্রিপশন (`prescriptions`) বা ডাক্তারের শিডিউল পরিবর্তন করতে পারে না।
5. **`DOCTOR` (Doctor):**
   * **কাজ:** `ASSIGNED` স্কোপে নিজের অ্যাসাইনড অ্যাপয়েন্টমেন্ট দেখা/এডিট/কমপ্লিট/রিসিডিউল, অ্যাসাইনড রোগীর পরিচয় ও ক্লিনিক্যাল হিস্ট্রি দেখা/আপডেট, প্রেসক্রিপশন তৈরি/এডিট/সাইন/প্রিন্ট/ডাউনলোড (`healthcare.prescriptions.*`), এবং ব্লগে নিজের আর্টিকেল ড্রাফট তৈরি, এডিট ও রিভিউয়ের জন্য সাবমিট (`blog.content.article.view/create/edit-own/submit`)।
   * **সীমাবদ্ধতা:** অন্য ডাক্তারের রোগীর রেকর্ড বা প্রেসক্রিপশন সাইন/ভয়েড করতে পারে না; নিজের লেখা ব্লগ নিজে পাবলিশ করতে পারে না (রিভিউয়ের জন্য পাঠাতে হয়)।
6. **`NUTRITIONIST_COACH` (Nutritionist / Coach):**
   * **কাজ:** `ASSIGNED` স্কোপে ওয়েলনেস প্রোগ্রাম, মাইলস্টোন, চেক-ইন ও ট্রান্সফরমেশন দেখা/পরিচালনা (`healthcare.wellness.*`) এবং রোগীর প্রাথমিক প্রোফাইল দেখা (`healthcare.patients.patient.view`)।
   * **সীমাবদ্ধতা:** ক্লিনিক্যাল নোট, প্রেসক্রিপশন বা অ্যাপয়েন্টমেন্ট ম্যানেজমেন্টের অ্যাক্সেস নেই।

### গ. E-commerce রোলসমূহ
7. **`ECOMMERCE_MANAGER` (E-commerce Manager):**
   * **কাজ:** ই-কমার্সের সব ১৫টি পারমিশন (`commerce.*`)—প্রোডাক্ট, ক্যাটাগরি/ব্র্যান্ড, কুপন, ইনভেন্টরি, অর্ডার, রিফান্ড, শিপিং ও কমার্স রিপোর্ট দেখা/এক্সপোর্ট।
8. **`PRODUCT_MANAGER` (Product Manager):**
   * **কাজ:** শুধুমাত্র ক্যাটালগ (`commerce.catalog.*`)—প্রোডাক্ট তৈরি/এডিট/আর্কাইভ, ক্যাটাগরি/ব্র্যান্ড ও কুপন ম্যানেজমেন্ট। (অর্ডার, রিফান্ড বা স্টক মুভমেন্ট করতে পারে না।)
9. **`INVENTORY_MANAGER` (Inventory Manager):**
   * **কাজ:** প্রোডাক্ট লিস্ট দেখা ও স্টক লেভেল দেখা/আপডেট (`commerce.inventory.*`, `commerce.catalog.product.view`)।
10. **`ORDER_MANAGER` (Order Manager):**
    * **কাজ:** অর্ডার দেখা, স্ট্যাটাস আপডেট, ক্যানসেল, রিফান্ড অ্যাপ্রুভ (`commerce.orders.*`) এবং শিপিং মেথড ম্যানেজমেন্ট (`commerce.shipping.*`)।

### ঘ. Learning (LMS) রোলসমূহ
11. **`COURSE_MANAGER` (Course Manager):**
    * **কাজ:** লার্নিং মডিউলের সব ১৪টি পারমিশন (`learning.*`)—কোর্স তৈরি/পাবলিশ/আর্কাইভ, মডিউল, লেসন, এনরোলমেন্ট, কুইজ, অ্যাসাইনমেন্ট, সার্টিফিকেট ইস্যু ও লার্নিং রিপোর্ট।
12. **`CONTENT_MANAGER` (Content Manager):**
    * **কাজ:** কোর্স, মডিউল, লেসন ও রিসোর্স পরিচালনা (`learning.courses.*`)। (এনরোলমেন্ট বা সার্টিফিকেট ইস্যু করে না।)
13. **`ENROLLMENT_MANAGER` (Enrollment Manager):**
    * **কাজ:** ছাত্র এনরোলমেন্ট/রিমুভ, প্রগ্রেস দেখা (`learning.enrollments.*`) এবং কোর্স সার্টিফিকেট ইস্যু (`learning.certificates.*`)।

### ঙ. Finance ও Communication রোলসমূহ
14. **`FINANCE_MANAGER` (Finance Manager):**
    * **কাজ:** `system.finance.*`, `system.reports.*`, `system.notifications.notification.manage`—ম্যানুয়াল পেমেন্ট রেকর্ড/ভেরিফাই/রিফান্ড, SSLCommerz/bKash গেটওয়ে অ্যাটেম্পট ও রিভ্যালিডেশন, ফিন্যান্স ও রেভিনিউ রিপোর্ট দেখা/এক্সপোর্ট এবং পেমেন্ট-সংক্রান্ত নোটিফিকেশন পাঠানো।
15. **`COMMUNICATION_MANAGER` (Communication Manager):**
    * **কাজ:** `system.messaging.*` ও `system.notifications.notification.manage`—মেসেজিং টেমপ্লেট তৈরি, সার্ভিস ও কনসেন্ট-ভিত্তিক মার্কেটিং ক্যাম্পেইন কিউ/ক্যানসেল, ডেলিভারি হিস্ট্রি দেখা, ব্যর্থ ডেলিভারি রিট্রাই ও ইন-অ্যাপ নোটিফিকেশন পাঠানো।

### চ. Website, Blog, Reporting, Support ও Member রোলসমূহ
16. **`WEBSITE_CONTENT_MANAGER` (Website Content Manager):**
    * **কাজ:** পুরো ওয়েবসাইট CMS ও পাবলিক নেভিগেশন (`website.*`) এবং পুরো ব্লগ (`blog.*`)।
17. **`BLOG_MANAGER` (Blog Manager):**
    * **কাজ:** ব্লগের সব ১১টি পারমিশন (`blog.*`)—আর্টিকেল তৈরি, যেকোনো নন-আর্কাইভড আর্টিকেল এডিট, রিভিউ, পাবলিশ, শিডিউল, আর্কাইভ ও ক্যাটাগরি/ট্যাগ ম্যানেজমেন্ট।
18. **`REPORT_VIEWER` (Report Viewer):**
    * **কাজ:** সম্পূর্ণ Read-only রিপোর্টিং রোল (`*.reports.*.view`, `*.reports.*.export`, `system.analytics.platform.view/export`, `system.audit.audit-log.view`, `system.operations.backup.view`)—কমার্স, লার্নিং, ফিন্যান্স রিপোর্ট, প্ল্যাটফর্ম অ্যানালিটিক্স, অডিট লগ ও ব্যাকআপ টেলিমেট্রি দেখতে/এক্সপোর্ট করতে পারে। কোনো ডাটা পরিবর্তন করতে পারে না।
19. **`SUPPORT_STAFF` (Support Staff):**
    * **কাজ:** `DEPARTMENT` স্কোপে অ্যাপয়েন্টমেন্ট, অর্ডার ও এনরোলমেন্ট দেখা (`view` only) এবং সাপোর্ট/মেসেজিং কিউ দেখা ও উত্তর পাঠানো (`system.messaging.campaign.view`, `send`)। কোনো অর্ডার/অ্যাপয়েন্টমেন্ট/পেমেন্ট মডিফাই করতে পারে না।
20. **`CUSTOM_ADMIN` (Custom Admin):**
    * **কাজ:** শুরুতে `patterns: []` (কোনো পারমিশন নেই)—Owner বা Admin রোল ম্যানেজমেন্ট থেকে প্রয়োজন অনুযায়ী কাস্টম পারমিশন দিয়ে ব্যবহার করেন।
21. **`MEMBER` (Member):**
    * **কাজ:** `OWN` স্কোপে শুধুমাত্র `/dashboard` ব্যবহার—নিজের অ্যাপয়েন্টমেন্ট বুকিং, নিজের সাইনড প্রেসক্রিপশন ও হেলথ রেকর্ড দেখা, ওয়েলনেস চেক-ইন, শপিং অর্ডার/কুপন/রিভিউ, কোর্স লেসন/কুইজ/অ্যাসাইনমেন্ট/সার্টিফিকেট, ম্যানুয়াল/অনলাইন পেমেন্ট এবং সাপোর্ট টিকিট।

---

## ৭. ১১৬টি পারমিশনের ডিপার্টমেন্ট-ভিত্তিক সারসংক্ষেপ (`src/lib/rbac/catalog.ts`)

| ডিপার্টমেন্ট | পারমিশন সংখ্যা | মূল রিসোর্স ও অ্যাকশনসমূহ |
| :--- | :---: | :--- |
| **`HEALTHCARE`** | **৩৩টি** | `appointments` (view, create, edit, confirm, complete, cancel, reschedule, assign, export, payment update), `doctors/department` (view, create, edit, archive), `doctors/doctor` (view, create, edit, archive, schedule.manage), `patients` (view, create, edit, archive, clinical-record view/edit), `prescriptions` (view, create, edit, sign, print, download), `wellness/program` (view, manage) |
| **`COMMERCE`** | **১৫টি** | `catalog` (product view/create/edit/archive, category manage, coupon manage), `inventory/stock` (view, update), `orders` (order view/update-status/cancel, refund approve), `shipping` (manage), `reports` (view, export) |
| **`LEARNING`** | **১৪টি** | `courses` (course view/create/edit/archive/publish, module manage, lesson manage), `enrollments` (view, manage), `assessments` (quiz manage, assignment manage), `certificates` (issue), `reports` (view, export) |
| **`BLOG`** | **১১টি** | `content/article` (view, create, edit-own, edit-any, submit, review, publish, schedule, archive), `taxonomy` (category manage, tag manage) |
| **`WEBSITE`** | **৬টি** | `cms/content` (view, create, edit, publish, archive), `navigation/menu` (manage) |
| **`SYSTEM`** | **৩৭টি** | `administration` (admin view/create/invite/edit/suspend/archive, session revoke), `authorization` (role view/create/edit/clone/archive, permission manage), `navigation` (manage), `audit` (view, export), `analytics` (view, export), `operations` (backup view, launch-readiness view), `finance` (payment view/record/verify/refund, gateway view/manage), `reports` (view, export), `notifications` (manage), `messaging` (template view/manage, campaign view/send/cancel, delivery view/retry), `settings` (manage) |
| **মোট** | **১১৬টি** | — |
