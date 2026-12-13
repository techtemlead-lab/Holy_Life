# Holy Life প্রজেক্ট অ্যানালাইসিস ও অসম্পূর্ণ কাজের পূর্ণাঙ্গ রিপোর্ট

**রিপোজিটরি:** `techtemlead-lab/Holy_Life` (`main` ব্রাঞ্চ, সর্বশেষ কমিট `06d3efc`)  
**রিভিউ তারিখ:** ১৩ ডিসেম্বর ২০২৬  
**প্রস্তুতকৃত:** ডেভেলপার (`arifuzzaman-hredoy`) এবং প্রজেক্ট টিমের জন্য হ্যান্ডওভার/অ্যাকশন রিপোর্ট  

---

আসসালামু আলাইকুম,  
**Holy Life** প্রজেক্টের (`techtemlead-lab/Holy_Life`) পুরো সোর্স কোড, ডকুমেন্টেশন, GitHub Actions CI/CD, ডিপ্লয়মেন্ট স্ক্রিপ্ট ও টেস্ট স্যুট অ্যানালাইসিস করে বর্তমান অবস্থা ও এখনো যেসব কাজ বাকি আছে তার একটি পরিষ্কার তালিকা নিচে সাজিয়ে দিলাম।

---

## ১. প্রজেক্টের বর্তমান অবস্থা (এক নজরে)

এক কথায় বলতে গেলে, **অ্যাপ্লিকেশন কোড আর প্রোডাকশন রেডিনেস—এই দুই স্তরে প্রজেক্টের অবস্থান দুই রকম:**

- **ফিচার ও কোড ডেভেলপমেন্ট (~৯৫%+ কমপ্লিট):** Phase 0 থেকে Phase 14 এবং V11.51–V11.66 পর্যন্ত কোর মডিউলগুলো (Auth/RBAC, CMS, Healthcare/Doctor/Appointment/Prescription, E-commerce, LMS + Assignments, Unified Dashboard, Manual Finance Ledger, Analytics/Audit/Launch Gate) কোডে তৈরি আছে। পুরো অ্যাপ্লিকেশনে **১৯৬টি API route**, **৭১টি Prisma মডেল (৩৭টি মাইগ্রেশন)** এবং সব মেইন পেজ কম্পাইল ও বিল্ড হচ্ছে (`prisma generate`, `eslint`, `tsc --noEmit`, `next build` সব পাস করেছে)।
- **প্রোডাকশন রেডিনেস ও লাইভ লঞ্চ (~৬০–৬৫% কমপ্লিট — বর্তমানে `LAUNCH BLOCKED`):** কোড লেখা হয়ে গেলেও **ক্লায়েন্ট প্রোডাকশন ডিপ্লয়মেন্ট এখনো সফলভাবে সম্পন্ন হয়নি**, কোনো থার্ড-পার্টি লাইভ সার্ভিস (Payment Gateway, SMS, WhatsApp, Off-site Backup) চালু বা UAT-তে টেস্ট করা হয়নি, সাপ্তাহিক Security CI নিয়মিত ফেল করছে, এবং `phase-11-complete` থেকে `phase-14-complete` কোনো মাইলস্টোন ট্যাগই এখনো তৈরি হয়নি (সর্বশেষ ট্যাগ `phase-10-complete`)।

নিচে **শুধু যা যা এখনো কমপ্লিট হয়নি বা বাকি আছে**, সেগুলো প্রায়োরিটি অনুযায়ী ভাগ করে দিলাম।

---

## ২. যা যা এখনো কমপ্লিট হয়নি (অগ্রাধিকার অনুযায়ী তালিকা)

### ক. Critical — লাইভে যাওয়ার আগে অবশ্যই ঠিক করতে হবে (Launch Blockers)

