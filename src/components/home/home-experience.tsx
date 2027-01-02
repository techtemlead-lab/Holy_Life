/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import {
  Accessibility,
  Activity,
  Apple,
  ArrowRight,
  ArrowUpRight,
  Award,
  Brain,
  Calendar,
  ChevronDown,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Leaf,
  Scale,
  Search,
  ShoppingBag,
  Stethoscope,
  Users,
  Video,
  Wind,
} from "lucide-react";
import { HomeFloatingConsult } from "@/components/home/home-floating-consult";
import { HomeHowItWorks } from "@/components/home/home-how-it-works";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listActiveDoctors } from "@/lib/appointments/queries";
import { todayInDhaka } from "@/lib/appointments/time";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { listStoreProducts } from "@/lib/commerce/queries";
import { availableStock } from "@/lib/commerce/stock";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { pickLocalized, type ConcernIconKey } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { listPublishedCourses } from "@/lib/learning/queries";
import { parseProgramDescription } from "@/lib/programs/program-content";
import { cn } from "@/lib/utils";

const CONCERN_ICON_MAP: Record<ConcernIconKey, typeof Activity> = {
  activity: Activity,
  heart: HeartPulse,
  scale: Scale,
  brain: Brain,
  dumbbell: Dumbbell,
  stethoscope: Stethoscope,
  apple: Apple,
  leaf: Leaf,
  wind: Wind,
  users: Users,
  accessibility: Accessibility,
};

const DEFAULT_QUICK_IMAGES = [
  "/home/service-doctor.jpg",
  "/home/service-courses.jpg",
  "/home/service-shop.jpg",
  "/home/service-portal.jpg",
];

function getSpecialtyMeta(slug: string, name: string, isBn: boolean) {
  const haystack = `${slug} ${name}`.toLowerCase();
  if (/(cardio|heart|bp|hypertension)/.test(haystack)) {
    return {
      Icon: HeartPulse,
      hint: isBn ? "রক্তচাপ, হার্ট ও ইসিজি" : "BP, chest care & ECG",
    };
  }
  if (/(nutrition|diet|metabolic|obesity|weight)/.test(haystack)) {
    return {
      Icon: Apple,
      hint: isBn ? "ডায়েট, ওজন ও পুষ্টি" : "Diet, weight & metabolism",
    };
  }
  if (/(fitness|sport|exercise|movement|physio|rehab)/.test(haystack)) {
    return {
      Icon: Dumbbell,
      hint: isBn ? "ব্যায়াম ও ফিজিওথেরাপি" : "Mobility, posture & rehab",
    };
  }
  if (/(diabet|endocrin|thyroid|hormone|sugar)/.test(haystack)) {
    return {
      Icon: Activity,
      hint: isBn ? "সুগার, থাইরয়েড ও হরমোন" : "Blood sugar & thyroid",
    };
  }
  if (/(respirat|pulmon|lung|asthma|chest|\bent\b)/.test(haystack)) {
    return {
      Icon: Wind,
      hint: isBn ? "শ্বাসকষ্ট, কাশি ও ঘুম" : "Asthma, cough & sleep",
    };
  }
  if (/(mental|psych|stress|sleep|mind|counsel)/.test(haystack)) {
    return {
      Icon: Brain,
      hint: isBn ? "ঘুম, চাপ ও উদ্বেগ" : "Sleep, stress & anxiety",
    };
  }
  if (/(women|gyne|matern|obstet|pcos)/.test(haystack)) {
    return {
      Icon: Leaf,
      hint: isBn ? "নারী স্বাস্থ্য ও যত্ন" : "Women's care & PCOS",
    };
  }
  if (/(pediatr|child|family|kids)/.test(haystack)) {
    return {
      Icon: Users,
      hint: isBn ? "শিশু ও পারিবারিক সেবা" : "Family & child wellness",
    };
  }
  if (/(ortho|bone|joint|spine|arthritis)/.test(haystack)) {
    return {
      Icon: Accessibility,
      hint: isBn ? "হাড়, জয়েন্ট ও ব্যথা" : "Back, knee & joint care",
    };
  }
  if (/(lifestyle|prevent|wellness|ayurved|holistic|herbal|natural)/.test(haystack)) {
    return {
      Icon: Leaf,
      hint: isBn ? "প্রতিরোধ ও জীবনযাপন" : "Habits & preventive care",
    };
  }
  return {
    Icon: Stethoscope,
    hint: isBn ? "জেনারেল ও বিশেষজ্ঞ পরামর্শ" : "General & specialist care",
  };
}

const concernTiles = [
  {
    num: "01",
    key: "diabetes",
    Icon: Activity,
    enTitle: "Diabetes & Blood Sugar",
    bnTitle: "ডায়াবেটিস ও সুগার",
    enHint: "Glucose monitoring, HbA1c planning & diet",
    bnHint: "সুগার নিয়ন্ত্রণ ও ডায়েট পরামর্শ",
  },
  {
    num: "02",
    key: "heart",
    Icon: HeartPulse,
    enTitle: "Heart & Blood Pressure",
    bnTitle: "হৃদরোগ ও রক্তচাপ",
    enHint: "Hypertension, lipid control & cardiac prevention",
    bnHint: "রক্তচাপ ও হার্টের যত্ন",
  },
  {
    num: "03",
    key: "weight",
    Icon: Scale,
    enTitle: "Weight & Nutrition Plan",
    bnTitle: "ওজন ও ডায়েট প্ল্যান",
    enHint: "Doctor-guided sustainable metabolic plans",
    bnHint: "বাস্তবসম্মত ওজন নিয়ন্ত্রণ",
  },
  {
    num: "04",
    key: "stress",
    Icon: Brain,
    enTitle: "Stress, Sleep & Calm",
    bnTitle: "মানসিক চাপ ও ঘুম",
    enHint: "Sleep hygiene, anxiety relief & lifestyle care",
    bnHint: "উদ্বেগ, ঘুম ও প্রশান্তি",
  },
  {
    num: "05",
    key: "fitness",
    Icon: Dumbbell,
    enTitle: "Fitness & Safe Mobility",
    bnTitle: "ফিটনেস ও ব্যায়াম",
    enHint: "Joint-friendly home movement & posture rehab",
    bnHint: "নিরাপদ হোম ওয়ার্কআউট",
  },
  {
    num: "06",
    key: "checkup",
    Icon: Stethoscope,
    enTitle: "Preventive Health Review",
    bnTitle: "প্রতিরোধমূলক চেকআপ",
    enHint: "Comprehensive annual lifestyle consultation",
    bnHint: "নিয়মিত স্বাস্থ্য পরামর্শ",
  },
];

