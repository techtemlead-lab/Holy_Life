/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import {
  Accessibility,
  Activity,
  Apple,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Leaf,
  MapPin,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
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
import { formatMoney } from "@/lib/commerce/money";
import { listStoreProducts } from "@/lib/commerce/queries";
import { availableStock } from "@/lib/commerce/stock";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { uiText, type UiTextKey } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { listPublishedCourses } from "@/lib/learning/queries";
import { cn } from "@/lib/utils";

const quickServiceTiles: Array<{
  href: string;
  title: UiTextKey;
  image: string;
  imageAltEn: string;
  imageAltBn: string;
  bgClass: string;
  scrimColor: string;
  badgeEn: string;
  badgeBn: string;
  badgeClass: string;
  ctaEn: string;
  ctaBn: string;
  ctaColor: string;
}> = [
  {
    href: "/appointment",
    title: "home.healthTitle",
    image: "/home/service-doctor.jpg",
    imageAltEn: "Smiling Holy Life doctors",
    imageAltBn: "হলি লাইফের অভিজ্ঞ চিকিৎসকবৃন্দ",
    bgClass:
      "bg-[#F2FAF7] border-teal-900/10 hover:border-teal-400/80 dark:bg-teal-950/30 dark:border-teal-800/60",
    scrimColor: "#F2FAF7",
    badgeEn: "Live Slots",
    badgeBn: "লাইভ স্লট",
    badgeClass: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
    ctaEn: "Book Now",
    ctaBn: "বুক করুন",
    ctaColor: "!text-[#0F766E] dark:!text-teal-300",
  },
  {
    href: "/courses",
    title: "home.learningTitle",
    image: "/home/service-courses.jpg",
    imageAltEn: "Wellness course nutritionist with tablet",
    imageAltBn: "পুষ্টি ও স্বাস্থ্যশিক্ষা কোর্স",
    bgClass:
      "bg-[#F5F4FC] border-indigo-900/10 hover:border-indigo-400/80 dark:bg-indigo-950/30 dark:border-indigo-800/60",
    scrimColor: "#F5F4FC",
    badgeEn: "Free + Paid",
    badgeBn: "ফ্রি ও পেইড",
    badgeClass: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
    ctaEn: "Explore",
    ctaBn: "কোর্স দেখুন",
    ctaColor: "!text-[#4338CA] dark:!text-indigo-300",
  },
  {
    href: "/shop",
    title: "home.shopTitle",
    image: "/home/service-shop.jpg",
    imageAltEn: "Verified daily vitamins and supplements",
    imageAltBn: "ভেরিফায়েড স্বাস্থ্য পণ্য ও সাপ্লিমেন্ট",
    bgClass:
      "bg-[#F2FAF4] border-emerald-900/10 hover:border-emerald-400/80 dark:bg-emerald-950/30 dark:border-emerald-800/60",
    scrimColor: "#F2FAF4",
    badgeEn: "Verified Stock",
    badgeBn: "ভেরিফায়েড স্টক",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200/80",
    ctaEn: "Shop Deals",
    ctaBn: "শপ দেখুন",
    ctaColor: "!text-[#047857] dark:!text-emerald-300",
  },
  {
    href: "/dashboard",
    title: "home.dashboardTitle",
    image: "/home/service-portal.jpg",
    imageAltEn: "Digital healthcare member portal smartphone",
    imageAltBn: "ডিজিটাল প্রেসক্রিপশন ও হেলথ পোর্টাল",
    bgClass:
      "bg-[#F2F7FC] border-sky-900/10 hover:border-sky-400/80 dark:bg-sky-950/30 dark:border-sky-800/60",
    scrimColor: "#F2F7FC",
    badgeEn: "Digital Rx",
    badgeBn: "ডিজিটাল Rx",
    badgeClass: "bg-sky-50 text-sky-800 border border-sky-200/80",
    ctaEn: "Open Portal",
    ctaBn: "পোর্টাল খুলুন",
    ctaColor: "!text-[#0369A1] dark:!text-sky-300",
  },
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
      Icon: Sparkles,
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
    key: "diabetes",
    Icon: Activity,
    enTitle: "Diabetes & Sugar",
    bnTitle: "ডায়াবেটিস ও সুগার",
    enHint: "Glucose monitoring & diet",
    bnHint: "সুগার নিয়ন্ত্রণ ও ডায়েট",
    iconColor: "bg-cyan-50 text-cyan-700 border-cyan-200/80 dark:bg-cyan-950/60 dark:border-cyan-800 dark:text-cyan-300",
  },
  {
    key: "heart",
    Icon: HeartPulse,
    enTitle: "Heart & Blood Pressure",
    bnTitle: "হৃদরোগ ও রক্তচাপ",
    enHint: "BP, lipid & cardiac care",
    bnHint: "রক্তচাপ ও হার্টের যত্ন",
    iconColor: "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300",
  },
  {
    key: "weight",
    Icon: Scale,
    enTitle: "Weight & Diet Plan",
    bnTitle: "ওজন ও ডায়েট প্ল্যান",
    enHint: "Sustainable fat loss plan",
    bnHint: "বাস্তবসম্মত ওজন নিয়ন্ত্রণ",
    iconColor: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300",
  },
  {
    key: "stress",
    Icon: Brain,
    enTitle: "Stress, Sleep & Calm",
    bnTitle: "মানসিক চাপ ও ঘুম",
    enHint: "Anxiety, sleep & habits",
    bnHint: "উদ্বেগ, ঘুম ও প্রশান্তি",
    iconColor: "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300",
  },
  {
    key: "fitness",
    Icon: Dumbbell,
    enTitle: "Fitness & Mobility",
    bnTitle: "ফিটনেস ও ব্যায়াম",
    enHint: "Safe home movement plans",
    bnHint: "নিরাপদ হোম ওয়ার্কআউট",
    iconColor: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300",
  },
  {
    key: "checkup",
    Icon: Stethoscope,
    enTitle: "Preventive Checkup",
    bnTitle: "প্রতিরোধমূলক চেকআপ",
    enHint: "Full-body lifestyle review",
    bnHint: "নিয়মিত স্বাস্থ্য পরামর্শ",
    iconColor: "bg-teal-50 text-[#0D9488] border-teal-200/80 dark:bg-teal-950/60 dark:border-teal-800 dark:text-teal-300",
  },
];