#### ১) সাপ্তাহিক Security CI ফেল করছে (`next` ও `nodemailer`-এ Critical/High Vulnerability)
- **কী সমস্যা:** GitHub Actions-এর `Holy Life Scheduled Security` ওয়ার্কফ্লো (`.github/workflows/security-scheduled.yml`) **৫ অক্টোবর ২০২৬ থেকে ৭ ডিসেম্বর ২০২৬ পর্যন্ত টানা প্রতি সপ্তাহে ফেল করেছে** (সর্বশেষ ব্যর্থ রান: `47813275147`)। `npm audit --omit=dev --audit-level=critical` চালালেই বিল্ড ফেইল হয়।
- **কোথায়:** `package.json` (`next@16.3.4`, `nodemailer@9.1.1`)। অডিট লগ অনুযায়ী `next`-এ SVG Image Optimization RCE, Server Actions DoS ও `use cache` সম্পর্কিত একাধিক critical/high advisory এবং `nodemailer`-এ ১২টি high advisory রয়েছে।
- **কেন গুরুত্বপূর্ণ:** ক্লায়েন্ট প্রোডাকশনে যাওয়ার আগে সব সিকিউরিটি গেট গ্রিন থাকা বাধ্যতামূলক।
- **করণীয়:**
  1. `next` আপগ্রেড করে `16.5.0+` (বা সর্বশেষ প্যাচড রিলিজ) এবং `nodemailer` আপগ্রেড করে `10.6.4+` করুন।
  2. রিপোজিটরিতে কোনো `package-lock.json` কমিট করা নেই—তাই CI (`.github/workflows/ci-cd.yml:44`) ও `Dockerfile:16`-এ `npm ci`-এর বদলে `npm install` চলছে, যার ফলে ডিপেন্ডেন্সি ভার্সন নির্ধারিত থাকছে না। লকফাইল (`package-lock.json`) জেনারেট ও কমিট করে `npm ci` ব্যবহার করুন এবং `npm audit --omit=dev --audit-level=critical` গ্রিন করুন।

#### ২) পেমেন্ট রিকনসিলিয়েশন স্ক্রিপ্টে বাগ (`bkash` ও `both` মোড ব্লক হয়ে যায়)
- **কোথায়:** `ops/payments/reconcile.sh` (লাইন ১৫–১৮) বনাম `src/lib/payments/gateway/service.ts` (লাইন ৭৭৫–৮৫২)।
- **কী সমস্যা:** অ্যাপ্লিকেশনের `reconcileGatewayAttempts()` ফাংশনটি `sslcommerz`, `bkash` এবং `both`—তিনটি মোডই সাপোর্ট করে। কিন্তু VPS-এর সিস্টেমডি রিকনসিলিয়েশন স্ক্রিপ্ট `ops/payments/reconcile.sh` লাইন ১৫-এ লিখে রাখা আছে:
  ```bash
  if [[ "$MODE" != "sslcommerz" ]]; then
    echo "Unsupported PAYMENT_GATEWAY_MODE: $MODE" >&2
    exit 2
  fi
  ```
  অর্থাৎ প্রোডাকশনে যদি `PAYMENT_GATEWAY_MODE=bkash` বা `both` চালু করা হয়, তাহলে `holy-life-payment-reconcile.timer` প্রতি ৫ মিনিটে `exit 2` দিয়ে ক্র্যাশ করবে—আর bKash-এর কোনো আলাদা IPN ওয়েবহুক না থাকায় অসম্পূর্ণ পেমেন্ট রিকভারি সম্পূর্ণ বন্ধ হয়ে যাবে।
- **করণীয়:** `ops/payments/reconcile.sh`-এর ভ্যালিডেশনে `sslcommerz`, `bkash` এবং `both`—তিনটিই অনুমোদন করুন।