const faqs = [
  {
    qEn: "How do I book an online video or in-clinic chamber appointment?",
    qBn: "আমি কীভাবে অনলাইন ভিডিও বা চেম্বার সিরিয়াল বুক করব?",
    aEn: "Choose your specialist and date on the Appointment page, select Online Video Consultation or In-Clinic Chamber Serial, and pay securely using bKash or SSLCommerz.",
    aBn: "অ্যাপয়েন্টমেন্ট পেজ থেকে পছন্দের ডাক্তার ও তারিখ বেছে নিয়ে অনলাইন ভিডিও কল অথবা চেম্বার সিরিয়াল সিলেক্ট করুন এবং বিকাশ বা এসএসএলকমার্জের মাধ্যমে পেমেন্ট সম্পন্ন করুন।",
  },
  {
    qEn: "How do I receive and print my digital prescription?",
    qBn: "আমি আমার ডিজিটাল প্রেসক্রিপশন কীভাবে পাব ও প্রিন্ট করব?",
    aEn: "Once your doctor completes and signs the prescription, it appears instantly in your Member Dashboard under Healthcare → Prescriptions with a single-page A4 print and PDF download option.",
    aBn: "ডাক্তার প্রেসক্রিপশন সাইন করার সাথে সাথেই আপনার মেম্বার ড্যাশবোর্ডের Healthcare → Prescriptions সেকশনে ১-পৃষ্ঠার A4 প্রিন্ট ও PDF ডাউনলোড লিংক পাবেন।",
  },
  {
    qEn: "Which payment methods are supported?",
    qBn: "কোন কোন পেমেন্ট মাধ্যম সাপোর্ট করে?",
    aEn: "We support bKash Tokenized PGW, SSLCommerz (Visa, Mastercard, Nagad, Rocket, net banking), and any additional gateway enabled by the clinic administration.",
    aBn: "বিকাশ, এসএসএলকমার্জ (ভিসা, মাস্টারকার্ড, নগদ, রকেট ও ব্যাংক) এবং অ্যাডমিন কর্তৃক সক্রিয়কৃত যেকোনো গেটওয়ে দিয়ে পেমেন্ট করা যায়।",
  },
  {
    qEn: "Can I preview a course before enrolling or buying?",
    qBn: "কোর্সে এনরোল বা কেনার আগে কি প্রিভিউ ভিডিও দেখা যায়?",
    aEn: "Yes! Every course with marked preview lessons lets visitors watch free preview videos directly on the course details page before enrolling.",
    aBn: "হ্যাঁ! যেসব কোর্সে প্রিভিউ লেসন সেট করা আছে, সেগুলো কেনার আগেই কোর্স ডিটেইলস পেজে ফ্রি দেখা যাবে।",
  },
  {
    qEn: "How can an employer or anyone verify a course certificate?",
    qBn: "কোর্স সার্টিফিকেট কীভাবে অনলাইনে যাচাই করা যায়?",
    aEn: "Visit the public Verify Certificate page (/verify-certificate), paste the certificate issue code (e.g. HLC-2026...), and view the authentic certificate and downloadable PDF—no login required.",
    aBn: "পাবলিক Verify Certificate পেজে (/verify-certificate) গিয়ে সার্টিফিকেট ইস্যু কোড (যেমন HLC-2026...) দিলেই লগইন ছাড়াই সার্টিফিকেট ও PDF দেখা যাবে।",
  },
  {
    qEn: "Where can I see product photos, order status, and invoices?",
    qBn: "পণ্যের ছবি, অর্ডার স্ট্যাটাস এবং ইনভয়েস কোথায় দেখব?",
    aEn: "Open Dashboard → Shopping → My Orders to view every product photo, live delivery progress stepper, payment status, and a printable 1-page A4 invoice with product thumbnails.",
    aBn: "ড্যাশবোর্ডের Shopping → My Orders পেজে প্রতিটি পণ্যের ছবি, ডেলিভারি প্রগ্রেস, পেমেন্ট স্ট্যাটাস এবং ছবিসহ ১-পৃষ্ঠার A4 ইনভয়েস পাবেন।",
  },
];

function doctorInitials(name: string): string {
  const letters = name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return letters || "DR";
}