const specialtyIconTones = [
  "bg-teal-50/90 text-[#0D9488] border-teal-200/70 dark:bg-teal-950/50 dark:border-teal-800/70 dark:text-teal-300",
  "bg-emerald-50/90 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/50 dark:border-emerald-800/70 dark:text-emerald-300",
  "bg-sky-50/90 text-sky-700 border-sky-200/70 dark:bg-sky-950/50 dark:border-sky-800/70 dark:text-sky-300",
  "bg-indigo-50/90 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/50 dark:border-indigo-800/70 dark:text-indigo-300",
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

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  id,
  ctaHref,
  ctaLabel,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  id: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488]">
          {eyebrow}
        </span>
        <h2
          className="text-2xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-[28px] sm:leading-[1.18] dark:text-white"
          id={id}
        >
          {title}
        </h2>
        <p className="max-w-2xl text-xs text-slate-500 sm:text-sm dark:text-slate-400">
          {subtitle}
        </p>
      </div>
      {ctaHref && ctaLabel ? (
        <Link
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold !text-slate-800 shadow-2xs transition hover:border-teal-400 hover:bg-teal-50/50 hover:!text-[#0F766E] dark:border-slate-700 dark:bg-card dark:!text-slate-100"
          href={ctaHref}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="size-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

export async function HomeExperience() {
  const [{ locale }, doctors, departments, courses, products] = await Promise.all([
    getUiPreferences(),
    listActiveDoctors().catch(() => []),
    db.medicalDepartment
      .findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        include: { _count: { select: { doctors: { where: { status: "ACTIVE" } } } } },
        take: 12,
      })
      .catch(() => []),
    listPublishedCourses({}).catch(() => []),
    listStoreProducts({}).catch(() => []),
  ]);

  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const selectedDate = todayInDhaka();

  const featuredDoctors = doctors.slice(0, 3);
  const featuredCourses = courses.slice(0, 3);
  const trendingProducts = products.slice(0, 4);

  return (
    <div className="bg-white text-slate-900 dark:bg-background dark:text-foreground">
      {/* 1. Core Service Quick-Access Strip + Elevated Appointment Finder */}
      <section
        aria-labelledby="home-quick-title"
        className="border-b border-slate-100 bg-white pb-12 pt-5 dark:border-slate-800 dark:bg-background"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-4 lg:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#0D9488]">
                {isBn ? "দ্রুত অ্যাক্সেস" : "Quick Access"}
              </span>
              <h2
                className="text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl dark:text-white"
                id="home-quick-title"
              >
                {uiText(locale, "home.quickTitle")}
              </h2>
            </div>
            <Link
              className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/90 bg-teal-50/70 px-3.5 py-1.5 text-xs font-semibold !text-[#0F766E] transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:!text-teal-200"
              href="/verify-certificate"
            >
              <Award className="size-3.5" />
              <span>{isBn ? "সার্টিফিকেট যাচাই" : "Verify certificate"}</span>
            </Link>
          </div>

          {/* 4 Photo-Backed Clean Editorial Service Tiles */}
          <div className="home-quick-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickServiceTiles.map((tile) => (
              <Link className="group block focus:outline-none" href={tile.href} key={tile.href}>
                <div
                  className={cn(
                    "relative flex h-[176px] flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-2xs transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:shadow-teal-950/8 sm:h-[184px]",
                    tile.bgClass,
                  )}
                >
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-[62%] overflow-hidden">
                    <img
                      alt={isBn ? tile.imageAltBn : tile.imageAltEn}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      decoding="async"
                      loading="eager"
                      src={tile.image}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition:
                          tile.href === "/dashboard"
                            ? "center center"
                            : tile.href === "/appointment"
                              ? "62% top"
                              : "60% top",
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-14"
                      style={{
                        background: `linear-gradient(90deg, ${tile.scrimColor} 0%, transparent 100%)`,
                      }}
                    />
                  </div>

                  <div className="relative z-10 flex max-w-[48%] flex-col gap-2">
                    <span
                      className={cn(
                        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                        tile.badgeClass,
                      )}
                    >
                      {isBn ? tile.badgeBn : tile.badgeEn}
                    </span>
                    <strong className="text-[16px] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white">
                      {uiText(locale, tile.title)}
                    </strong>
                  </div>

                  <span
                    className={cn(
                      "relative z-10 inline-flex w-fit items-center gap-1 rounded-full border border-slate-200/70 bg-white/95 px-3 py-1.5 text-xs font-bold shadow-2xs transition group-hover:bg-white dark:border-slate-700 dark:bg-slate-900/90",
                      tile.ctaColor,
                    )}
                  >
                    {isBn ? tile.ctaBn : tile.ctaEn}
                    <ArrowUpRight className="size-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Elevated Appointment Finder Bar */}
          <form
            action="/appointment"
            aria-label={isBn ? "দ্রুত অ্যাপয়েন্টমেন্ট খুঁজুন" : "Quick appointment search"}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_10px_30px_-16px_rgba(15,61,56,0.14)] dark:border-slate-800 dark:bg-card"
            method="get"
          >
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.85fr)_auto] lg:items-end">
              <div className="space-y-1">
                <label
                  className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"
                  htmlFor="hl-find-doctor"
                >
                  <Stethoscope className="size-3.5 text-[#0D9488]" />
                  {isBn ? "বিশেষজ্ঞ চিকিৎসক" : "Specialist"}
                </label>
                <select
                  className="h-10.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-medium text-slate-900 transition focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                  className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"
                  htmlFor="hl-find-mode"
                >
                  <Video className="size-3.5 text-[#0D9488]" />
                  {isBn ? "পরামর্শের মাধ্যম" : "Mode"}
                </label>
                <select
                  className="h-10.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-medium text-slate-900 transition focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                  className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"
                  htmlFor="hl-find-date"
                >
                  <Calendar className="size-3.5 text-[#0D9488]" />
                  {isBn ? "তারিখ" : "Date"}
                </label>
                <input
                  className="h-10.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-medium text-slate-900 transition focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  defaultValue={selectedDate}
                  id="hl-find-date"
                  min={selectedDate}
                  name="date"
                  type="date"
                />
              </div>

              <button
                className="inline-flex h-10.5 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold whitespace-nowrap !text-white shadow-sm shadow-teal-900/15 transition hover:opacity-95"
                style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                type="submit"
              >
                <Search className="size-4" />
                <span>{isBn ? "স্লট খুঁজুন" : "Find Slots"}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. Health Concern Clean Architectural Cards */}
      <section
        aria-labelledby="home-concerns-title"
        className="border-b border-slate-100 bg-[#F8FBFA] py-14 sm:py-16 dark:border-slate-800 dark:bg-card/30"
      >
        <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
          <SectionHeading
            ctaHref="/appointment"
            ctaLabel={isBn ? "সব দেখুন" : "View All"}
            eyebrow={isBn ? "স্বাস্থ্য সমস্যা" : "Health Concerns"}
            id="home-concerns-title"
            subtitle={
              isBn
                ? "যেকোনো স্বাস্থ্য সমস্যা বেছে নিন এবং দ্রুত অ্যাপয়েন্টমেন্ট বুক করুন।"
                : "Pick a common health concern to connect with the right specialist and care plan."
            }
            title={
              isBn
                ? "আপনার প্রয়োজন অনুযায়ী বিশেষজ্ঞ পরামর্শ নিন"
                : "Consult with Specialists according to your specific need"
            }
          />

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {concernTiles.map((concern) => {
              const ConcernIcon = concern.Icon;
              return (
                <Link
                  className="group flex min-h-[168px] flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400/80 hover:shadow-lg hover:shadow-teal-950/6 dark:border-slate-800 dark:bg-card"
                  href={`/appointment?date=${encodeURIComponent(selectedDate)}`}
                  key={concern.key}
                >
                  <div className="space-y-3.5">
                    <span
                      className={cn(
                        "inline-flex size-11 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
                        concern.iconColor,
                      )}
                    >
                      <ConcernIcon className="size-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold leading-snug text-slate-950 dark:text-white">
                        {isBn ? concern.bnTitle : concern.enTitle}
                      </h3>
                      <p className="mt-1 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
                        {isBn ? concern.bnHint : concern.enHint}
                      </p>
                    </div>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-bold text-[#0D9488] transition-colors group-hover:text-[#0F766E]">
                    {isBn ? "পরামর্শ নিন" : "Consult Now"}
                    <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Medical Specialty Directory Grid */}
      {departments.length ? (
        <section
          aria-labelledby="home-specialties-title"
          className="border-b border-slate-100 bg-white py-14 sm:py-16 dark:border-slate-800 dark:bg-background"
        >
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
            <SectionHeading
              ctaHref="/our-expertise"
              ctaLabel={isBn ? "আরও দেখুন" : "View More"}
              eyebrow={isBn ? "বিভাগসমূহ" : "Clinical Departments"}
              id="home-specialties-title"
              subtitle={
                isBn
                  ? "বিভাগ নির্বাচন করে উপলব্ধ বিশেষজ্ঞদের সময়সূচি দেখুন।"
                  : "Select a department to view available specialists and real-time consultation schedules."
              }
              title={isBn ? "কোন বিভাগের ডাক্তার খুঁজছেন?" : "What specialty do you want?"}
            />

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {departments.map((dept, index) => {
                const deptName = localizedText(locale, dept.name, dept.nameBn);
                const iconTone = specialtyIconTones[index % specialtyIconTones.length];
                const docCount = dept._count.doctors;
                const { Icon: DeptIcon, hint } = getSpecialtyMeta(dept.slug, dept.name, isBn);
                return (
                  <Link
                    className="group flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-4 py-5 text-center shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-card"
                    href={`/appointment?department=${encodeURIComponent(dept.slug)}&date=${encodeURIComponent(selectedDate)}`}
                    key={dept.id}
                  >
                    <span
                      className={cn(
                        "mb-3.5 inline-flex size-13 items-center justify-center rounded-2xl border transition-transform duration-150 group-hover:scale-105",
                        iconTone,
                      )}
                    >
                      <DeptIcon className="size-6" />
                    </span>
                    <strong className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 sm:text-[13px] dark:text-white">
                      {deptName}
                    </strong>
                    <span className="mt-1 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {hint}
                    </span>
                    <span
                      className={cn(
                        "mt-3 inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                        docCount > 0
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                      )}
                    >
                      {docCount > 0
                        ? `${formatCount(docCount)} ${isBn ? "জন চিকিৎসক" : docCount === 1 ? "doctor" : "doctors"}`
                        : isBn
                          ? "অনলাইনে বুক করুন"
                          : "Consult online"}
                    </span>
                  </Link>
                );
              })}
              {departments.length % 6 !== 0 ? (
                <Link
                  className="group flex flex-col items-center justify-center rounded-2xl border border-teal-200/80 bg-[#F2FAF7] px-4 py-5 text-center shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-md dark:border-teal-800/70 dark:bg-teal-950/30"
                  href="/our-expertise"
                >
                  <span className="mb-3.5 inline-flex size-13 items-center justify-center rounded-2xl border border-teal-200 bg-white text-[#0D9488] shadow-2xs transition-transform duration-150 group-hover:scale-105">
                    <ArrowRight className="size-6" />
                  </span>
                  <strong className="text-xs font-bold leading-snug text-teal-950 sm:text-[13px] dark:text-teal-100">
                    {isBn ? "সব বিভাগ" : "All Specialties"}
                  </strong>
                  <span className="mt-1 text-[11px] text-teal-800/80 dark:text-teal-300/80">
                    {isBn ? "সম্পূর্ণ তালিকা দেখুন" : "Browse full directory"}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Trending Healthy Products Strip */}
      {trendingProducts.length ? (
        <section
          aria-labelledby="home-products-title"
          className="border-b border-slate-100 bg-[#F8FBFA] py-14 sm:py-16 dark:border-slate-800 dark:bg-card/30"
        >
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
            <SectionHeading
              ctaHref="/shop"
              ctaLabel={isBn ? "সব দেখুন" : "View All"}
              eyebrow={isBn ? "হেলথস্টোর" : "HealthStore"}
              id="home-products-title"
              subtitle={
                isBn
                  ? "স্টক-নিয়ন্ত্রিত পুষ্টি ও সুস্থতার পণ্য, সহজ অনলাইন অর্ডার ও ১-পৃষ্ঠার ইনভয়েস।"
                  : "Stock-verified daily supplements and wellness essentials with instant 1-page A4 invoicing."
              }
              title={isBn ? "জনপ্রিয় হেলদি পণ্যসমূহ" : "Trending Healthy Products"}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trendingProducts.map((product) => {
                const variant = product.variants[0];
                if (!variant) return null;
                const prodImage = product.images[0] ?? null;
                const name = localizedText(locale, product.name, product.nameBn);
                const categoryName = localizedText(locale, product.category.name, product.category.nameBn);
                const priceNum = Number(variant.price);
                const compareNum = variant.compareAtPrice ? Number(variant.compareAtPrice) : 0;
                const savings = compareNum > priceNum ? Math.round(compareNum - priceNum) : 0;
                const stock = availableStock(variant.stockOnHand, variant.reservedStock);
                const avgRating = product.reviews.length
                  ? product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.reviews.length
                  : 0;

                return (
                  <Card
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border-slate-200/80 bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400/80 hover:shadow-lg hover:shadow-teal-950/6 dark:border-slate-800 dark:bg-card"
                    key={product.id}
                  >
                    <Link
                      aria-label={name}
                      className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                      href={`/shop/${product.slug}`}
                    >
                      {prodImage ? (
                        <img
                          alt={prodImage.altText ?? name}
                          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          decoding="async"
                          loading="eager"
                          src={prodImage.url}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
                          <ShoppingBag className="size-7 text-teal-600/70" />
                          <span className="text-[11px] font-semibold">{categoryName}</span>
                        </div>
                      )}

                      {savings > 0 ? (
                        <span className="absolute right-2.5 top-2.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                          ৳{formatCount(savings)} OFF
                        </span>
                      ) : (
                        <span className="absolute right-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0F766E] shadow-xs">
                          {isBn ? "ভেরিফায়েড" : "Verified"}
                        </span>
                      )}
                      {stock <= 0 ? (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {uiText(locale, "commerce.outOfStock")}
                        </span>
                      ) : null}
                    </Link>

                    <div className="mt-3.5 flex flex-1 flex-col justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                            {categoryName}
                          </span>
                          {avgRating > 0 ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-600">
                              <Star className="size-3 fill-amber-500 text-amber-500" />
                              {avgRating.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-slate-950 dark:text-white">
                          <Link
                            className="transition hover:text-[#0D9488]"
                            href={`/shop/${product.slug}`}
                          >
                            {name}
                          </Link>
                        </h3>
                      </div>

                      <div className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <strong className="text-base font-extrabold tabular-nums text-slate-950 dark:text-white">
                            {formatMoney(variant.price.toString(), "BDT", numberLocale)}
                          </strong>
                          {compareNum > priceNum ? (
                            <del className="text-xs font-medium tabular-nums text-slate-400">
                              {formatMoney(variant.compareAtPrice!.toString(), "BDT", numberLocale)}
                            </del>
                          ) : null}
                        </div>
                        <Link
                          className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-teal-200 bg-teal-50/40 text-xs font-bold !text-[#0F766E] transition hover:border-[#0D9488] hover:bg-[#0D9488] hover:!text-white dark:border-teal-800 dark:bg-teal-950/40 dark:!text-teal-300"
                          href={`/shop/${product.slug}`}
                        >
                          {isBn ? "পণ্য দেখুন" : "View Product"}
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. "Your Trusted Healthcare Partner" Calm Mint-Ivory Trust Band */}
      <section
        aria-labelledby="home-trust-title"
        className="border-y border-teal-900/10 bg-gradient-to-br from-[#F2FAF7] via-[#FFFFFF] to-[#ECF6F4] py-16 sm:py-20 dark:border-slate-800 dark:from-[#0C1D1B] dark:via-[#0F2422] dark:to-[#112A27]"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-10 px-3 sm:px-4 lg:grid-cols-12 lg:gap-12 lg:px-5">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/90 bg-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F766E] shadow-2xs dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
              <ShieldCheck className="size-3.5 text-[#0D9488]" />
              {isBn ? "বিশ্বস্ত স্বাস্থ্য প্ল্যাটফর্ম" : "Trusted by Members"}
            </span>
            <h2
              className="text-balance text-3xl font-extrabold tracking-[-0.025em] text-slate-950 sm:text-4xl lg:text-[42px] lg:leading-[1.1] dark:text-white"
              id="home-trust-title"
            >
              {isBn ? "আপনার বিশ্বস্ত স্বাস্থ্যসেবা সঙ্গী" : "Your Trusted Healthcare Partner"}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              {isBn
                ? "একই অ্যাকাউন্টে বিশেষজ্ঞ ডাক্তার পরামর্শ, স্বাস্থ্যশিক্ষা কোর্স, ওয়েলনেস প্রোগ্রাম এবং ভেরিফায়েড হেলদি শপ।"
                : "We bring preventive healthcare, verified doctors, structured wellness learning, and audited healthy essentials together under one platform."}
            </p>

            <div className="grid grid-cols-2 gap-3.5 pt-2 sm:grid-cols-4">
              {[
                { value: `${formatCount(doctors.length)}+`, label: isBn ? "বিশেষজ্ঞ চিকিৎসক" : "Active Specialists" },
                { value: `${formatCount(courses.length)}+`, label: isBn ? "ওয়েলনেস কোর্স" : "Wellness Courses" },
                { value: `${formatCount(products.length)}+`, label: isBn ? "হেলদি পণ্য" : "Shop Products" },
                { value: "100%", label: isBn ? "ডিজিটাল Rx ও ইনভয়েস" : "Digital Rx & Invoices" },
              ].map((stat) => (
                <div
                  className="rounded-2xl border border-teal-900/10 bg-white p-4 text-center shadow-sm shadow-teal-950/5 sm:text-left dark:border-teal-500/20 dark:bg-card"
                  key={stat.label}
                >
                  <strong className="block text-2xl font-extrabold tabular-nums text-[#0D9488] dark:text-teal-300">
                    {stat.value}
                  </strong>
                  <span className="mt-0.5 block text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[24px] bg-slate-100 shadow-2xl shadow-teal-950/15 ring-1 ring-slate-900/5">
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <img
                  alt={isBn ? "হলি লাইফ ক্লিনিকে ডাক্তারের পরামর্শ" : "Smiling doctor reviewing a care plan with a patient and family"}
                  className="absolute inset-0 h-full w-full object-cover"
                  decoding="async"
                  loading="eager"
                  src="/home/trust-care.jpg"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/45 via-slate-950/10 to-transparent"
                />
              </div>
              <div className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-2 rounded-full border border-white/75 bg-white/92 px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-lg backdrop-blur-md">
                <span className="size-2.5 rounded-full bg-emerald-500" />
                {isBn ? "অনলাইন ও চেম্বার সেবা চালু" : "Live Doctors · Online & In-Clinic"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Featured Specialists Row */}
      {featuredDoctors.length ? (
        <section
          aria-labelledby="home-doctors-title"
          className="border-b border-slate-100 bg-white py-14 sm:py-16 dark:border-slate-800 dark:bg-background"
        >
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
            <SectionHeading
              ctaHref="/our-expertise"
              ctaLabel={isBn ? "সব চিকিৎসক" : "View All"}
              eyebrow={isBn ? "বিশেষজ্ঞ টিম" : "Specialists"}
              id="home-doctors-title"
              subtitle={
                isBn
                  ? "প্রোফাইল দেখে সরাসরি অনলাইন ভিডিও বা চেম্বার সিরিয়াল বুক করুন।"
                  : "Explore verified profiles, consultation fees, and book instant online or chamber slots."
              }
              title={isBn ? "আমাদের অভিজ্ঞ চিকিৎসকবৃন্দ" : "Our Experienced Specialists"}
            />

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featuredDoctors.map((doctor) => {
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

                return (
                  <Card
                    className="group flex h-full flex-col justify-between rounded-2xl border-slate-200/80 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400/80 hover:shadow-lg hover:shadow-teal-950/6 dark:border-slate-800 dark:bg-card"
                    key={doctor.id}
                  >
                    <div className="flex flex-1 flex-col gap-3.5">
                      <div className="flex items-start gap-3.5">
                        <div className="relative size-16 shrink-0">
                          <div className="size-full overflow-hidden rounded-2xl border border-teal-200/70 bg-gradient-to-br from-[#0D9488] to-teal-700">
                            {validPhoto ? (
                              <img
                                alt={name}
                                className="h-full w-full object-cover object-top"
                                decoding="async"
                                loading="eager"
                                src={validPhoto}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-base font-bold text-white">
                                {doctorInitials(name)}
                              </div>
                            )}
                          </div>
                          <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-emerald-500" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="inline-flex max-w-full truncate rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0F766E] dark:bg-teal-950/60 dark:text-teal-300">
                            {departmentName}
                          </span>
                          <h3 className="truncate text-base font-bold text-slate-950 dark:text-white">
                            <Link className="transition hover:text-[#0D9488]" href={`/doctors/${doctor.slug}`}>
                              {name}
                            </Link>
                          </h3>
                          <p className="line-clamp-1 text-xs text-slate-500">{designation}</p>
                        </div>
                      </div>

                      {qualifications ? (
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {qualifications}
                        </p>
                      ) : null}

                      <div className="mt-auto space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                            <Clock className="size-3.5 text-[#0D9488]" />
                            {isBn
                              ? `${formatCount(doctor.experienceYears)} বছর অভিজ্ঞতা`
                              : `${formatCount(doctor.experienceYears)} yrs exp.`}
                          </span>
                          <strong className="text-sm font-extrabold tabular-nums text-slate-950 dark:text-white">
                            {feeLabel}
                          </strong>
                        </div>
                        {location ? (
                          <p className="flex items-center gap-1 truncate text-slate-500">
                            <MapPin className="size-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{location}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <Link
                        className="inline-flex h-9.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold !text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:!text-slate-100"
                        href={`/doctors/${doctor.slug}`}
                      >
                        {isBn ? "প্রোফাইল" : "View Profile"}
                      </Link>
                      <Link
                        className="inline-flex h-9.5 items-center justify-center rounded-xl text-xs font-bold !text-white shadow-2xs transition hover:opacity-95"
                        href={bookingHref}
                        style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                      >
                        {isBn ? "বুক করুন" : "Book Now"}
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* 7. Featured Health & Wellness Courses */}
      {featuredCourses.length ? (
        <section
          aria-labelledby="home-courses-title"
          className="bg-[#F8FBFA] py-14 sm:py-16 dark:bg-card/30"
        >
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
            <SectionHeading
              ctaHref="/courses"
              ctaLabel={isBn ? "সব কোর্স" : "View All"}
              eyebrow={isBn ? "একাডেমি" : "Academy"}
              id="home-courses-title"
              subtitle={
                isBn
                  ? "ফ্রি প্রিভিউ লেসন, কুইজ এবং যাচাইযোগ্য ডিজিটাল সার্টিফিকেটসহ শিখুন।"
                  : "Structured video courses with free previews, quizzes, and verifiable A4 certificates."
              }
              title={isBn ? "স্বাস্থ্য ও ওয়েলনেস কোর্সসমূহ" : "Health & Wellness Courses"}
            />

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((course) => {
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

                return (
                  <Card
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border-slate-200/80 bg-white shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-950/6 dark:border-slate-800 dark:bg-card"
                    key={course.id}
                  >
                    <Link
                      aria-label={title}
                      className="relative block aspect-[16/10] w-full overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-900 via-indigo-950 to-teal-950"
                      href={`/courses/${course.slug}`}
                    >
                      {course.thumbnailUrl ? (
                        <img
                          alt={title}
                          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          decoding="async"
                          loading="eager"
                          src={course.thumbnailUrl}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white">
                          <GraduationCap className="size-10 text-indigo-200" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-sm">
                          {courseLevelLabel(locale, course.level)}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10.5px] font-bold shadow-xs",
                            priceNum <= 0
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-slate-950",
                          )}
                        >
                          {priceText}
                        </span>
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div className="space-y-1.5">
                        <span className="block truncate text-[10.5px] font-bold uppercase tracking-wide text-[#4F46E5] dark:text-indigo-300">
                          {categoryName}
                        </span>
                        <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-950 dark:text-white">
                          <Link
                            className="transition hover:text-[#4F46E5]"
                            href={`/courses/${course.slug}`}
                          >
                            {title}
                          </Link>
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="size-3.5 text-slate-400" />
                            {formatCount(lessons)} {isBn ? "লেসন" : "lessons"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-slate-400" />
                            {formatCount(hours)}h
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5 text-slate-400" />
                            {formatCount(course._count.enrollments)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                        <Link
                          className="inline-flex h-9.5 w-full items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50/40 text-xs font-bold !text-[#4338CA] transition hover:border-[#4F46E5] hover:bg-[#4F46E5] hover:!text-white dark:border-indigo-800 dark:bg-indigo-950/40 dark:!text-indigo-300"
                          href={`/courses/${course.slug}`}
                        >
                          {isBn ? "কোর্স দেখুন" : "Explore Course"}
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* 8. Interactive "How Holy Life Works" Clinical Mint-Slate Stepper */}
      <HomeHowItWorks locale={locale} />

      {/* 9. Frequently Asked Questions Accordion Cards */}
      <section
        aria-labelledby="home-faq-title"
        className="bg-white py-14 sm:py-16 dark:bg-background"
      >
        <div className="mx-auto w-full max-w-4xl px-3 sm:px-4 lg:px-5">
          <div className="mb-8 text-center">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488]">
              {isBn ? "সহায়তা ও তথ্য" : "Help & Support"}
            </span>
            <h2
              className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-3xl dark:text-white"
              id="home-faq-title"
            >
              {isBn ? "সচরাচর জিজ্ঞাসিত প্রশ্ন" : "Frequently asked questions"}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? "আমাদের সেবা, পেমেন্ট, কোর্স ও সার্টিফিকেট সম্পর্কে সাধারণ প্রশ্নাবলী।"
                : "Quick answers about doctor bookings, payments, prescriptions, courses, and orders."}
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq) => (
              <details
                className="group rounded-2xl border border-slate-200/85 bg-white px-5 py-4 shadow-2xs transition open:border-teal-300 open:shadow-sm dark:border-slate-800 dark:bg-card dark:open:border-teal-700"
                key={faq.qEn}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-white [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-3">
                    <CheckCircle2 className="size-4 shrink-0 text-[#0D9488]" />
                    <span>{isBn ? faq.qBn : faq.qEn}</span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-[#0D9488] transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="mt-3 pl-7 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {isBn ? faq.aBn : faq.aEn}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Executive Deep Forest-Emerald Closing Membership CTA */}
      <section aria-labelledby="home-start-title" className="bg-white pb-16 pt-2 dark:bg-background">
        <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0A3631] via-[#0D4D45] to-[#11685D] p-7 shadow-xl shadow-teal-950/15 sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-8 lg:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl"
            />

            <div className="relative max-w-2xl space-y-3">
              <Badge
                className="border-white/25 bg-white/10 text-teal-100 backdrop-blur-sm"
                variant="outline"
              >
                <Sparkles className="mr-1.5 size-3" />
                {isBn ? "এক অ্যাকাউন্টে সম্পূর্ণ সুস্থতা" : "All-in-One Wellness Account"}
              </Badge>
              <h2
                className="text-balance text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl lg:text-[36px] lg:leading-[1.12]"
                id="home-start-title"
              >
                {isBn
                  ? "আজই আপনার স্বাস্থ্য ও সুস্থতার যাত্রা শুরু করুন"
                  : "Start Your Complete Healthcare & Wellness Journey"}
              </h2>
              <p className="text-sm leading-relaxed text-teal-50/85 sm:text-base">
                {isBn
                  ? "অ্যাপয়েন্টমেন্ট, ডিজিটাল প্রেসক্রিপশন, কোর্স, সার্টিফিকেট ও হেলদি শপ অর্ডার—সবকিছু এক জায়গায়।"
                  : "Manage appointments, signed A4 prescriptions, wellness courses, verifiable certificates, and healthy shop orders from one unified portal."}
              </p>
            </div>

            <div className="relative mt-6 flex flex-wrap items-center gap-3 lg:mt-0 lg:shrink-0">
              <Link
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-11 rounded-full bg-white px-6 text-sm font-bold !text-[#0A3631] shadow-md transition hover:bg-teal-50",
                )}
                href="/appointment"
                style={{ color: "#0A3631", backgroundColor: "#ffffff" }}
              >
                <span>{isBn ? "অ্যাপয়েন্টমেন্ট নিন" : "Book a Consultation"}</span>
                <ArrowRight className="size-4" />
              </Link>
              <Link
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/30 bg-white/10 px-5 text-sm font-bold !text-white backdrop-blur-sm transition hover:bg-white/20"
                href="/register"
                style={{ color: "#ffffff" }}
              >
                <span>{isBn ? "ফ্রি অ্যাকাউন্ট" : "Create Member Account"}</span>
              </Link>
              <Link
                className="inline-flex h-11 items-center gap-1.5 px-3 text-xs font-bold !text-teal-100 hover:!text-white hover:underline"
                href="/verify-certificate"
                style={{ color: "#ccfbf1" }}
              >
                <Award className="size-4" />
                <span>{isBn ? "সার্টিফিকেট যাচাই" : "Verify Certificate"}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <HomeFloatingConsult locale={locale} />
    </div>
  );
}