#### ৩) ইমেইল ও CMS ব্র্যান্ডিংয়ে এজেন্সির কন্টাক্ট এবং লিগ্যাল প্লেসহোল্ডার রয়ে গেছে
- **কোথায়:**
  - `src/lib/auth/delivery.ts:67, 79` — ভেরিফিকেশন, পাসওয়ার্ড রিসেট ও অ্যাডমিন ইনভাইট ইমেইলের HTML ও plain-text ফুটারে **হার্ডকোড** করা আছে: `Support: techtemlead@gmail.com · +8801790789691`।
  - `src/lib/cms/defaults.ts:27-28, 449` — `DEFAULT_WEBSITE_BRANDING` ও Contact পেজের ডিফল্টেও `techtemlead@gmail.com` এবং `+8801790789691` আছে।
  - `.env.production.example:2, 20, 23-24, 70` — ডেমো ডোমেইন (`https://holylife.techteamlead.com`), `techtemlead@gmail.com`, এবং ব্যক্তিগত/ডেমো সুপার অ্যাডমিন ইমেইল দেয়া আছে।
  - `src/lib/cms/defaults.ts:461, 471` — Privacy Policy ও Terms of Use পেজে এখনো স্টার্টার প্লেসহোল্ডার টেক্সট (`"must be reviewed by qualified legal counsel before client production launch"`) রয়ে গেছে, যা `/admin/launch-readiness` (`src/lib/launch/queries.ts:133-145`) অটোমেটিক **BLOCK** করে দেয়।
- **করণীয়:** `src/lib/auth/delivery.ts`-এর ইমেইল টেমপ্লেট থেকে হার্ডকোডেড এজেন্সি ইমেইল/ফোন সরিয়ে ডাইনামিকভাবে `website.branding` (বা env ভেরিয়েবল) থেকে নিন। ডেমো/প্রোডাকশন ডাটাবেসে ক্লায়েন্টের আসল সাপোর্ট ইমেইল, ফোন, এবং আইনজীবী-অনুমোদিত Privacy ও Terms আপডেট করুন।

#### ৪) ক্লায়েন্ট প্রোডাকশন ডিপ্লয়মেন্ট এখনো সম্পন্ন হয়নি এবং অফ-সাইট ব্যাকআপ বন্ধ
- **কোথায়:** `.github/workflows/deploy-client-production.yml`, `docs/LOCAL_ONLY_OPERATIONS_MODE.md`, `src/lib/launch/queries.ts:147-178`।
- **কী সমস্যা:**
  - `Holy Life Client Production Deployment` ওয়ার্কফ্লো একবারই চালানো হয়েছিল (`2026-08-26`, রান `32975506234`) এবং সেটি **ফেল** করেছিল; এরপর আর কখনো সফল রান হয়নি।
  - বর্তমান ডেমো VPS `local-only` মোডে চলছে—অর্থাৎ অফ-সাইট এনক্রিপ্টেড ব্যাকআপ (Restic + S3/R2), সাপ্তাহিক আইসোলেটেড রিস্টোর টেস্ট, এবং রিপোজিটরি ইন্টিগ্রিটি চেক বন্ধ আছে।
  - `/admin/launch-readiness` এই তিনটি টেলিমেট্রি (`backup-evidence`, `restore-evidence`, `repository-evidence`) ছাড়া লঞ্চ **BLOCK** করে রাখে।
- **করণীয়:** ক্লায়েন্ট প্রোডাকশন VPS-এ `setup/CONFIGURE_CLIENT_PRODUCTION.ps1` দিয়ে এনভায়রনমেন্ট ও Restic/S3 অফ-সাইট ব্যাকআপ কনফিগার করে ৬/৬ গ্রিন CI চেকসহ `deploy-client-production.yml` সফলভাবে চালিয়ে `release-evidence` ও `final-uat-evidence` আর্টিফ্যাক্ট জেনারেট করতে হবে।