function EditorialHeading({
  kicker,
  title,
  subtitle,
  id,
  ctaHref,
  ctaLabel,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  id: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DFD4] pb-6 dark:border-slate-800">
      <div className="space-y-2">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
          {kicker}
        </span>
        <h2
          className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[38px] sm:leading-[1.1] dark:text-[#F5F3EE]"
          id={id}
        >
          {title}
        </h2>
        <p className="max-w-2xl text-sm text-[#4F5E59] dark:text-slate-400">{subtitle}</p>
      </div>
      {ctaHref && ctaLabel ? (
        <Link
          className="group inline-flex shrink-0 items-center gap-1.5 border-b border-[#0C2E28]/40 pb-1 text-xs font-semibold uppercase tracking-[0.1em] !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
          href={ctaHref}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

export async function HomeExperience() {
  const [{ locale }, session, doctors, allDepartments, programs, courses, products, siteContent, branding] = await Promise.all([
    getUiPreferences(),
    getCurrentSession().catch(() => null),
    listActiveDoctors().catch(() => []),
    db.medicalDepartment
      .findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        include: { _count: { select: { doctors: { where: { status: "ACTIVE" } } } } },
        take: 12,
      })
      .catch(() => []),
    db.wellnessProgram
      .findMany({
        where: { status: "ACTIVE" },
        include: {
          coach: { select: { name: true } },
          liveSessions: {
            where: { status: { not: "CANCELLED" } },
            select: { id: true, status: true },
          },
          _count: { select: { enrollments: true } },
        },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
        take: 3,
      })
      .catch(() => []),
    listPublishedCourses({}).catch(() => []),
    listStoreProducts({}).catch(() => []),
    getWebsiteContent(),
    getWebsiteBranding(),
  ]);

  const activeDepartments = allDepartments.filter((dept) => dept._count.doctors > 0);
  const departments = activeDepartments.length > 0 ? activeDepartments : allDepartments;
  const accountHref = session
    ? session.user.isSuperAdmin
      ? "/super-admin"
      : isAdminUser(session.user)
        ? "/admin"
        : "/dashboard"
    : null;

  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const selectedDate = todayInDhaka();

  const featuredDoctors = doctors.slice(0, 3);
  const featuredPrograms = programs.slice(0, 3);
  const featuredCourses = courses.slice(0, 3);
  const trendingProducts = products.slice(0, 4);

  return (
    <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
      {/* 1. 4-Column Hairline Architectural Pillar Strip + Warm Stone Appointment Bar */}
      <section
        aria-labelledby="home-quick-title"
        className="border-b border-[#E3DFD4] bg-white py-12 sm:py-16 dark:border-slate-800 dark:bg-background"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                {pickLocalized(locale, siteContent.quickSection.kicker, isBn ? "প্ল্যাটফর্ম সেবা" : "Four Core Pillars")}
              </span>
              <h2
                className="mt-1 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]"
                id="home-quick-title"
              >
                {pickLocalized(locale, siteContent.quickSection.title, uiText(locale, "home.quickTitle"))}
              </h2>
            </div>
            <Link
              className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
              href="/verify-certificate"
            >
              <Award className="size-3.5 text-[#0D9488]" />
              <span>{pickLocalized(locale, siteContent.quickSection.certificateLinkLabel, isBn ? "সার্টিফিকেট যাচাই" : "Verify certificate")}</span>
            </Link>
          </div>

          <div className="home-quick-grid grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
            {siteContent.quickSection.tiles.map((tile, tIdx) => (
              <Link
                className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#F7F5EF] dark:hover:bg-slate-900/50"
                href={tile.href}
                key={`${tile.num}-${tile.href}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-semibold text-[#7A8782]">{tile.num}</span>
                    <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
                  </div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800">
                    <img
                      alt={pickLocalized(locale, tile.imageAlt)}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                      decoding="async"
                      loading="eager"
                      src={tile.image || DEFAULT_QUICK_IMAGES[tIdx] || "/home/service-doctor.jpg"}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition: tile.objectPosition || "center center",
                      }}
                    />
                  </div>
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[#111A18] dark:text-white">
                      {pickLocalized(locale, tile.title)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5B6A65] dark:text-slate-400">
                      {pickLocalized(locale, tile.meta)}
                    </p>
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0C2E28] dark:text-teal-300">
                  {pickLocalized(locale, tile.cta)}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>

          {/* Warm Stone Inline Appointment Finder */}
          <form
            action="/appointment"
            aria-label={isBn ? "দ্রুত অ্যাপয়েন্টমেন্ট খুঁজুন" : "Quick appointment search"}
            className="rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/60"
            method="get"
          >
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,0.85fr)_auto] lg:items-end">
              <div className="space-y-1">
                <label
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#53625D] dark:text-slate-400"
                  htmlFor="hl-find-doctor"
                >
                  <Stethoscope className="size-3.5 text-[#0D9488]" />
                  {pickLocalized(locale, siteContent.quickSection.finderSpecialistLabel, isBn ? "বিশেষজ্ঞ চিকিৎসক" : "Specialist")}
                </label>
                <select
                  className="h-11 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  defaultValue=""
                  id="hl-find-doctor"
                  name="doctorId"
                >
                  <option value="">
                    {isBn ? "যেকোনো উপলব্ধ চিকিৎসক" : "Any available specialist"}
                  </option>
                  {doctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {localizedText(locale, doc.name, doc.nameBn)} —{" "}
                      {localizedText(locale, doc.department.name, doc.department.nameBn)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#53625D] dark:text-slate-400"
                  htmlFor="hl-find-mode"
                >
                  <Video className="size-3.5 text-[#0D9488]" />
                  {pickLocalized(locale, siteContent.quickSection.finderModeLabel, isBn ? "পরামর্শের মাধ্যম" : "Mode")}
                </label>
                <select
                  className="h-11 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  defaultValue="ONLINE"
                  id="hl-find-mode"
                  name="mode"
                >
                  <option value="ONLINE">
                    {isBn ? "অনলাইন ভিডিও কল" : "Online Video Consultation"}
                  </option>
                  <option value="OFFLINE">
                    {isBn ? "চেম্বার সিরিয়াল" : "In-Clinic Chamber Serial"}
                  </option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#53625D] dark:text-slate-400"
                  htmlFor="hl-find-date"
                >
                  <Calendar className="size-3.5 text-[#0D9488]" />
                  {pickLocalized(locale, siteContent.quickSection.finderDateLabel, isBn ? "তারিখ" : "Date")}
                </label>
                <input
                  className="h-11 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  defaultValue={selectedDate}
                  id="hl-find-date"
                  min={selectedDate}
                  name="date"
                  type="date"
                />
              </div>

              <button
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 text-sm font-semibold whitespace-nowrap !text-white transition hover:opacity-95"
                style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                type="submit"
              >
                <Search className="size-4" />
                <span>{pickLocalized(locale, siteContent.quickSection.finderButtonLabel, isBn ? "স্লট খুঁজুন" : "Find Slots")}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. Asymmetric 2-Column Editorial Symptom Index */}
      <section
        aria-labelledby="home-concerns-title"
        className="border-b border-[#E3DFD4] bg-[#F7F5EF] py-16 sm:py-24 dark:border-slate-800 dark:bg-card/30"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <div className="space-y-5 lg:col-span-5">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
              {pickLocalized(locale, siteContent.concernsSection.kicker, isBn ? "স্বাস্থ্য সমস্যা" : "Clinical Focus")}
            </span>
            <h2
              className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[42px] sm:leading-[1.08] dark:text-[#F5F3EE]"
              id="home-concerns-title"
            >
              {pickLocalized(locale, siteContent.concernsSection.title)}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-[#4F5E59] sm:text-[15px] dark:text-slate-300">
              {pickLocalized(locale, siteContent.concernsSection.description)}
            </p>
            <div className="pt-2">
              <Link
                className="group inline-flex items-center gap-2 border-b border-[#0C2E28]/45 pb-1 text-sm font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                href={siteContent.concernsSection.ctaHref || "/appointment"}
              >
                <span>{pickLocalized(locale, siteContent.concernsSection.ctaLabel)}</span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="divide-y divide-[#DDD8CB] border-y border-[#DDD8CB] lg:col-span-7 dark:divide-slate-800 dark:border-slate-800">
            {siteContent.concernsSection.items.map((concern) => {
              const ConcernIcon = CONCERN_ICON_MAP[concern.icon] ?? Stethoscope;
              const concernHref =
                concern.href && concern.href !== "/appointment"
                  ? concern.href
                  : `/appointment?date=${encodeURIComponent(selectedDate)}`;
              return (
                <Link
                  className="group flex items-center justify-between gap-4 py-5 transition-colors hover:bg-white/60 sm:px-3 dark:hover:bg-slate-900/40"
                  href={concernHref}
                  key={concern.key}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="pt-1 font-mono text-xs font-medium text-[#7B8883]">
                      {concern.num}
                    </span>
                    <ConcernIcon className="mt-0.5 size-5 shrink-0 text-[#0D9488]" strokeWidth={1.6} />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#111A18] transition-colors group-hover:text-[#0C2E28] sm:text-[17px] dark:text-white">
                        {pickLocalized(locale, concern.title)}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5A6964] sm:text-[13px] dark:text-slate-400">
                        {pickLocalized(locale, concern.hint)}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-[#86928D] transition-all group-hover:translate-x-1 group-hover:text-[#0C2E28] dark:group-hover:text-teal-300" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Swiss Bordered Clinical Specialties Matrix */}
      {departments.length ? (
        <section
          aria-labelledby="home-specialties-title"
          className="border-b border-[#E3DFD4] bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-background"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <EditorialHeading
              ctaHref="/our-expertise"
              ctaLabel={pickLocalized(locale, siteContent.specialtiesSection.ctaLabel, isBn ? "সব বিভাগ" : "View More")}
              id="home-specialties-title"
              kicker={pickLocalized(locale, siteContent.specialtiesSection.kicker, isBn ? "ক্লিনিক্যাল বিভাগ" : "Departments")}
              subtitle={pickLocalized(locale, siteContent.specialtiesSection.subtitle)}
              title={pickLocalized(locale, siteContent.specialtiesSection.title, isBn ? "কোন বিভাগের ডাক্তার খুঁজছেন?" : "What specialty do you want?")}
            />

            <div className="grid grid-cols-2 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] md:grid-cols-3 lg:grid-cols-4 dark:border-slate-800">
              {departments.map((dept) => {
                const deptName = localizedText(locale, dept.name, dept.nameBn);
                const docCount = dept._count.doctors;
                const { Icon: DeptIcon, hint } = getSpecialtyMeta(dept.slug, dept.name, isBn);
                return (
                  <Link
                    className="group flex flex-col justify-between border-b border-r border-[#E3DFD4] bg-white p-5 transition-colors hover:bg-[#F7F5EF] sm:p-6 dark:border-slate-800 dark:bg-card dark:hover:bg-slate-900/60"
                    href={`/appointment?department=${encodeURIComponent(dept.slug)}&date=${encodeURIComponent(selectedDate)}`}
                    key={dept.id}
                  >
                    <div className="space-y-3">
                      <DeptIcon className="size-5 text-[#0D9488]" strokeWidth={1.6} />
                      <div>
                        <strong className="block text-sm font-semibold leading-snug text-[#111A18] dark:text-white">
                          {deptName}
                        </strong>
                        <span className="mt-1 block text-xs text-[#5E6D68] dark:text-slate-400">
                          {hint}
                        </span>
                      </div>
                    </div>
                    <span className="mt-4 inline-flex items-center justify-between font-mono text-[11px] font-medium text-[#0C2E28] dark:text-teal-300">
                      <span>
                        {docCount > 0
                          ? `${formatCount(docCount)} ${isBn ? "জন চিকিৎসক" : docCount === 1 ? "doctor" : "doctors"}`
                          : isBn
                            ? "অনলাইনে বুক করুন"
                            : "Consult online"}
                      </span>
                      <ArrowRight className="size-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </span>
                  </Link>
                );
              })}
              {departments.length % 4 !== 0 ? (
                <Link
                  className="group flex flex-col justify-between border-b border-r border-[#E3DFD4] bg-[#F7F5EF] p-5 transition-colors hover:bg-[#EFECE3] sm:p-6 dark:border-slate-800 dark:bg-slate-900/40"
                  href="/our-expertise"
                >
                  <ArrowUpRight className="size-5 text-[#0C2E28] dark:text-teal-300" />
                  <div>
                    <strong className="block text-sm font-semibold text-[#0C2E28] dark:text-white">
                      {isBn ? "সম্পূর্ণ বিভাগ তালিকা" : "Explore all departments"}
                    </strong>
                    <span className="mt-1 block text-xs text-[#53625D] dark:text-slate-400">
                      {isBn ? "সব চিকিৎসক ও সময়সূচি" : "Full specialist directory"}
                    </span>
                  </div>
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Clean Apothecary Shelf ("Trending Healthy Products") */}
      {trendingProducts.length ? (
        <section
          aria-labelledby="home-products-title"
          className="border-b border-[#E3DFD4] bg-[#FAF9F5] py-16 sm:py-20 dark:border-slate-800 dark:bg-card/20"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <EditorialHeading
              ctaHref="/shop"
              ctaLabel={pickLocalized(locale, siteContent.productsSection.ctaLabel, isBn ? "শপ দেখুন" : "View All")}
              id="home-products-title"
              kicker={pickLocalized(locale, siteContent.productsSection.kicker, isBn ? "হেলথস্টোর" : "Apothecary")}
              subtitle={pickLocalized(locale, siteContent.productsSection.subtitle)}
              title={pickLocalized(locale, siteContent.productsSection.title, isBn ? "জনপ্রিয় হেলদি পণ্যসমূহ" : "Trending Healthy Products")}
            />

            <Card className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white p-0 shadow-none sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
              {trendingProducts.map((product, index) => {
                const variant = product.variants[0];
                if (!variant) return null;
                const num = String(index + 1).padStart(2, "0");
                const prodImage = product.images[0] ?? null;
                const name = localizedText(locale, product.name, product.nameBn);
                const categoryName = localizedText(locale, product.category.name, product.category.nameBn);
                const priceNum = Number(variant.price);
                const compareNum = variant.compareAtPrice ? Number(variant.compareAtPrice) : 0;
                const savings = compareNum > priceNum ? Math.round(compareNum - priceNum) : 0;
                const discountPct = compareNum > priceNum ? Math.round((savings / compareNum) * 100) : 0;
                const stock = availableStock(variant.stockOnHand, variant.reservedStock);
                const avgRating = product.reviews.length
                  ? product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.reviews.length
                  : 0;

                return (
                  <Link
                    className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#F7F5EF] dark:hover:bg-slate-900/50"
                    href={`/shop/${product.slug}`}
                    key={product.id}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#7A8782]">{num}</span>
                          {stock <= 0 ? (
                            <Badge
                              className="h-5 rounded-full border-rose-200 bg-rose-50 px-2 text-[10px] font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                              variant="outline"
                            >
                              {uiText(locale, "commerce.outOfStock")}
                            </Badge>
                          ) : savings > 0 ? (
                            <Badge
                              className="h-5 rounded-full border-teal-200 bg-teal-50/80 px-2 font-mono text-[10px] font-medium text-[#0F766E] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                              variant="outline"
                            >
                              {discountPct >= 5
                                ? `-${formatCount(discountPct)}%`
                                : isBn
                                  ? `ছাড় ৳${formatCount(savings)}`
                                  : `Save ৳${formatCount(savings)}`}
                            </Badge>
                          ) : null}
                        </div>
                        <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
                      </div>

                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800">
                        {prodImage ? (
                          <img
                            alt={prodImage.altText ?? name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            decoding="async"
                            loading="eager"
                            src={prodImage.url}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
                            <ShoppingBag className="size-7 text-[#0D9488]" />
                            <span className="text-[11px] font-medium">{categoryName}</span>
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="line-clamp-2 text-[17px] font-semibold leading-snug tracking-tight text-[#111A18] dark:text-white">
                          {name}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#5B6A65] dark:text-slate-400">
                          <span>{categoryName}</span>
                          {avgRating > 0 ? <span>· ★ {avgRating.toFixed(1)}</span> : null}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-baseline gap-1.5">
                        <strong className="text-sm font-bold tabular-nums text-[#111A18] dark:text-white">
                          {formatMoney(variant.price.toString(), "BDT", numberLocale)}
                        </strong>
                        {compareNum > priceNum ? (
                          <del className="text-[11px] tabular-nums text-[#7A8782]">
                            {formatMoney(variant.compareAtPrice!.toString(), "BDT", numberLocale)}
                          </del>
                        ) : null}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0C2E28] dark:text-teal-300">
                        {isBn ? "পণ্য দেখুন" : "View Product"}
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </Card>
          </div>
        </section>
      ) : null}

      {/* 5. Single Signature Deep Forest-Pine Trust Band */}
      <section
        aria-labelledby="home-trust-title"
        className="bg-[#0C2E28] py-16 text-[#F7F5EF] sm:py-24"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="inline-block h-px w-7 bg-teal-300/70" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-200">
                {pickLocalized(locale, siteContent.trustSection.kicker, isBn ? "বিশ্বস্ত স্বাস্থ্য প্ল্যাটফর্ম" : "Clinical Standard")}
              </span>
            </div>
            <h2
              className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-white sm:text-[42px] sm:leading-[1.08]"
              id="home-trust-title"
            >
              {pickLocalized(locale, siteContent.trustSection.title, isBn ? "আপনার বিশ্বস্ত স্বাস্থ্যসেবা সঙ্গী" : "Your Trusted Healthcare Partner")}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-teal-50/80 sm:text-[15.5px]">
              {pickLocalized(locale, siteContent.trustSection.description)}
            </p>

            <div className="grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/15 pt-7 sm:grid-cols-4">
              {[
                {
                  value: siteContent.trustSection.stats[0]?.valueOverride || `${formatCount(doctors.length)}+`,
                  label: siteContent.trustSection.stats[0]
                    ? pickLocalized(locale, siteContent.trustSection.stats[0].label)
                    : isBn ? "বিশেষজ্ঞ চিকিৎসক" : "Specialists",
                },
                {
                  value: siteContent.trustSection.stats[1]?.valueOverride || `${formatCount(courses.length)}+`,
                  label: siteContent.trustSection.stats[1]
                    ? pickLocalized(locale, siteContent.trustSection.stats[1].label)
                    : isBn ? "ওয়েলনেস কোর্স" : "Courses",
                },
                {
                  value: siteContent.trustSection.stats[2]?.valueOverride || `${formatCount(products.length)}+`,
                  label: siteContent.trustSection.stats[2]
                    ? pickLocalized(locale, siteContent.trustSection.stats[2].label)
                    : isBn ? "হেলদি পণ্য" : "Products",
                },
                {
                  value: siteContent.trustSection.stats[3]?.valueOverride || "100%",
                  label: siteContent.trustSection.stats[3]
                    ? pickLocalized(locale, siteContent.trustSection.stats[3].label)
                    : isBn ? "ডিজিটাল Rx" : "Digital Rx",
                },
              ].map((stat) => (
                <div key={stat.label}>
                  <strong className="home-editorial-serif block font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tabular-nums text-white sm:text-4xl">
                    {stat.value}
                  </strong>
                  <span className="mt-1 block text-xs text-teal-100/75">{stat.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="m-0">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#13423A]">
                <img
                  alt={pickLocalized(locale, siteContent.trustSection.imageAlt)}
                  className="absolute inset-0 h-full w-full object-cover"
                  decoding="async"
                  loading="eager"
                  src={siteContent.trustSection.image || "/home/trust-care.jpg"}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <figcaption className="mt-3 text-xs text-teal-100/70">
                {pickLocalized(locale, siteContent.trustSection.imageCaption)}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 6. Editorial Physician Roster */}
      {featuredDoctors.length ? (
        <section
          aria-labelledby="home-doctors-title"
          className="border-b border-[#E3DFD4] bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-background"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <EditorialHeading
              ctaHref="/our-expertise"
              ctaLabel={pickLocalized(locale, siteContent.doctorsSection.ctaLabel, isBn ? "সব চিকিৎসক" : "View All")}
              id="home-doctors-title"
              kicker={pickLocalized(locale, siteContent.doctorsSection.kicker, isBn ? "বিশেষজ্ঞ টিম" : "Faculty")}
              subtitle={pickLocalized(locale, siteContent.doctorsSection.subtitle)}
              title={pickLocalized(locale, siteContent.doctorsSection.title, isBn ? "আমাদের অভিজ্ঞ চিকিৎসকবৃন্দ" : "Our Experienced Specialists")}
            />

            <Card className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white p-0 shadow-none md:grid-cols-2 md:divide-y-0 lg:grid-cols-3 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
              {featuredDoctors.map((doctor, index) => {
                const num = String(index + 1).padStart(2, "0");
                const name = localizedText(locale, doctor.name, doctor.nameBn);
                const departmentName = localizedText(locale, doctor.department.name, doctor.department.nameBn);
                const designation = localizedText(locale, doctor.designation, doctor.designationBn);
                const qualifications = doctor.qualifications
                  ? localizedText(locale, doctor.qualifications, doctor.qualificationsBn)
                  : null;
                const location = doctor.location
                  ? localizedText(locale, doctor.location, doctor.locationBn)
                  : null;
                const validPhoto = doctor.imageUrl?.startsWith("/api/doctors/") ? doctor.imageUrl : null;
                const feeLabel = formatMoney(doctor.consultationFee.toString(), "BDT", numberLocale);
                const bookingHref = `/appointment?doctorId=${encodeURIComponent(doctor.id)}&date=${encodeURIComponent(selectedDate)}`;
                const profileHref = `/our-expertise/${doctor.slug}`;

                return (
                  <div
                    className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#F7F5EF] dark:hover:bg-slate-900/50"
                    key={doctor.id}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono font-semibold text-[#7A8782]">{num}</span>
                          <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#0D9488]">
                            {departmentName}
                          </span>
                        </div>
                        <Link aria-label={name} href={profileHref}>
                          <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
                        </Link>
                      </div>

                      <Link
                        aria-label={name}
                        className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800"
                        href={profileHref}
                      >
                        {validPhoto ? (
                          <img
                            alt={name}
                            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                            decoding="async"
                            loading="eager"
                            src={validPhoto}
                            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 18%" }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EAF4F1] to-[#DCEBE7] dark:from-slate-800 dark:to-teal-950/50">
                            <span className="flex size-16 items-center justify-center rounded-full bg-[#0C2E28] font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium text-white">
                              {doctorInitials(name)}
                            </span>
                          </div>
                        )}
                      </Link>

                      <div>
                        <h3 className="truncate text-[17px] font-semibold tracking-tight text-[#111A18] dark:text-white">
                          <Link className="transition-colors hover:text-[#0D9488]" href={profileHref}>
                            {name}
                          </Link>
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[#5B6A65] dark:text-slate-400">
                          {designation} ·{" "}
                          {isBn
                            ? `${formatCount(doctor.experienceYears)} বছর অভিজ্ঞতা`
                            : `${formatCount(doctor.experienceYears)} yrs exp`}
                        </p>
                        {qualifications || location ? (
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#7A8782] dark:text-slate-500">
                            {qualifications ?? location}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                      <strong className="text-sm font-bold tabular-nums text-[#111A18] dark:text-white">
                        {feeLabel}
                      </strong>
                      <div className="flex items-center gap-3.5 text-xs font-semibold">
                        <Link
                          className="!text-[#5B6A65] transition hover:!text-[#0C2E28] dark:!text-slate-400 dark:hover:!text-teal-200"
                          href={profileHref}
                        >
                          {isBn ? "প্রোফাইল" : "Profile"}
                        </Link>
                        <Link
                          className="inline-flex items-center gap-1 !text-[#0C2E28] transition hover:!text-[#0D9488] dark:!text-teal-300"
                          href={bookingHref}
                        >
                          <span>{isBn ? "বুক করুন" : "Book Now"}</span>
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Card>
          </div>
        </section>
      ) : null}

      {/* 6.5 Live Health Programs Showcase */}
      {featuredPrograms.length ? (
        <section
          aria-labelledby="home-programs-title"
          className="border-b border-[#E3DFD4] bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-background"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <EditorialHeading
              ctaHref="/programs"
              ctaLabel={isBn ? "সব প্রোগ্রাম" : "View All"}
              id="home-programs-title"
              kicker={isBn ? "লাইভ গ্রুপ প্রোগ্রাম" : "Live Group Programs"}
              subtitle={
                isBn
                  ? "ডাক্তারের সাথে সরাসরি গ্রুপ ভিডিও কল, স্বাস্থ্য পরামর্শ এবং BMI, WHR, রক্তচাপ ও ব্লাড সুগার ট্র্যাকিং।"
                  : "Join doctor-led live group video calls with health tracking for BMI, WH Ratio, blood pressure, and blood sugar."
              }
              title={isBn ? "হেলথ ও লাইভ প্রোগ্রামসমূহ" : "Doctor-Led Health Programs"}
            />

            <Card className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white p-0 shadow-none md:grid-cols-2 md:divide-y-0 lg:grid-cols-3 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
              {featuredPrograms.map((program, index) => {
                const num = String(index + 1).padStart(2, "0");
                const title = localizedText(locale, program.name, program.nameBn);
                const summary = isBn ? program.summaryBn || program.summary : program.summary;
                const parsed = parseProgramDescription(program.description);
                const coverImageUrl = parsed.meta.coverImageUrl;
                const hasLiveNow = program.liveSessions.some((s) => s.status === "LIVE");
                const liveCount = program.liveSessions.length;
                const priceNum = Number(program.price);
                const priceText =
                  priceNum <= 0
                    ? isBn
                      ? "ফ্রি"
                      : "Free"
                    : formatMoney(program.price.toString(), program.currency, numberLocale);

                return (
                  <Link
                    className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#F7F5EF] dark:hover:bg-slate-900/50"
                    href={`/programs/${program.slug}`}
                    key={program.id}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono font-semibold text-[#7A8782]">{num}</span>
                          {hasLiveNow ? (
                            <Badge
                              className="h-5 rounded-full border-0 bg-rose-600 px-2 text-[10px] font-bold text-white"
                              variant="destructive"
                            >
                              LIVE NOW
                            </Badge>
                          ) : (
                            <Badge
                              className={cn(
                                "h-5 rounded-full px-2 text-[10px] font-medium",
                                priceNum <= 0
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "border-[#E3DFD4] bg-[#F7F5EF] text-[#4F5E59] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
                              )}
                              variant="outline"
                            >
                              {isBn ? "লাইভ গ্রুপ কল" : "Live Group Call"}
                            </Badge>
                          )}
                        </div>
                        <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
                      </div>

                      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800">
                        {coverImageUrl ? (
                          <img
                            alt={title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            decoding="async"
                            loading="eager"
                            src={coverImageUrl}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0C2E28] to-[#13423A] text-white">
                            <Video className="size-10 text-teal-200" />
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="line-clamp-2 text-[17px] font-semibold leading-snug tracking-tight text-[#111A18] dark:text-white">
                          {title}
                        </h3>
                        <p className="mt-1 line-clamp-1 text-xs text-[#5B6A65] dark:text-slate-400">
                          {program.coach?.name ?? (isBn ? "Holy Life টিম" : "Holy Life Team")} ·{" "}
                          {formatCount(program.durationDays)} {isBn ? "দিন" : "days"} ·{" "}
                          {formatCount(liveCount)} {isBn ? "লাইভ ক্লাস" : liveCount === 1 ? "live class" : "live classes"}
                        </p>
                        {summary ? (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5E6D68] dark:text-slate-400">
                            {summary}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                      <strong
                        className={cn(
                          "text-sm font-bold tabular-nums",
                          priceNum <= 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-[#111A18] dark:text-white",
                        )}
                      >
                        {priceText}
                      </strong>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0C2E28] dark:text-teal-300">
                        {isBn ? "প্রোগ্রাম দেখুন" : "Explore Program"}
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </Card>
          </div>
        </section>
      ) : null}

      {/* 7. Editorial Course Syllabus Shelf */}
      {featuredCourses.length ? (
        <section
          aria-labelledby="home-courses-title"
          className="border-b border-[#E3DFD4] bg-[#F7F5EF] py-16 sm:py-20 dark:border-slate-800 dark:bg-card/25"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <EditorialHeading
              ctaHref="/courses"
              ctaLabel={pickLocalized(locale, siteContent.coursesSection.ctaLabel, isBn ? "সব কোর্স" : "View All")}
              id="home-courses-title"
              kicker={pickLocalized(locale, siteContent.coursesSection.kicker, isBn ? "একাডেমি" : "Curriculum")}
              subtitle={pickLocalized(locale, siteContent.coursesSection.subtitle)}
              title={pickLocalized(locale, siteContent.coursesSection.title, isBn ? "স্বাস্থ্য ও ওয়েলনেস কোর্সসমূহ" : "Health & Wellness Courses")}
            />

            <Card className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white p-0 shadow-none md:grid-cols-2 md:divide-y-0 lg:grid-cols-3 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
              {featuredCourses.map((course, index) => {
                const num = String(index + 1).padStart(2, "0");
                const title = localizedText(locale, course.title, course.titleBn);
                const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
                const lessons = course.modules.reduce((sum, mod) => sum + mod.lessons.length, 0);
                const minutes = course.modules.reduce(
                  (sum, mod) => sum + mod.lessons.reduce((inner, l) => inner + l.durationMinutes, 0),
                  0,
                );
                const hours = Math.max(1, Math.round(minutes / 60));
                const priceNum = Number(course.price);
                const priceText =
                  priceNum <= 0
                    ? isBn
                      ? "ফ্রি"
                      : "Free"
                    : formatMoney(course.price.toString(), course.currency, numberLocale);
                const courseAvgRating = course.reviews.length
                  ? course.reviews.reduce((sum, rev) => sum + rev.rating, 0) / course.reviews.length
                  : 0;

                return (
                  <Link
                    className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#F7F5EF] dark:hover:bg-slate-900/50"
                    href={`/courses/${course.slug}`}
                    key={course.id}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono font-semibold text-[#7A8782]">{num}</span>
                          <Badge
                            className={cn(
                              "h-5 rounded-full px-2 text-[10px] font-medium",
                              priceNum <= 0
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "border-[#E3DFD4] bg-[#F7F5EF] text-[#4F5E59] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
                            )}
                            variant="outline"
                          >
                            {courseLevelLabel(locale, course.level)}
                          </Badge>
                        </div>
                        <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
                      </div>

                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800">
                        {course.thumbnailUrl ? (
                          <img
                            alt={title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            decoding="async"
                            loading="eager"
                            src={course.thumbnailUrl}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0C2E28] to-[#13423A] text-white">
                            <GraduationCap className="size-10 text-teal-200" />
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="line-clamp-2 text-[17px] font-semibold leading-snug tracking-tight text-[#111A18] dark:text-white">
                          {title}
                        </h3>
                        <p className="mt-1 line-clamp-1 text-xs text-[#5B6A65] dark:text-slate-400">
                          {categoryName} · {formatCount(lessons)} {isBn ? "লেসন" : "lessons"} ·{" "}
                          {formatCount(hours)}h
                          {courseAvgRating > 0 ? ` · ★ ${courseAvgRating.toFixed(1)}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                      <strong
                        className={cn(
                          "text-sm font-bold tabular-nums",
                          priceNum <= 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-[#111A18] dark:text-white",
                        )}
                      >
                        {priceText}
                      </strong>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0C2E28] dark:text-teal-300">
                        {isBn ? "কোর্স দেখুন" : "Explore Course"}
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </Card>
          </div>
        </section>
      ) : null}

      {/* 8. Swiss Editorial Process ("How Holy Life Works") */}
      <HomeHowItWorks
        brandName={branding.name}
        content={siteContent.howItWorksSection}
        locale={locale}
      />

      {/* 9. 2-Column Editorial FAQ Split */}
      <section
        aria-labelledby="home-faq-title"
        className="border-b border-[#E3DFD4] bg-[#F7F5EF] py-16 sm:py-24 dark:border-slate-800 dark:bg-card/25"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <div className="space-y-4 lg:col-span-4">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
              {pickLocalized(locale, siteContent.faqSection.kicker, isBn ? "সহায়তা ও তথ্য" : "Questions")}
            </span>
            <h2
              className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[40px] sm:leading-[1.08] dark:text-[#F5F3EE]"
              id="home-faq-title"
            >
              {pickLocalized(locale, siteContent.faqSection.title, isBn ? "সচরাচর জিজ্ঞাসিত প্রশ্ন" : "Frequently asked questions")}
            </h2>
            <p className="text-sm leading-relaxed text-[#4F5E59] dark:text-slate-300">
              {pickLocalized(locale, siteContent.faqSection.description)}
            </p>
            <div className="flex flex-wrap gap-5 pt-2 text-xs font-semibold">
              <Link
                className="inline-flex items-center gap-1 border-b border-[#0C2E28]/40 pb-0.5 !text-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                href="/verify-certificate"
              >
                {isBn ? "সার্টিফিকেট যাচাই" : "Verify Certificate"}
                <ArrowRight className="size-3.5" />
              </Link>
              <Link
                className="inline-flex items-center gap-1 border-b border-[#0C2E28]/40 pb-0.5 !text-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                href="/contact"
              >
                {isBn ? "যোগাযোগ করুন" : "Contact Clinic"}
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          <div className="divide-y divide-[#DDD8CB] border-y border-[#DDD8CB] lg:col-span-8 dark:divide-slate-800 dark:border-slate-800">
            {siteContent.faqSection.items.map((faq, idx) => (
              <details className="group py-5" key={`${idx}-${faq.question.en}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#111A18] sm:text-base dark:text-white [&::-webkit-details-marker]:hidden">
                  <span>{pickLocalized(locale, faq.question)}</span>
                  <ChevronDown className="size-4 shrink-0 text-[#0C2E28] transition-transform duration-200 group-open:rotate-180 dark:text-teal-300" />
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4F5E59] dark:text-slate-300">
                  {pickLocalized(locale, faq.answer)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Minimalist Warm-Stone Closing CTA */}
      <section aria-labelledby="home-start-title" className="bg-white py-16 sm:py-20 dark:bg-background">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 rounded-2xl border border-[#DFD9CB] bg-[#EFECE3] p-8 sm:p-12 lg:flex-row lg:items-center dark:border-slate-800 dark:bg-[#13221F]">
            <div className="max-w-2xl space-y-3">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0C2E28]/75 dark:text-teal-300">
                {pickLocalized(locale, siteContent.closingCta.kicker)}
              </span>
              <h2
                className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[40px] sm:leading-[1.08] dark:text-[#F5F3EE]"
                id="home-start-title"
              >
                {pickLocalized(locale, siteContent.closingCta.title)}
              </h2>
              <p className="text-sm leading-relaxed text-[#4B5A55] sm:text-[15px] dark:text-slate-300">
                {pickLocalized(locale, siteContent.closingCta.description)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
              <Link
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 rounded-lg bg-[#0C2E28] px-6 text-sm font-semibold !text-white transition hover:bg-[#13423A]",
                )}
                href={siteContent.closingCta.primaryHref || "/appointment"}
                style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
              >
                <span>{pickLocalized(locale, siteContent.closingCta.primaryLabel)}</span>
                <ArrowRight className="size-4" />
              </Link>
              <Link
                className="inline-flex h-12 items-center justify-center rounded-lg border border-[#0C2E28]/30 bg-white px-5 text-sm font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/40 dark:bg-transparent dark:!text-teal-100"
                href={accountHref ?? "/register"}
                style={{ color: "#0C2E28" }}
              >
                <span>
                  {accountHref
                    ? pickLocalized(locale, siteContent.closingCta.secondaryMemberLabel, isBn ? "আমার ড্যাশবোর্ড" : "Open My Dashboard")
                    : pickLocalized(locale, siteContent.closingCta.secondaryGuestLabel, isBn ? "ফ্রি অ্যাকাউন্ট" : "Create Member Account")}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <HomeFloatingConsult content={siteContent.floatingConsult} locale={locale} />
    </div>
  );
}