#### ৫) অনলাইন পেমেন্ট গেটওয়ে (SSLCommerz ও bKash) নিষ্ক্রিয় ও স্যান্ডবক্স-টেস্ট বাকি
- **কোথায়:** `.env.production.example:44-53`, `src/lib/launch/queries.ts:93-107`, `docs/PHASE_11_ONLINE_PAYMENT_GATEWAY.md`, `docs/V11_51_BKASH_ONLINE_GATEWAY.md`।
- **কী সমস্যা:** `PAYMENT_GATEWAY_MODE=disabled`, দুটি গেটওয়েই `sandbox` মোডে রাখা, এবং কোনো মার্চেন্ট ক্রেডেনশিয়াল বা sandbox acceptance test এখনো হয়নি। আরও একটি গুরুত্বপূর্ণ বিষয়—`src/lib/launch/queries.ts:93-107` অনুযায়ী **SSLCommerz এবং bKash দুটিই `live` মোডে কনফিগার না করলে** `/admin/launch-readiness` লঞ্চ **BLOCK** করে দেবে। (যদি ক্লায়েন্ট আপাতত শুধু একটি গেটওয়ে দিয়ে লঞ্চ করতে চায়, তাহলে `launch/queries.ts`-এর এই রুলটি কনফিগারেবল করতে হবে।)

---

### খ. Major — আংশিক বা অসম্পূর্ণ ফিচার ও ইন্টিগ্রেশন

#### ৬) SMS, WhatsApp এবং Phone OTP-এর সরাসরি কোনো প্রোভাইডার ইন্টিগ্রেশন নেই
- **কোথায়:**
  - `src/lib/auth/config.ts`, `src/lib/auth/delivery.ts` (`AUTH_PHONE_DELIVERY_MODE=disabled`)
  - `src/lib/messaging/config.ts`, `src/lib/messaging/dispatcher.ts` (`MESSAGING_MODE=disabled`)
  - `src/lib/messaging/whatsapp.ts:77-83`, `src/components/messaging/whatsapp-quick-button.tsx`
- **আসল অবস্থা:**
  - ইমেইল Auth ডেলিভারি (`smtp` মোড) সরাসরি `nodemailer` দিয়ে কাজ করে—এটা রেডি (শুধু `SMTP_PASSWORD` দিলে হবে)।
  - কিন্তু **Phone verification / OTP / Password reset** এবং **Automation/Bulk SMS & WhatsApp** পাঠানোর জন্য কোডের ভেতর কোনো SMS গেটওয়ে বা WhatsApp Business API (যেমন Twilio, SSLWireless, BulkSMSBD, বা Meta Cloud API) ইন্টিগ্রেট করা নেই।
  - এর বদলে শুধু একটি জেনেরিক ওয়েবহুক কন্ট্রাক্ট (`MESSAGING_WEBHOOK_URL` ও `AUTH_PHONE_DELIVERY_WEBHOOK_URL`) তৈরি করা আছে—মানে আসল মেসেজ পাঠাতে চাইলে ডেভেলপার বা টিমকে আলাদা একটি **External Messaging Relay Service** বানাতে ও হোস্ট করতে হবে, অথবা সরাসরি প্রোভাইডার অ্যাডাপ্টার কোডের ভেতর যোগ করতে হবে।
  - অ্যাডমিন প্যানেলের WhatsApp Quick Communication (`src/lib/messaging/whatsapp.ts`) কোনো API ইন্টিগ্রেশন নয়; এটি শুধু `https://wa.me/<phone>?text=...` লিংকে রিডাইরেক্ট করে (Click-to-Chat)।
- **কেন গুরুত্বপূর্ণ:** ফোন নম্বর দিয়ে সাইন-আপ/রিসেট (`AUTH_PHONE_DELIVERY_MODE=disabled`) বর্তমানে বন্ধ হয়ে আছে এবং অটোমেটেড SMS/WhatsApp রিমাইন্ডার কাজ করবে না।
- **করণীয়:** ক্লায়েন্ট কোন SMS/WhatsApp প্রোভাইডার ব্যবহার করবে তা কনফার্ম করে সরাসরি `src/lib/messaging/` ও `src/lib/auth/delivery.ts`-এ প্রোভাইডার অ্যাডাপ্টার যুক্ত করুন অথবা একটি নির্ভরযোগ্য রিলে ওয়েবহুক সার্ভিস ডিপ্লয় করে কানেক্ট করুন।

#### ৭) অনলাইন পেমেন্টের ৩টি অপারেশনাল গ্যাপ (Refund API, bKash IPN, Abandoned Order)
- **কোথায়:** `src/app/api/admin/commerce/refunds/[refundId]/route.ts`, `src/lib/finance/service.ts`, `src/lib/payments/gateway/bkash.ts`, `docs/PHASE_11_ONLINE_PAYMENT_GATEWAY.md:89, 144-153`।
- **কী বাকি:**
  1. **গেটওয়ে রিফান্ড API নেই:** `src/`-এ bKash বা SSLCommerz-এর কোনো রিফান্ড API কল নেই। অ্যাডমিন রিফান্ড অ্যাপ্রুভ করলে শুধু ইন্টারনাল ফিন্যান্স লেজারে ম্যানুয়াল রিফান্ড এন্ট্রি হয়—গেটওয়ের মাধ্যমে টাকা ফেরত যায় না।
  2. **bKash IPN ওয়েবহুক নেই:** SSLCommerz-এর `/api/payments/gateway/sslcommerz/ipn` থাকলেও bKash-এ শুধু ব্রাউজার কলব্যাক (`/api/payments/gateway/bkash/callback`) ও ৫ মিনিটের রিকনসিলিয়েশন আছে।
  3. **অ্যাব্যান্ডন্ড অনলাইন অর্ডার অটো-ক্যানসেল হয় না:** কেউ চেকআউটে অনলাইন পেমেন্ট শুরু করে পেমেন্ট না করে ব্রাউজার বন্ধ করে দিলে স্টক কমে থাকে; অর্ডার অটো-ক্যানসেল/রিস্টক করার কোনো রিজার্ভেশন এক্সপায়ারি জব নেই (অ্যাডমিনকে ম্যানুয়ালি অর্ডার ক্যানসেল করতে হয়)।

#### ৮) Phase 11–14-এর ব্রাউজার UAT, হ্যান্ডওভার চেকলিস্ট এবং মাইলস্টোন ট্যাগ এখনো বাকি
- **কোথায়:** `docs/V11_62_PRODUCTION_HANDOVER.md`, `docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md`, `docs/PHASE_14_PRODUCTION_READINESS.md:9-11, 50-60`, Git tags।
- **কী বাকি:**
  - রিপোজিটরিতে ট্যাগ আছে শুধু `phase-4-complete` থেকে `phase-10-complete` পর্যন্ত। **`phase-11-complete`, `phase-12-complete`, `phase-13-complete`, `phase-14-complete` একটিও তৈরি হয়নি।**
  - `/admin/launch-readiness`-এর ৭টি ম্যানুয়াল অ্যাকসেপ্ট্যান্স গেটই পেন্ডিং: (১) Payment sandbox UAT, (২) Clinical/Prescription ব্রাউজার UAT, (৩) Analytics/Audit/Backup ব্রাউজার UAT, (৪) Public content acceptance, (৫) Privacy/Terms legal review, (৬) Rollback readiness review, (৭) Primary Owner launch sign-off।
  - `docs/V11_62_PRODUCTION_HANDOVER.md` এবং `docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md`-এর পুরো হ্যান্ডওভার ও সাইন-অফ চেকলিস্ট এখনো ফাঁকা (`[ ]`)।

#### ৯) টেস্ট স্যুটে কোনো লাইভ Database / HTTP / E2E টেস্ট নেই (এবং Windows CRLF ফেইলর)
- **কোথায়:** `tests/*.test.ts` (মোট ১৪৬টি টেস্ট ফাইল)।
- **বাস্তব অডিট রেজাল্ট:**
  - `tests/` ডিরেক্টরির **১৪৬টি ফাইলের মধ্যে ১১১টিই স্ট্যাটিক সোর্স-ইন্সপেকশন টেস্ট** (`fs.readFileSync` দিয়ে কোড পড়ে Regex ম্যাচ করা) এবং **৩৫টি পিওর হেল্পার ফাংশন ইউনিট টেস্ট**।
  - **একটিও (০টি) টেস্ট লাইভ PostgreSQL ডাটাবেস (`PrismaClient`) বা রানিং HTTP সার্ভার (`fetch`/Playwright)-এর বিরুদ্ধে এন্ড-টু-এন্ড ফ্লো (যেমন checkout -> ledger -> appointment -> clinical sign -> LMS submission) টেস্ট করে না।**
  - তাছাড়া লোকাল Windows এনভায়রনমেন্টে টেস্ট রান (`tsx --test tests/*.test.ts`) করায় **৬৬০টি টেস্টের মধ্যে ৬৫৮টি পাস হলেও ২টি টেস্ট ফেল করেছে** শুধু CRLF (`\r\n`) লাইন এন্ডিংয়ের কারণে (`tests/bkash-online-gateway-v11-51.test.ts:88` এবং `tests/clinical-data-completion-v11-53.test.ts:38`)। রিপোজিটরিতে `.gitattributes` দিয়ে `eol=lf` নিশ্চিত করা নেই।
- **করণীয়:** Windows/Linux কনসিস্টেন্সির জন্য `.gitattributes` (`* text=auto eol=lf`) বা regex-এ `\r?\n` ব্যবহার করুন এবং অন্তত ক্রিটিক্যাল ফ্লোগুলোর জন্য (Auth, Checkout/Stock, Finance Ledger, Clinical Sign) সত্যিকারের DB/API ইন্টিগ্রেশন বা Playwright E2E স্মোক টেস্ট যোগ করুন।

#### ১০) প্রোডাকশন-রেডি কনটেন্ট ও কোর্স ক্যাটালগের ঘাটতি
- **কোথায়:** `prisma/seed.ts`, `docs/STARTER_MEDIA_CREDITS.md`, `docs/V11_64_PROPOSAL_FORENSIC_AUDIT.md`, `docs/V11_65_ASSIGNMENTS_REAL_LINUX_COURSE.md`, `docs/V11_66_LEARNING_DEPARTMENT_CONTROL_CENTER.md`।
- **কী বাকি:**
  - **ডাক্তার প্রোফাইল:** `DOC-0001` (`Dr. Kawsar Ahmed`)-এর `qualifications: null`, `experienceYears: 0`, এবং কোনো প্রোফাইল ছবি সেট করা নেই (`prisma/seed.ts:461-463`)। অন্য ২টি ডেমো ডাক্তার হাইড করা।
  - **প্রোডাক্ট ও মিডিয়া:** প্রোডাক্ট ও CMS পেজগুলোতে Unsplash ও Pexels-এর স্টার্টার স্টক ছবি বসানো আছে; ক্লায়েন্টের আসল প্রোডাক্ট ছবি ও ব্র্যান্ড ফটোগ্রাফি অ্যাড করতে হবে।
  - **কোর্স ক্যাটালগ:** V11.64-এ পুরনো সব হেলথ/ওয়েলনেস ডেমো কোর্স `ARCHIVED` করে ফেলা হয়েছে। বর্তমানে পাবলিক `/courses` পেজে একমাত্র ভিজিবল কোর্স হলো `Linux for DevOps & Security - Practical Bootcamp` (BDT 999, ৫টি YouTube ভিডিও এমবেডেড)—যা Holy Life-এর হেলথ/ফিটনেস/ওয়েলনেস ডোমেইনের কোর্স নয়। ক্লায়েন্টের আসল হেলথ/নিউট্রিশন/ফিটনেস কোর্স তৈরি ও পাবলিশ করা এখনো বাকি।

---

### গ. Minor — কোড কোয়ালিটি, স্কেলেবিলিটি ও টেকনিক্যাল ডেট

১. **১০০% মিডিয়া/ফাইল PostgreSQL `BYTEA`-তে স্টোর হচ্ছে:** `StoredMediaAsset` (৫ MB), `DoctorProfileImage` (২ MB), `AssignmentSubmissionFile` (১০ MB), ও `WellnessTransformationImage` (৫ MB)—সব বাইনারি ফাইল ডাটাবেসে `ByteA` কলামে সেভ হয় (`prisma/schema.prisma`)। কোনো S3/Cloudflare R2 ইন্টিগ্রেশন নেই (`docs/phase-0/open-decisions.md` #6)। ট্রাফিক বা আপলোড বাড়লে DB সাইজ ও ব্যাকআপ সময় দ্রুত বাড়বে।  
২. **৩টি ESLint `<img>` ওয়ার্নিং:** `src/app/admin/learning/courses/instructors/page.tsx:93`, `src/components/brand/holy-life-brand.tsx:15`, এবং `src/components/cms/public-page-renderer.tsx:77`-এ `next/image`-এর বদলে `<img>` ব্যবহার করায় `@next/next/no-img-element` ওয়ার্নিং আসছে।  
৩. **ইচ্ছেকৃতভাবে ডিফার্ড (ভবিষ্যৎ ফেজের কাজ):** ক্লিনিক্যাল রেকর্ডসে পেশেন্টের ল্যাব রিপোর্ট/ডকুমেন্ট ফাইল আপলোড, কুরিয়ার API ইন্টিগ্রেশন, কার্ট অ্যাব্যান্ডন্ড অটোমেশন, ভিডিও/টেলিমেডিসিন কনসালটেশন, এবং ক্রিপ্টোগ্রাফিক ই-সিগনেচার—এগুলো ডকুমেন্টেশনেই পরবর্তী ফেজের জন্য রাখা হয়েছে (`docs/PHASE_6_ECOMMERCE.md`, `docs/PHASE_12_ADVANCED_HEALTHCARE.md`)।  
৪. **Seed আচরণে ছোট অসঙ্গতি:** `README.md:189` অনুযায়ী সিড রিরান করলে পাসওয়ার্ড ওভাররাইট না হওয়ার কথা থাকলেও `prisma/seed.ts:737-748` প্রতিবার `INITIAL_SUPER_ADMIN_PASSWORD` দিয়ে ওনারের `passwordHash` ও `passwordChangedAt` আপডেট করে দেয় (ফলে প্রোডাকশনে অসাবধানে `RUN_SEED=true` চালালে সুপার অ্যাডমিনের পাসওয়ার্ড রিসেট ও সেশন ইনভ্যালিড হতে পারে)।

---

## ৩. ক্লায়েন্ট ও এক্সটার্নাল ডিপেন্ডেন্সি (যা ডেভেলপারের একার হাতে আটকে নেই)

এগুলো আলাদা করে রাখছি কারণ এগুলোর জন্য ক্লায়েন্ট/প্রজেক্ট ওনারের ইনপুট বা এপ্রুভাল লাগবে:
- ক্লায়েন্টের নিজস্ব প্রোডাকশন Ubuntu VPS, ফাইনাল ডোমেইন ও DNS অ্যাক্সেস।
- **SSLCommerz ও bKash** লাইভ মার্চেন্ট অ্যাকাউন্ট, Store ID / Password / App Key / Secret ও প্রোভাইডার-সাইড অ্যাপ্রুভাল।
- **SMS ও WhatsApp Business** প্রোভাইডার অ্যাকাউন্ট, সেন্ডার আইডি/টেমপ্লেট অ্যাপ্রুভাল এবং `SMTP_PASSWORD`।
- অফ-সাইট এনক্রিপ্টেড ব্যাকআপের জন্য **S3 বা Cloudflare R2** বাকেট ও Restic ক্রেডেনশিয়াল।
- আইনজীবী/ওনার কর্তৃক অনুমোদিত **Privacy Policy, Terms of Use**, এবং আসল কন্টাক্ট ইমেইল/ফোন।
- ডাক্তারের আসল কোয়ালিফিকেশন/ছবি, আসল ই-কমার্স পণ্যের ছবি/প্রাইস এবং আসল হেলথ কোর্সের কনটেন্ট।
- প্রোডাকশনে ফাইনাল **Primary Super Admin** ব্রাউজার UAT ও `GO` সাইন-অফ (`docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md`)।

---

## ৪. যাচাইয়ের সীমাবদ্ধতা (যা এখানে সরাসরি পরীক্ষা করা যায়নি)

- লাইভ ডেমো বা প্রোডাকশন VPS-এর বর্তমান চলমান অবস্থা, রানিং PostgreSQL ডাটা ও রিয়েল-টাইম পেমেন্ট/SMS স্যান্ডবক্স কল সরাসরি টেস্ট করা সম্ভব হয়নি (লোকাল ক্লোনে লাইভ DB ও প্রোভাইডার ক্রেডেনশিয়াল নেই)।
- স্থানীয় মেশিনে `Node v26.14.0` থাকায় (প্রজেক্ট চায় `Node >=22 <23`), লোকাল যাচাইয়ে `prisma generate`, `eslint .`, `tsc --noEmit`, `next build`, `secret-scan.py` এবং `migration-safety-scan.py` পাস করলেও লাইভ ডকার কন্টেইনার বুট ও ব্রাউজার UAT চালানো হয়নি; সর্বশেষ Linux CI (`34692600852`) অনুযায়ী পুশ পাইপলাইন গ্রিন ছিল।

---

## ৫. চূড়ান্ত ভার্ডিক্ট ও প্রথম ৩টি প্রায়োরিটি

**ভার্ডিক্ট:** **Not Ready for Client Production Launch** — অ্যাপ্লিকেশনের মূল কোড ও আর্কিটেকচার খুব শক্ত অবস্থানে আছে, কিন্তু **উপরের Critical ব্লকার ও UAT/Provider অনবোর্ডিং শেষ না হওয়া পর্যন্ত ক্লায়েন্ট প্রোডাকশন লঞ্চ করা যাবে না।**

### ডেভেলপারের জন্য এখনই প্রথম ৩টি প্রায়োরিটি:
1. **Security CI ও Lockfile ঠিক করা:** `next` (`16.5.0+`) ও `nodemailer` (`10.6.4+`) আপগ্রেড করে `package-lock.json` কমিট করুন, যাতে `Holy Life Scheduled Security` ও `npm audit --omit=dev --audit-level=critical` গ্রিন হয়।
2. **কোডের ৩টি প্রোডাকশন-ব্লকার ফিক্স করা:** (ক) `ops/payments/reconcile.sh`-এ `bkash` ও `both` সাপোর্ট যোগ করা, (খ) `src/lib/auth/delivery.ts` ও `src/lib/cms/defaults.ts` থেকে হার্ডকোডেড এজেন্সি ইমেইল/ফোন সরানো, এবং (গ) ক্লায়েন্ট শুধু একটি গেটওয়ে চাইলে `src/lib/launch/queries.ts`-এ bKash/SSLCommerz গেটটি কনফিগারেবল করা।
3. **থার্ড-পার্টি প্রোভাইডার, অফ-সাইট ব্যাকআপ ও Phase 11–14 UAT ক্লোজ করা:** ক্লায়েন্ট/ওনারের কাছ থেকে ক্রেডেনশিয়াল ও কনটেন্ট নিয়ে SMS/WhatsApp রিলে বা অ্যাডাপ্টার, SSLCommerz/bKash স্যান্ডবক্স->লাইভ টেস্ট, S3/R2 অফ-সাইট ব্যাকআপ ও `deploy-client-production.yml` রান সম্পন্ন করে `/admin/launch-readiness` গ্রিন করা এবং `phase-11` থেকে `phase-14` পর্যন্ত রিভিউ/UAT ক্লোজ করা।
