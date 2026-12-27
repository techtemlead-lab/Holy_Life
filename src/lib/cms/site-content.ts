import type { Locale } from "@/lib/i18n/config";

export type LocalizedCopy = {
  en: string;
  bn: string;
};

export type HeroFactItem = {
  title: LocalizedCopy;
  desc: LocalizedCopy;
};

export type HeroSlideItem = {
  num: string;
  tabLabel: LocalizedCopy;
  kicker: LocalizedCopy;
  badgeText: LocalizedCopy;
  heading: LocalizedCopy;
  lead: LocalizedCopy;
  primaryText: LocalizedCopy;
  primaryLink: string;
  secondaryText: LocalizedCopy;
  secondaryLink: string;
  image: string;
  imageAlt: LocalizedCopy;
  imagePosition: string;
  caption: LocalizedCopy;
  facts: HeroFactItem[];
};

export type QuickServiceCardItem = {
  num: string;
  href: string;
  title: LocalizedCopy;
  image: string;
  imageAlt: LocalizedCopy;
  meta: LocalizedCopy;
  cta: LocalizedCopy;
  objectPosition: string;
};

export type ConcernIconKey =
  | "activity"
  | "heart"
  | "scale"
  | "brain"
  | "dumbbell"
  | "stethoscope"
  | "apple"
  | "leaf"
  | "wind"
  | "users"
  | "accessibility";

export type ConcernTileItem = {
  num: string;
  key: string;
  icon: ConcernIconKey;
  title: LocalizedCopy;
  hint: LocalizedCopy;
  href: string;
};

export type SectionHeadingCopy = {
  kicker: LocalizedCopy;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  ctaLabel: LocalizedCopy;
};

export type TrustStatItem = {
  valueOverride: string;
  label: LocalizedCopy;
};

export type HowItWorksIconKey =
  | "stethoscope"
  | "calendar"
  | "credit-card"
  | "file-check"
  | "dashboard"
  | "shield";

export type HowItWorksStepItem = {
  num: string;
  icon: HowItWorksIconKey;
  title: LocalizedCopy;
  body: LocalizedCopy;
  previewTitle: LocalizedCopy;
  previewHref: string;
  previewCta: LocalizedCopy;
  items: LocalizedCopy[];
};

export type FaqItem = {
  question: LocalizedCopy;
  answer: LocalizedCopy;
};

export type AuthHighlightItem = {
  icon: "stethoscope" | "file-text" | "sparkles" | "shield";
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
};

export type AboutIconKey =
  | "shield"
  | "heart"
  | "activity"
  | "doctor"
  | "users"
  | "award"
  | "sparkles"
  | "stethoscope"
  | "clipboard"
  | "globe";

export type AboutStatItem = {
  value: string;
  label: LocalizedCopy;
};

export type AboutStoryBlockItem = {
  id: string;
  eyebrow: LocalizedCopy;
  title: LocalizedCopy;
  body: LocalizedCopy;
};

export type AboutValueCardItem = {
  icon: AboutIconKey;
  title: LocalizedCopy;
  description: LocalizedCopy;
};

export type FounderPillarItem = {
  icon: AboutIconKey;
  title: LocalizedCopy;
  description: LocalizedCopy;
};

export type AboutHolyLifeConfig = {
  menuLabel: LocalizedCopy;
  menuSubtitle: LocalizedCopy;
  heroEyebrow: LocalizedCopy;
  heroTitle: LocalizedCopy;
  heroDescription: LocalizedCopy;
  heroImage: string;
  heroImageAlt: LocalizedCopy;
  heroTrustNote: LocalizedCopy;
  storyImage: string;
  storyImageCaption: LocalizedCopy;
  primaryCtaLabel: LocalizedCopy;
  primaryCtaHref: string;
  secondaryCtaLabel: LocalizedCopy;
  secondaryCtaHref: string;
  highlights: AboutStatItem[];
  storyBlocks: AboutStoryBlockItem[];
  valuesEyebrow: LocalizedCopy;
  valuesTitle: LocalizedCopy;
  valuesDescription: LocalizedCopy;
  values: AboutValueCardItem[];
  showFounderSpotlight: boolean;
  founderSpotlightBadge: LocalizedCopy;
  founderSpotlightName: LocalizedCopy;
  founderSpotlightBio: LocalizedCopy;
  founderSpotlightImage: string;
  founderSpotlightPrimaryLabel: LocalizedCopy;
  founderSpotlightPrimaryHref: string;
  founderSpotlightSecondaryLabel: LocalizedCopy;
  founderSpotlightSecondaryHref: string;
  ctaEyebrow: LocalizedCopy;
  ctaTitle: LocalizedCopy;
  ctaDescription: LocalizedCopy;
  ctaPrimaryLabel: LocalizedCopy;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: LocalizedCopy;
  ctaSecondaryHref: string;
};

export type MeetOurFounderConfig = {
  menuLabel: LocalizedCopy;
  menuSubtitle: LocalizedCopy;
  badge: LocalizedCopy;
  name: LocalizedCopy;
  role: LocalizedCopy;
  qualifications: LocalizedCopy;
  specialization: LocalizedCopy;
  bio: LocalizedCopy;
  portraitImage: string;
  portraitInitials: string;
  experienceLabel: LocalizedCopy;
  experienceValue: LocalizedCopy;
  feeLabel: LocalizedCopy;
  feeValueOverride: LocalizedCopy;
  chamberLabel: LocalizedCopy;
  chamberValue: LocalizedCopy;
  primaryCtaLabel: LocalizedCopy;
  primaryCtaHref: string;
  whatsappCtaLabel: LocalizedCopy;
  profileCtaLabel: LocalizedCopy;
  showFounderMessage: boolean;
  messageEyebrow: LocalizedCopy;
  messageTitle: LocalizedCopy;
  messageBody: LocalizedCopy;
  philosophyEyebrow: LocalizedCopy;
  philosophyTitle: LocalizedCopy;
  philosophyDescription: LocalizedCopy;
  pillars: FounderPillarItem[];
  showScheduleSection: boolean;
  scheduleTitle: LocalizedCopy;
  scheduleSubtitle: LocalizedCopy;
  scheduleLinkLabel: LocalizedCopy;
  closingBadge: LocalizedCopy;
  closingTitle: LocalizedCopy;
  closingDescription: LocalizedCopy;
  closingPrimaryLabel: LocalizedCopy;
  closingPrimaryHref: string;
  closingSecondaryLabel: LocalizedCopy;
  closingSecondaryHref: string;
  closingTertiaryLabel: LocalizedCopy;
  closingTertiaryHref: string;
};

export type ServiceCardItem = {
  id: string;
  icon: AboutIconKey;
  category: LocalizedCopy;
  title: LocalizedCopy;
  description: LocalizedCopy;
  highlights: LocalizedCopy[];
  ctaLabel: LocalizedCopy;
  ctaHref: string;
};

export type ServiceSimpleItem = {
  title: LocalizedCopy;
  description: LocalizedCopy;
};

export type OurServicesConfig = {
  menuLabel: LocalizedCopy;
  heroEyebrow: LocalizedCopy;
  heroTitle: LocalizedCopy;
  heroDescription: LocalizedCopy;
  heroImage: string;
  heroImageAlt: LocalizedCopy;
  heroTrustNote: LocalizedCopy;
  primaryCtaLabel: LocalizedCopy;
  primaryCtaHref: string;
  secondaryCtaLabel: LocalizedCopy;
  secondaryCtaHref: string;
  stats: AboutStatItem[];
  servicesEyebrow: LocalizedCopy;
  servicesTitle: LocalizedCopy;
  servicesDescription: LocalizedCopy;
  services: ServiceCardItem[];
  careJourneyEyebrow: LocalizedCopy;
  careJourneyTitle: LocalizedCopy;
  careJourneyDescription: LocalizedCopy;
  careJourneySteps: ServiceSimpleItem[];
  whoWeServeEyebrow: LocalizedCopy;
  whoWeServeTitle: LocalizedCopy;
  whoWeServeItems: ServiceSimpleItem[];
  ctaEyebrow: LocalizedCopy;
  ctaTitle: LocalizedCopy;
  ctaDescription: LocalizedCopy;
  ctaPrimaryLabel: LocalizedCopy;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: LocalizedCopy;
  ctaSecondaryHref: string;
};

export type SiteContentConfig = {
  heroSlides: HeroSlideItem[];
  quickSection: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    certificateLinkLabel: LocalizedCopy;
    tiles: QuickServiceCardItem[];
    finderSpecialistLabel: LocalizedCopy;
    finderModeLabel: LocalizedCopy;
    finderDateLabel: LocalizedCopy;
    finderButtonLabel: LocalizedCopy;
  };
  concernsSection: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    description: LocalizedCopy;
    ctaLabel: LocalizedCopy;
    ctaHref: string;
    items: ConcernTileItem[];
  };
  specialtiesSection: SectionHeadingCopy;
  productsSection: SectionHeadingCopy;
  doctorsSection: SectionHeadingCopy;
  coursesSection: SectionHeadingCopy;
  trustSection: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    description: LocalizedCopy;
    image: string;
    imageAlt: LocalizedCopy;
    imageCaption: LocalizedCopy;
    stats: TrustStatItem[];
  };
  howItWorksSection: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    description: LocalizedCopy;
    portalBadgeLabel: LocalizedCopy;
    securityNote: LocalizedCopy;
    steps: HowItWorksStepItem[];
  };
  faqSection: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    description: LocalizedCopy;
    items: FaqItem[];
  };
  closingCta: {
    kicker: LocalizedCopy;
    title: LocalizedCopy;
    description: LocalizedCopy;
    primaryLabel: LocalizedCopy;
    primaryHref: string;
    secondaryGuestLabel: LocalizedCopy;
    secondaryMemberLabel: LocalizedCopy;
  };
  floatingConsult: {
    enabled: boolean;
    pillLabel: LocalizedCopy;
    headerLabel: LocalizedCopy;
    title: LocalizedCopy;
    subtitle: LocalizedCopy;
    ctaLabel: LocalizedCopy;
    ctaHref: string;
    image: string;
  };
  footer: {
    brandDescription: LocalizedCopy;
    copyrightOverride: string;
    facebookUrl: string;
    youtubeUrl: string;
    instagramUrl: string;
    linkedinUrl: string;
  };
  authShell: {
    badge: LocalizedCopy;
    headline: LocalizedCopy;
    footerTagline: LocalizedCopy;
    highlights: AuthHighlightItem[];
  };
  pageHeaders: {
    shopTitle: LocalizedCopy;
    coursesTitle: LocalizedCopy;
    doctorsTitle: LocalizedCopy;
    appointmentEyebrow: LocalizedCopy;
    appointmentTitle: LocalizedCopy;
    appointmentAvailabilityEyebrow: LocalizedCopy;
    appointmentAvailabilityTitle: LocalizedCopy;
    blogKicker: LocalizedCopy;
    blogTitle: LocalizedCopy;
    founderTitle: LocalizedCopy;
    founderRole: LocalizedCopy;
    founderBio: LocalizedCopy;
    founderImage: string;
  };
  aboutHolyLife: AboutHolyLifeConfig;
  meetOurFounder: MeetOurFounderConfig;
  ourServices: OurServicesConfig;
};

export const SITE_CONTENT_SECTION_KEYS = [
  "heroSlides",
  "quickSection",
  "concernsSection",
  "specialtiesSection",
  "productsSection",
  "doctorsSection",
  "coursesSection",
  "trustSection",
  "howItWorksSection",
  "faqSection",
  "closingCta",
  "floatingConsult",
  "footer",
  "authShell",
  "pageHeaders",
  "aboutHolyLife",
  "meetOurFounder",
  "ourServices",
] as const;

export type SiteContentSectionKey = (typeof SITE_CONTENT_SECTION_KEYS)[number];

const CONCERN_ICONS = new Set<ConcernIconKey>([
  "activity",
  "heart",
  "scale",
  "brain",
  "dumbbell",
  "stethoscope",
  "apple",
  "leaf",
  "wind",
  "users",
  "accessibility",
]);

const HOW_ICONS = new Set<HowItWorksIconKey>([
  "stethoscope",
  "calendar",
  "credit-card",
  "file-check",
  "dashboard",
  "shield",
]);

const AUTH_ICONS = new Set<AuthHighlightItem["icon"]>([
  "stethoscope",
  "file-text",
  "sparkles",
  "shield",
]);

const ABOUT_ICONS = new Set<AboutIconKey>([
  "shield",
  "heart",
  "activity",
  "doctor",
  "users",
  "award",
  "sparkles",
  "stethoscope",
  "clipboard",
  "globe",
]);

export const DEFAULT_SITE_CONTENT: SiteContentConfig = {
  heroSlides: [
    {
      num: "01",
      tabLabel: { en: "Consultations", bn: "চিকিৎসক পরামর্শ" },
      kicker: {
        en: "Online & In-Clinic · Rangpur & Nationwide",
        bn: "অনলাইন ও ইন-ক্লিনিক · রংপুর ও সারাদেশ",
      },
      badgeText: { en: "Online & In-Clinic", bn: "Online & In-Clinic" },
      heading: {
        en: "Healthcare, learning, and wellness—together.",
        bn: "চিকিৎসা, শেখা, সুস্থতা—একসাথে।",
      },
      lead: {
        en: "Verified doctors, practical health courses, and curated essentials connected in one calm member account.",
        bn: "ডাক্তার, কোর্স ও প্রয়োজনীয় পণ্য—এক অ্যাকাউন্টে।",
      },
      primaryText: { en: "Book a consultation", bn: "অ্যাপয়েন্টমেন্ট নিন" },
      primaryLink: "/appointment",
      secondaryText: { en: "Explore our services", bn: "সেবাসমূহ দেখুন" },
      secondaryLink: "/about",
      image: "/home-hero-clinic.jpg",
      imageAlt: {
        en: "Doctor consulting a patient at Holy Life",
        bn: "ডাক্তার ও রোগীর পরামর্শ",
      },
      imagePosition: "center center",
      caption: {
        en: "Video & Chamber Consultations · Signed A4 Digital Rx",
        bn: "ভিডিও ও চেম্বার পরামর্শ · সাইন করা A4 ডিজিটাল প্রেসক্রিপশন",
      },
      facts: [
        {
          title: { en: "Verified Specialists", bn: "বিশেষজ্ঞ টিম" },
          desc: { en: "Doctor-led clinical care", bn: "যাচাইকৃত চিকিৎসক" },
        },
        {
          title: { en: "Signed A4 Digital Rx", bn: "A4 প্রেসক্রিপশন" },
          desc: { en: "Instant PDF & print view", bn: "ডিজিটাল ও প্রিন্টযোগ্য" },
        },
        {
          title: { en: "Video & Chamber", bn: "ভিডিও ও চেম্বার" },
          desc: { en: "Online slots or serials", bn: "তাৎক্ষণিক স্লট বুকিং" },
        },
      ],
    },
    {
      num: "02",
      tabLabel: { en: "Academy", bn: "একাডেমি" },
      kicker: {
        en: "Holy Life Academy · Guided Health Education",
        bn: "হলি লাইফ একাডেমি · ফ্রি প্রিভিউ ও সনদ",
      },
      badgeText: { en: "Free Previews", bn: "Free Previews" },
      heading: {
        en: "Structured Health, Nutrition & Fitness with Verified Certificates",
        bn: "স্বাস্থ্য, পুষ্টি ও ফিটনেস শিখুন যাচাইযোগ্য সনদসহ",
      },
      lead: {
        en: "Doctor-designed video modules, module-end MCQ quizzes, free preview lessons, and publicly verifiable A4 certificates.",
        bn: "অভিজ্ঞ চিকিৎসকদের তৈরি ভিডিও মডিউল, MCQ কুইজ এবং পাবলিকলি যাচাইযোগ্য A4 ডিজিটাল সার্টিফিকেট এক পোর্টালেই।",
      },
      primaryText: { en: "Explore Courses", bn: "কোর্সসমূহ দেখুন" },
      primaryLink: "/courses",
      secondaryText: { en: "Verify Certificate", bn: "সার্টিফিকেট যাচাই" },
      secondaryLink: "/verify-certificate",
      image: "/home/service-courses.jpg",
      imageAlt: {
        en: "Holy Life Academy nutrition instructor",
        bn: "হলি লাইফ একাডেমি ইনস্ট্রাক্টর",
      },
      imagePosition: "50% 15%",
      caption: {
        en: "Free Preview Lessons · MCQ Quizzes & Verifiable A4 Certificate",
        bn: "ফ্রি প্রিভিউ লেসন · মডিউলভিত্তিক কুইজ ও যাচাইযোগ্য A4 সনদ",
      },
      facts: [
        {
          title: { en: "Free Preview Lessons", bn: "ফ্রি প্রিভিউ" },
          desc: { en: "Watch before enrolling", bn: "ভর্তির আগেই দেখুন" },
        },
        {
          title: { en: "Structured Modules", bn: "কুইজ ও অগ্রগতি" },
          desc: { en: "Video, quizzes & progress", bn: "মডিউলভিত্তিক মূল্যায়ন" },
        },
        {
          title: { en: "Verified Certificates", bn: "পাবলিক ভেরিফিকেশন" },
          desc: { en: "Public HLC code lookup", bn: "ইউনিক HLC সনদ কোড" },
        },
      ],
    },
    {
      num: "03",
      tabLabel: { en: "HealthStore", bn: "হেলথস্টোর" },
      kicker: {
        en: "Holy Life HealthStore · Curated Essentials",
        bn: "হলি লাইফ হেলথস্টোর · স্টক ভেরিফায়েড",
      },
      badgeText: { en: "Stock Verified", bn: "Stock Verified" },
      heading: {
        en: "Curated Daily Supplements & Verified Wellness Essentials",
        bn: "দৈনন্দিন সুস্থতার জন্য যাচাইকৃত সাপ্লিমেন্ট ও স্বাস্থ্যপণ্য",
      },
      lead: {
        en: "Quality-checked daily essentials with instant bKash and SSLCommerz checkout, photo-backed tracking, and 1-page A4 invoices.",
        bn: "নিয়ন্ত্রিত স্টক, বিকাশ ও কার্ডে নিরাপদ চেকআউট এবং ড্যাশবোর্ডে ছবিসহ ১-পৃষ্ঠার অফিসিয়াল A4 ইনভয়েস।",
      },
      primaryText: { en: "Browse HealthStore", bn: "শপ ব্রাউজ করুন" },
      primaryLink: "/shop",
      secondaryText: { en: "Consult a Doctor", bn: "ডাক্তারের পরামর্শ" },
      secondaryLink: "/appointment",
      image: "/home/service-shop.jpg",
      imageAlt: {
        en: "Curated supplements at Holy Life HealthStore",
        bn: "হলি লাইফ হেলথস্টোর সাপ্লিমেন্ট",
      },
      imagePosition: "center center",
      caption: {
        en: "Audited Inventory · Instant bKash & Card · 1-Page A4 Invoice",
        bn: "ভেরিফায়েড স্টক · বিকাশ ও কার্ড পেমেন্ট · ১-পৃষ্ঠার A4 ইনভয়েস",
      },
      facts: [
        {
          title: { en: "Audited Inventory", bn: "স্টক ভেরিফায়েড" },
          desc: { en: "Real-time stock control", bn: "মান নিয়ন্ত্রিত ইনভেন্টরি" },
        },
        {
          title: { en: "Instant Checkout", bn: "তাৎক্ষণিক পেমেন্ট" },
          desc: { en: "bKash, Nagad & cards", bn: "বিকাশ, নগদ ও কার্ড" },
        },
        {
          title: { en: "1-Page A4 Invoices", bn: "১-পৃষ্ঠার ইনভয়েস" },
          desc: { en: "Photo-backed order trail", bn: "ছবিসহ অর্ডার ট্র্যাকিং" },
        },
      ],
    },
  ],
  quickSection: {
    kicker: { en: "Four Core Pillars", bn: "প্ল্যাটফর্ম সেবা" },
    title: { en: "What would you like to do today?", bn: "আজ কী করতে চান?" },
    certificateLinkLabel: { en: "Verify certificate", bn: "সার্টিফিকেট যাচাই" },
    tiles: [
      {
        num: "01",
        href: "/appointment",
        title: { en: "Book a doctor", bn: "ডাক্তার বুক করুন" },
        image: "/home/service-doctor.jpg",
        imageAlt: { en: "Holy Life doctors", bn: "হলি লাইফের অভিজ্ঞ চিকিৎসকবৃন্দ" },
        meta: { en: "Video slots & chamber serials", bn: "ভিডিও স্লট ও চেম্বার সিরিয়াল" },
        cta: { en: "Book Now", bn: "বুক করুন" },
        objectPosition: "50% 15%",
      },
      {
        num: "02",
        href: "/courses",
        title: { en: "Continue learning", bn: "শেখা চালিয়ে যান" },
        image: "/home/service-courses.jpg",
        imageAlt: { en: "Wellness course nutritionist with tablet", bn: "পুষ্টি ও স্বাস্থ্যশিক্ষা কোর্স" },
        meta: { en: "Free previews & HLC certificates", bn: "ফ্রি প্রিভিউ ও যাচাইযোগ্য সনদ" },
        cta: { en: "Explore", bn: "কোর্স দেখুন" },
        objectPosition: "50% 15%",
      },
      {
        num: "03",
        href: "/shop",
        title: { en: "Shop healthier", bn: "স্বাস্থ্যসম্মত কেনাকাটা" },
        image: "/home/service-shop.jpg",
        imageAlt: { en: "Verified daily vitamins and supplements", bn: "ভেরিফায়েড স্বাস্থ্য পণ্য ও সাপ্লিমেন্ট" },
        meta: { en: "Audited stock & 1-page invoices", bn: "ভেরিফায়েড স্টক ও A4 ইনভয়েস" },
        cta: { en: "Shop Store", bn: "শপ দেখুন" },
        objectPosition: "center center",
      },
      {
        num: "04",
        href: "/dashboard",
        title: { en: "Open my dashboard", bn: "আমার ড্যাশবোর্ড খুলুন" },
        image: "/home/service-portal.jpg",
        imageAlt: { en: "Digital healthcare member portal smartphone", bn: "ডিজিটাল প্রেসক্রিপশন ও হেলথ পোর্টাল" },
        meta: { en: "Signed A4 Rx, vitals & orders", bn: "ডিজিটাল Rx, ভাইটালস ও অর্ডার" },
        cta: { en: "Open Portal", bn: "পোর্টাল খুলুন" },
        objectPosition: "center center",
      },
    ],
    finderSpecialistLabel: { en: "Specialist", bn: "বিশেষজ্ঞ চিকিৎসক" },
    finderModeLabel: { en: "Mode", bn: "পরামর্শের মাধ্যম" },
    finderDateLabel: { en: "Date", bn: "তারিখ" },
    finderButtonLabel: { en: "Find Slots", bn: "স্লট খুঁজুন" },
  },
  concernsSection: {
    kicker: { en: "Clinical Focus", bn: "স্বাস্থ্য সমস্যা" },
    title: {
      en: "Care organized around what you actually need",
      bn: "আপনার প্রয়োজন অনুযায়ী বিশেষজ্ঞ পরামর্শ নিন",
    },
    description: {
      en: "Instead of guessing which department to pick, start with a common health focus and connect straight with a verified specialist.",
      bn: "ডায়াবেটিস, হৃদরোগ, ওজন নিয়ন্ত্রণ কিংবা ঘুমের সমস্যা—যেকোনো বিষয়ে সরাসরি সঠিক চিকিৎসকের সাথে যুক্ত হোন।",
    },
    ctaLabel: { en: "View all consultation options", bn: "সব সমস্যা দেখুন" },
    ctaHref: "/appointment",
    items: [
      {
        num: "01",
        key: "diabetes",
        icon: "activity",
        title: { en: "Diabetes & Blood Sugar", bn: "ডায়াবেটিস ও সুগার" },
        hint: { en: "Glucose monitoring, HbA1c planning & diet", bn: "সুগার নিয়ন্ত্রণ ও ডায়েট পরামর্শ" },
        href: "/appointment",
      },
      {
        num: "02",
        key: "heart",
        icon: "heart",
        title: { en: "Heart & Blood Pressure", bn: "হৃদরোগ ও রক্তচাপ" },
        hint: { en: "Hypertension, lipid control & cardiac prevention", bn: "রক্তচাপ ও হার্টের যত্ন" },
        href: "/appointment",
      },
      {
        num: "03",
        key: "weight",
        icon: "scale",
        title: { en: "Weight & Nutrition Plan", bn: "ওজন ও ডায়েট প্ল্যান" },
        hint: { en: "Doctor-guided sustainable metabolic plans", bn: "বাস্তবসম্মত ওজন নিয়ন্ত্রণ" },
        href: "/appointment",
      },
      {
        num: "04",
        key: "stress",
        icon: "brain",
        title: { en: "Stress, Sleep & Calm", bn: "মানসিক চাপ ও ঘুম" },
        hint: { en: "Sleep hygiene, anxiety relief & lifestyle care", bn: "উদ্বেগ, ঘুম ও প্রশান্তি" },
        href: "/appointment",
      },
      {
        num: "05",
        key: "fitness",
        icon: "dumbbell",
        title: { en: "Fitness & Safe Mobility", bn: "ফিটনেস ও ব্যায়াম" },
        hint: { en: "Joint-friendly home movement & posture rehab", bn: "নিরাপদ হোম ওয়ার্কআউট" },
        href: "/appointment",
      },
      {
        num: "06",
        key: "checkup",
        icon: "stethoscope",
        title: { en: "Preventive Health Review", bn: "প্রতিরোধমূলক চেকআপ" },
        hint: { en: "Comprehensive annual lifestyle consultation", bn: "নিয়মিত স্বাস্থ্য পরামর্শ" },
        href: "/appointment",
      },
    ],
  },
  specialtiesSection: {
    kicker: { en: "Departments", bn: "ক্লিনিক্যাল বিভাগ" },
    title: { en: "What specialty do you want?", bn: "কোন বিভাগের ডাক্তার খুঁজছেন?" },
    subtitle: {
      en: "Browse departments to check real-time consultation schedules and fees.",
      bn: "বিভাগ নির্বাচন করে উপলব্ধ বিশেষজ্ঞদের সময়সূচি দেখুন।",
    },
    ctaLabel: { en: "View More", bn: "সব বিভাগ" },
  },
  productsSection: {
    kicker: { en: "Apothecary", bn: "হেলথস্টোর" },
    title: { en: "Trending Healthy Products", bn: "জনপ্রিয় হেলদি পণ্যসমূহ" },
    subtitle: {
      en: "Stock-verified daily supplements and wellness essentials with 1-page A4 invoices.",
      bn: "স্টক-নিয়ন্ত্রিত পুষ্টি ও সুস্থতার পণ্য, সহজ অনলাইন অর্ডার ও ১-পৃষ্ঠার ইনভয়েস।",
    },
    ctaLabel: { en: "View All", bn: "শপ দেখুন" },
  },
  doctorsSection: {
    kicker: { en: "Faculty", bn: "বিশেষজ্ঞ টিম" },
    title: { en: "Our Experienced Specialists", bn: "আমাদের অভিজ্ঞ চিকিৎসকবৃন্দ" },
    subtitle: {
      en: "Verified physician profiles with transparent fees and direct booking.",
      bn: "প্রোফাইল দেখে সরাসরি অনলাইন ভিডিও বা চেম্বার সিরিয়াল বুক করুন।",
    },
    ctaLabel: { en: "View All", bn: "সব চিকিৎসক" },
  },
  coursesSection: {
    kicker: { en: "Curriculum", bn: "একাডেমি" },
    title: { en: "Health & Wellness Courses", bn: "স্বাস্থ্য ও ওয়েলনেস কোর্সসমূহ" },
    subtitle: {
      en: "Doctor-led courses with free previews, MCQ quizzes, and verifiable A4 certificates.",
      bn: "ফ্রি প্রিভিউ লেসন, কুইজ এবং যাচাইযোগ্য ডিজিটাল সার্টিফিকেটসহ শিখুন।",
    },
    ctaLabel: { en: "View All", bn: "সব কোর্স" },
  },
  trustSection: {
    kicker: { en: "Clinical Standard", bn: "বিশ্বস্ত স্বাস্থ্য প্ল্যাটফর্ম" },
    title: { en: "Your Trusted Healthcare Partner", bn: "আপনার বিশ্বস্ত স্বাস্থ্যসেবা সঙ্গী" },
    description: {
      en: "Doctor-led preventive healthcare, structured wellness courses, and audited healthy essentials — unified in one calm, transparent member experience.",
      bn: "একই অ্যাকাউন্টে বিশেষজ্ঞ ডাক্তার পরামর্শ, স্বাস্থ্যশিক্ষা কোর্স, ওয়েলনেস প্রোগ্রাম এবং ভেরিফায়েড হেলদি শপ।",
    },
    image: "/home/trust-care.jpg",
    imageAlt: {
      en: "Smiling doctor reviewing a care plan with a patient and family",
      bn: "হলি লাইফ ক্লিনিকে ডাক্তারের পরামর্শ",
    },
    imageCaption: {
      en: "Holy Life Medical Centre · Rangpur Chamber & Nationwide Telemedicine",
      bn: "হলি লাইফ মেডিকেল সেন্টার · রংপুর চেম্বার ও সারাদেশে টেলিমেডিসিন",
    },
    stats: [
      { valueOverride: "", label: { en: "Specialists", bn: "বিশেষজ্ঞ চিকিৎসক" } },
      { valueOverride: "", label: { en: "Courses", bn: "ওয়েলনেস কোর্স" } },
      { valueOverride: "", label: { en: "Products", bn: "হেলদি পণ্য" } },
      { valueOverride: "100%", label: { en: "Digital Rx", bn: "ডিজিটাল Rx" } },
    ],
  },
  howItWorksSection: {
    kicker: { en: "Patient Journey", bn: "ব্যবহারবিধি" },
    title: { en: "How Holy Life Works", bn: "হলি লাইফ কীভাবে কাজ করে" },
    description: {
      en: "From finding the right specialist to receiving signed A4 prescriptions and tracking orders in five calm steps.",
      bn: "ডাক্তার বুকিং, নিরাপদ পেমেন্ট, সাইনড প্রেসক্রিপশন ও হেলথ শপ—সবকিছু সাজানো সহজ ৫টি ধাপে।",
    },
    portalBadgeLabel: { en: "Holy Life Portal", bn: "Holy Life Portal" },
    securityNote: {
      en: "Audited, private & mobile-ready workflow",
      bn: "নিরাপদ ও অডিটকৃত ক্লিনিক্যাল সিস্টেম",
    },
    steps: [
      {
        num: "01",
        icon: "stethoscope",
        title: { en: "Find Your Specialty & Doctor", bn: "বিভাগ ও বিশেষজ্ঞ ডাক্তার খুঁজুন" },
        body: {
          en: "Browse verified specialists by department, experience, fee, and consultation availability.",
          bn: "বিভাগ, অভিজ্ঞতা, ফি এবং উপলব্ধ সময় দেখে পছন্দের ডাক্তার নির্বাচন করুন।",
        },
        previewTitle: { en: "Choose a Specialist", bn: "ডাক্তার নির্বাচন করুন" },
        previewHref: "/our-expertise",
        previewCta: { en: "Browse specialists", bn: "ডাক্তার দেখুন" },
        items: [
          { en: "Cardiology & Preventive Heart Care", bn: "কার্ডিওলজি ও হৃদরোগ" },
          { en: "Lifestyle & Metabolic Medicine", bn: "লাইফস্টাইল ও মেটাবলিক মেডিসিন" },
          { en: "Nutrition & Clinical Dietetics", bn: "পুষ্টি ও ডায়েট পরামর্শ" },
        ],
      },
      {
        num: "02",
        icon: "calendar",
        title: { en: "Pick Video Slot or Chamber Serial", bn: "ভিডিও স্লট বা চেম্বার সিরিয়াল নিন" },
        body: {
          en: "Select an online video consultation time or reserve an in-clinic chamber serial number.",
          bn: "অনলাইন ভিডিও কলের সময় বেছে নিন অথবা সরাসরি চেম্বারের সিরিয়াল বুক করুন।",
        },
        previewTitle: { en: "Consultation Mode", bn: "অ্যাপয়েন্টমেন্ট মাধ্যম" },
        previewHref: "/appointment",
        previewCta: { en: "Book a slot", bn: "স্লট বুক করুন" },
        items: [
          { en: "Online Video Consultation · Live slots", bn: "অনলাইন ভিডিও কল · লাইভ স্লট" },
          { en: "In-Clinic Chamber · Auto serial #1, #2", bn: "চেম্বার ভিজিট · অটো সিরিয়াল #১, #২" },
          { en: "Instant doctor confirmation & link", bn: "ডাক্তার কনফার্মেশন ও মিটিং লিংক" },
        ],
      },
      {
        num: "03",
        icon: "credit-card",
        title: { en: "Pay Securely Online", bn: "নিরাপদ অনলাইন পেমেন্ট করুন" },
        body: {
          en: "Pay consultation fees, courses, or shop orders smoothly via bKash, SSLCommerz, or cards.",
          bn: "বিকাশ, এসএসএলকমার্জ বা কার্ডের মাধ্যমে নিরাপদে পেমেন্ট সম্পন্ন করুন।",
        },
        previewTitle: { en: "Unified Checkout", bn: "নিরাপদ চেকআউট" },
        previewHref: "/dashboard/payments",
        previewCta: { en: "Open payments hub", bn: "পেমেন্ট হাব দেখুন" },
        items: [
          { en: "bKash Tokenized PGW", bn: "বিকাশ অনলাইন পেমেন্ট" },
          { en: "SSLCommerz Cards, Nagad & Rocket", bn: "এসএসএলকমার্জ কার্ড ও MFS" },
          { en: "Official 1-Page Printable Receipt", bn: "১-পৃষ্ঠার অফিসিয়াল রিসিট" },
        ],
      },
      {
        num: "04",
        icon: "file-check",
        title: { en: "Attend Call & Receive Signed Rx", bn: "পরামর্শ নিন ও A4 প্রেসক্রিপশন পান" },
        body: {
          en: "Join your telemedicine link directly from the portal and download signed A4 prescriptions.",
          bn: "ড্যাশবোর্ড থেকে ভিডিও কলে যুক্ত হোন এবং সাইন করা A4 প্রেসক্রিপশন ডাউনলোড করুন।",
        },
        previewTitle: { en: "Signed A4 Prescription", bn: "ডিজিটাল প্রেসক্রিপশন" },
        previewHref: "/dashboard/healthcare/prescriptions",
        previewCta: { en: "View prescriptions", bn: "প্রেসক্রিপশন দেখুন" },
        items: [
          { en: "Direct Zoom / Google Meet join link", bn: "সরাসরি জুম / গুগল মিট লিংক" },
          { en: "2-column signed A4 digital Rx PDF", bn: "২-কলাম সাইন করা A4 প্রেসক্রিপশন PDF" },
          { en: "Dosage schedule & follow-up dates", bn: "ওষুধের নিয়ম ও ফলো-আপ তারিখ" },
        ],
      },
      {
        num: "05",
        icon: "dashboard",
        title: { en: "Track Health, Courses & Orders", bn: "কোর্স, অর্ডার ও স্বাস্থ্য ট্র্যাক করুন" },
        body: {
          en: "Keep vitals history, verified course certificates, wellness plans, and shop orders together.",
          bn: "ভাইটালস রেকর্ড, কোর্স সার্টিফিকেট, ওয়েলনেস প্ল্যান ও শপ অর্ডার সবই এক পোর্টালে।",
        },
        previewTitle: { en: "One Unified Member Portal", bn: "একীভূত মেম্বার পোর্টাল" },
        previewHref: "/dashboard",
        previewCta: { en: "Open member portal", bn: "ড্যাশবোর্ড খুলুন" },
        items: [
          { en: "Longitudinal vitals & visit history", bn: "ভাইটালস ও ভিজিট হিস্ট্রি" },
          { en: "Course progress & HLC certificates", bn: "কোর্স ও যাচাইযোগ্য সনদ" },
          { en: "Photo-backed orders & A4 invoices", bn: "ছবিসহ অর্ডার ও A4 ইনভয়েস" },
        ],
      },
    ],
  },
  faqSection: {
    kicker: { en: "Questions", bn: "সহায়তা ও তথ্য" },
    title: { en: "Frequently asked questions", bn: "সচরাচর জিজ্ঞাসিত প্রশ্ন" },
    description: {
      en: "Straightforward answers on consultations, payments, prescriptions, courses, and orders.",
      bn: "আমাদের সেবা, পেমেন্ট, কোর্স ও সার্টিফিকেট সম্পর্কে সাধারণ প্রশ্নাবলী।",
    },
    items: [
      {
        question: {
          en: "How do I book an online video or in-clinic chamber appointment?",
          bn: "আমি কীভাবে অনলাইন ভিডিও বা চেম্বার সিরিয়াল বুক করব?",
        },
        answer: {
          en: "Choose your specialist and date on the Appointment page, select Online Video Consultation or In-Clinic Chamber Serial, and pay securely using bKash or SSLCommerz.",
          bn: "অ্যাপয়েন্টমেন্ট পেজ থেকে পছন্দের ডাক্তার ও তারিখ বেছে নিয়ে অনলাইন ভিডিও কল অথবা চেম্বার সিরিয়াল সিলেক্ট করুন এবং বিকাশ বা এসএসএলকমার্জের মাধ্যমে পেমেন্ট সম্পন্ন করুন।",
        },
      },
      {
        question: {
          en: "How do I receive and print my digital prescription?",
          bn: "আমি আমার ডিজিটাল প্রেসক্রিপশন কীভাবে পাব ও প্রিন্ট করব?",
        },
        answer: {
          en: "Once your doctor completes and signs the prescription, it appears instantly in your Member Dashboard under Healthcare → Prescriptions with a single-page A4 print and PDF download option.",
          bn: "ডাক্তার প্রেসক্রিপশন সাইন করার সাথে সাথেই আপনার মেম্বার ড্যাশবোর্ডের Healthcare → Prescriptions সেকশনে ১-পৃষ্ঠার A4 প্রিন্ট ও PDF ডাউনলোড লিংক পাবেন।",
        },
      },
      {
        question: {
          en: "Which payment methods are supported?",
          bn: "কোন কোন পেমেন্ট মাধ্যম সাপোর্ট করে?",
        },
        answer: {
          en: "We support bKash Tokenized PGW, SSLCommerz (Visa, Mastercard, Nagad, Rocket, net banking), and any additional gateway enabled by the clinic administration.",
          bn: "বিকাশ, এসএসএলকমার্জ (ভিসা, মাস্টারকার্ড, নগদ, রকেট ও ব্যাংক) এবং অ্যাডমিন কর্তৃক সক্রিয়কৃত যেকোনো গেটওয়ে দিয়ে পেমেন্ট করা যায়।",
        },
      },
      {
        question: {
          en: "Can I preview a course before enrolling or buying?",
          bn: "কোর্সে এনরোল বা কেনার আগে কি প্রিভিউ ভিডিও দেখা যায়?",
        },
        answer: {
          en: "Yes! Every course with marked preview lessons lets visitors watch free preview videos directly on the course details page before enrolling.",
          bn: "হ্যাঁ! যেসব কোর্সে প্রিভিউ লেসন সেট করা আছে, সেগুলো কেনার আগেই কোর্স ডিটেইলস পেজে ফ্রি দেখা যাবে।",
        },
      },
      {
        question: {
          en: "How can an employer or anyone verify a course certificate?",
          bn: "কোর্স সার্টিফিকেট কীভাবে অনলাইনে যাচাই করা যায়?",
        },
        answer: {
          en: "Visit the public Verify Certificate page (/verify-certificate), paste the certificate issue code (e.g. HLC-2026...), and view the authentic certificate and downloadable PDF—no login required.",
          bn: "পাবলিক Verify Certificate পেজে (/verify-certificate) গিয়ে সার্টিফিকেট ইস্যু কোড (যেমন HLC-2026...) দিলেই লগইন ছাড়াই সার্টিফিকেট ও PDF দেখা যাবে।",
        },
      },
      {
        question: {
          en: "Where can I see product photos, order status, and invoices?",
          bn: "পণ্যের ছবি, অর্ডার স্ট্যাটাস এবং ইনভয়েস কোথায় দেখব?",
        },
        answer: {
          en: "Open Dashboard → Shopping → My Orders to view every product photo, live delivery progress stepper, payment status, and a printable 1-page A4 invoice with product thumbnails.",
          bn: "ড্যাশবোর্ডের Shopping → My Orders পেজে প্রতিটি পণ্যের ছবি, ডেলিভারি প্রগ্রেস, পেমেন্ট স্ট্যাটাস এবং ছবিসহ ১-পৃষ্ঠার A4 ইনভয়েস পাবেন।",
        },
      },
    ],
  },
  closingCta: {
    kicker: { en: "Begin Your Care", bn: "এক অ্যাকাউন্টে সম্পূর্ণ সুস্থতা" },
    title: {
      en: "Start Your Complete Healthcare & Wellness Journey",
      bn: "আজই আপনার স্বাস্থ্য ও সুস্থতার যাত্রা শুরু করুন",
    },
    description: {
      en: "Manage appointments, signed A4 prescriptions, wellness courses, verifiable certificates, and healthy shop orders from one calm account.",
      bn: "অ্যাপয়েন্টমেন্ট, ডিজিটাল প্রেসক্রিপশন, কোর্স, সার্টিফিকেট ও হেলদি শপ অর্ডার—সবকিছু এক জায়গায়।",
    },
    primaryLabel: { en: "Book a Consultation", bn: "অ্যাপয়েন্টমেন্ট নিন" },
    primaryHref: "/appointment",
    secondaryGuestLabel: { en: "Create Member Account", bn: "ফ্রি অ্যাকাউন্ট" },
    secondaryMemberLabel: { en: "Open My Dashboard", bn: "আমার ড্যাশবোর্ড" },
  },
  floatingConsult: {
    enabled: true,
    pillLabel: { en: "Consult Now", bn: "ডাক্তার লাইভ" },
    headerLabel: { en: "Live Doctors", bn: "লাইভ ডাক্তার" },
    title: { en: "Online & Chamber", bn: "অনলাইন ও চেম্বার সেবা" },
    subtitle: { en: "Instant booking & Rx", bn: "সাইন করা A4 প্রেসক্রিপশন" },
    ctaLabel: { en: "Book Now", bn: "বুক করুন" },
    ctaHref: "/appointment",
    image: "/home/service-doctor.jpg",
  },
  footer: {
    brandDescription: {
      en: "Doctor-led integrated healthcare, practical lifestyle courses, and trusted wellness essentials.",
      bn: "ডাক্তার-পরিচালিত সমন্বিত স্বাস্থ্যসেবা, লাইফস্টাইল কোর্স এবং বিশ্বস্ত ওয়েলনেস শপ।",
    },
    copyrightOverride: "",
    facebookUrl: "",
    youtubeUrl: "",
    instagramUrl: "",
    linkedinUrl: "",
  },
  authShell: {
    badge: { en: "One secure account", bn: "একটি নিরাপদ অ্যাকাউন্ট" },
    headline: {
      en: "Healthcare, courses, and shopping—connected clearly.",
      bn: "চিকিৎসা, কোর্স ও কেনাকাটা—একটি পরিষ্কার অভিজ্ঞতায়।",
    },
    footerTagline: {
      en: "Doctor-led integrated care",
      bn: "চিকিৎসক-নেতৃত্বাধীন স্বাস্থ্যসেবা",
    },
    highlights: [
      {
        icon: "stethoscope",
        title: { en: "Clinical Care", bn: "ক্লিনিক্যাল কনসালটেশন" },
        subtitle: {
          en: "Chamber & video consultations",
          bn: "অনলাইন ও চেম্বার অ্যাপয়েন্টমেন্ট",
        },
      },
      {
        icon: "file-text",
        title: { en: "Digital Rx", bn: "ডিজিটাল প্রেসক্রিপশন" },
        subtitle: {
          en: "Signed prescriptions & vitals",
          bn: "তাৎক্ষণিক পিডিএফ ও হেলথ রেকর্ড",
        },
      },
      {
        icon: "sparkles",
        title: { en: "Unified Wellness", bn: "ইন্টিগ্রেটেড ওয়েলনেস" },
        subtitle: { en: "Programs, courses & shop", bn: "কোর্স, প্রোগ্রাম ও শপিং" },
      },
    ],
  },
  pageHeaders: {
    shopTitle: { en: "Healthy Shop", bn: "হলি লাইফ শপ" },
    coursesTitle: { en: "Course Catalog", bn: "কোর্সসমূহ" },
    doctorsTitle: { en: "Our Specialists", bn: "আমাদের বিশেষজ্ঞ চিকিৎসকবৃন্দ" },
    appointmentEyebrow: {
      en: "Consultations · Online Video & Chamber Serial",
      bn: "পরামর্শ · অনলাইন ভিডিও ও চেম্বার সিরিয়াল",
    },
    appointmentTitle: { en: "Book an appointment", bn: "অ্যাপয়েন্টমেন্ট নিন" },
    appointmentAvailabilityEyebrow: { en: "Live availability", bn: "হালনাগাদ সময়সূচি" },
    appointmentAvailabilityTitle: {
      en: "Choose doctor, date & consultation mode",
      bn: "ডাক্তার, তারিখ ও পরামর্শের মাধ্যম নির্বাচন করুন",
    },
    blogKicker: { en: "Holy Life articles", bn: "হলি লাইফ স্বাস্থ্য নিবন্ধ" },
    blogTitle: { en: "Latest articles", bn: "সর্বশেষ স্বাস্থ্য নিবন্ধ" },
    founderTitle: { en: "", bn: "" },
    founderRole: { en: "Founder & CEO", bn: "প্রতিষ্ঠাতা ও সিইও" },
    founderBio: { en: "", bn: "" },
    founderImage: "",
  },
  aboutHolyLife: {
    menuLabel: { en: "About Holy Life", bn: "হলি লাইফ সম্পর্কে" },
    menuSubtitle: {
      en: "Our mission, vision & integrated care model",
      bn: "আমাদের লক্ষ্য, ভিশন ও সমন্বিত স্বাস্থ্যসেবা",
    },
    heroEyebrow: { en: "About Holy Life", bn: "হলি লাইফ সম্পর্কে" },
    heroTitle: {
      en: "Doctor-led integrated care built around prevention and sustainable lifestyle change.",
      bn: "প্রতিরোধ ও টেকসই জীবনধারা পরিবর্তনের ওপর ভিত্তি করে ডাক্তার-নেতৃত্বাধীন সমন্বিত স্বাস্থ্যসেবা।",
    },
    heroDescription: {
      en: "Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, wellness coaching, and conventional medical care in one connected platform.",
      bn: "হলি লাইফ একটি সমন্বিত প্ল্যাটফর্মে প্রতিরোধমূলক স্বাস্থ্যসেবা, লাইফস্টাইল মেডিসিন, ফিটনেস, পুষ্টি, ওয়েলনেস কোচিং এবং প্রথাগত চিকিৎসাসেবাকে একত্রিত করেছে।",
    },
    heroImage: "/home/trust-care.jpg",
    heroImageAlt: {
      en: "Holy Life doctor consulting with patients",
      bn: "রোগীদের সাথে পরামর্শরত হলি লাইফের চিকিৎসক",
    },
    heroTrustNote: {
      en: "Prevent. Progress. Prosper. · Evidence-Based Care",
      bn: "প্রতিরোধ · অগ্রগতি · সমৃদ্ধি · প্রমাণভিত্তিক স্বাস্থ্যসেবা",
    },
    storyImage: "/home-hero-clinic.jpg",
    storyImageCaption: {
      en: "Rangpur Chamber & Nationwide Online Consultations",
      bn: "রংপুর চেম্বার ও সারাদেশে অনলাইন কনসালটেশন",
    },
    primaryCtaLabel: { en: "Explore our services", bn: "সেবাসমূহ দেখুন" },
    primaryCtaHref: "/services",
    secondaryCtaLabel: { en: "Meet our experts", bn: "আমাদের বিশেষজ্ঞরা" },
    secondaryCtaHref: "/our-expertise",
    highlights: [
      {
        value: "100%",
        label: { en: "Doctor-led care", bn: "ডাক্তার-নির্দেশিত যত্ন" },
      },
      {
        value: "360°",
        label: { en: "Holistic lifestyle model", bn: "সমন্বিত জীবনধারা মডেল" },
      },
      {
        value: "24/7",
        label: { en: "Digital health records", bn: "ডিজিটাল স্বাস্থ্য রেকর্ড" },
      },
      {
        value: "BD",
        label: { en: "Nationwide telemedicine", bn: "সারাদেশে টেলিমেডিসিন" },
      },
    ],
    storyBlocks: [
      {
        id: "problem",
        eyebrow: { en: "Problem statement", bn: "সমস্যার প্রেক্ষাপট" },
        title: {
          en: "The growing burden of lifestyle-related chronic disease needs earlier action.",
          bn: "জীবনধারা-সংক্রান্ত দীর্ঘমেয়াদী রোগের ক্রমবর্ধমান ঝুঁকি মোকাবিলায় প্রাথমিক পদক্ষেপ জরুরি।",
        },
        body: {
          en: "Bangladesh is experiencing a rapid rise in non-communicable diseases (NCDs), including diabetes, hypertension, obesity, cardiovascular diseases, and other lifestyle-related conditions. While most people seek medical care only after developing illness, access to comprehensive preventive healthcare and integrated lifestyle management services remains limited.",
          bn: "বাংলাদেশে ডায়াবেটিস, উচ্চ রক্তচাপ, স্থূলতা, হৃদরোগসহ জীবনধারা-সংক্রান্ত অসংক্রামক রোগ (NCD) দ্রুত বাড়ছে। বেশিরভাগ মানুষ অসুস্থ হওয়ার পরই চিকিৎসা নেন, ফলে প্রতিরোধমূলক স্বাস্থ্যসেবা ও সমন্বিত জীবনধারা ব্যবস্থাপনার সুযোগ সীমিত থেকে যায়।",
        },
      },
      {
        id: "mission",
        eyebrow: { en: "Our mission", bn: "আমাদের লক্ষ্য" },
        title: {
          en: "Empower people and organizations to build sustainable healthy lifestyles.",
          bn: "ব্যক্তি ও প্রতিষ্ঠানকে টেকসই সুস্থ জীবনধারা গড়ে তুলতে সক্ষম করা।",
        },
        body: {
          en: "Our mission is to reduce the burden of non-communicable diseases (NCDs) by empowering individuals and organizations to adopt sustainable healthy lifestyle practices. We also provide evidence-based, holistic and integrated healthcare along with conventional medical care.",
          bn: "আমাদের লক্ষ্য হলো টেকসই ও স্বাস্থ্যকর জীবনধারা অনুশীলনে ব্যক্তি ও প্রতিষ্ঠানকে সহায়তা করে অসংক্রামক রোগের ঝুঁকি কমানো। প্রথাগত চিকিৎসার পাশাপাশি আমরা প্রমাণভিত্তিক ও সমন্বিত স্বাস্থ্যসেবা প্রদান করি।",
        },
      },
      {
        id: "vision",
        eyebrow: { en: "Our vision", bn: "আমাদের ভিশন" },
        title: {
          en: "Transform lives through prevention, lifestyle modification, and integrated healthcare.",
          bn: "প্রতিরোধ, জীবনধারা পরিবর্তন এবং সমন্বিত স্বাস্থ্যসেবার মাধ্যমে জীবনের ইতিবাচক রূপান্তর।",
        },
        body: {
          en: "To become Bangladesh's leading doctor-led integrated health, fitness and wellness platform, transforming lives through prevention, lifestyle modification and evidence-based holistic and integrated healthcare.",
          bn: "প্রতিরোধ, জীবনধারা পরিবর্তন এবং প্রমাণভিত্তিক সমন্বিত স্বাস্থ্যসেবার মাধ্যমে বাংলাদেশের শীর্ষস্থানীয় ডাক্তার-নেতৃত্বাধীন হেলথ, ফিটনেস ও ওয়েলনেস প্ল্যাটফর্ম হিসেবে প্রতিষ্ঠিত হওয়া।",
        },
      },
      {
        id: "belief",
        eyebrow: { en: "Our belief", bn: "আমাদের বিশ্বাস" },
        title: {
          en: "Health is built through care, lifestyle, movement, nutrition, well-being, and continuous monitoring.",
          bn: "সঠিক জীবনধারা, ব্যায়াম, পুষ্টি, মানসিক প্রশান্তি ও নিয়মিত ফলো-আপেই গড়ে ওঠে সুস্থ জীবন।",
        },
        body: {
          en: "Holy Life believes that a healthy life can be achieved not only through medical treatment but also through the right lifestyle, regular physical activity, a balanced diet, mental well-being and continuous health monitoring. Our goal is to make individuals, families, and society healthy and happy.\n\nLive healthy, stay fit.",
          bn: "হলি লাইফ বিশ্বাস করে যে শুধু ওষুধের মাধ্যমে নয়, বরং সঠিক জীবনধারা, নিয়মিত শারীরিক ব্যায়াম, সুষম খাদ্য, মানসিক সুস্থতা এবং ধারাবাহিক স্বাস্থ্য পর্যবেক্ষণের মাধ্যমেই প্রকৃত সুস্থতা অর্জন সম্ভব।\n\nসুস্থ থাকুন, ফিট থাকুন।",
        },
      },
    ],
    valuesEyebrow: { en: "Why Holy Life", bn: "কেন হলি লাইফ" },
    valuesTitle: {
      en: "A practical, preventive model designed for lasting health",
      bn: "দীর্ঘমেয়াদী সুস্থতার জন্য একটি বাস্তবসম্মত ও প্রতিরোধমূলক মডেল",
    },
    valuesDescription: {
      en: "Every service connects medical expertise with everyday habits so members can achieve measurable progress.",
      bn: "প্রতিটি সেবা চিকিৎসা-বিশেষজ্ঞতার সাথে দৈনন্দিন অভ্যাসকে যুক্ত করে যেন আপনি বাস্তবসম্মত ও স্থায়ী অগ্রগতি পান।",
    },
    values: [
      {
        icon: "shield",
        title: { en: "Prevention First", bn: "প্রতিরোধে অগ্রাধিকার" },
        description: {
          en: "Proactive risk assessment and early guidance before chronic conditions escalate.",
          bn: "দীর্ঘমেয়াদী রোগ জটিল হওয়ার আগেই ঝুঁকি নির্ণয় ও প্রাথমিক প্রতিরোধমূলক নির্দেশনা।",
        },
      },
      {
        icon: "doctor",
        title: { en: "Doctor-Led Standards", bn: "চিকিৎসক-নেতৃত্বাধীন মান" },
        description: {
          en: "Evidence-based protocols overseen by qualified physicians and nutritionists.",
          bn: "অভিজ্ঞ চিকিৎসক ও পুষ্টিবিদদের তত্ত্বাবধানে প্রমাণভিত্তিক স্বাস্থ্যসেবা ও গাইডলাইন।",
        },
      },
      {
        icon: "heart",
        title: { en: "Holistic Integration", bn: "সমন্বিত সুস্থতা" },
        description: {
          en: "Addressing physical, nutritional, mental, and sleep health together.",
          bn: "শারীরিক, পুষ্টিগত, মানসিক এবং ঘুমের স্বাস্থ্যকে একসাথে গুরুত্ব দেওয়া।",
        },
      },
      {
        icon: "activity",
        title: { en: "Continuous Follow-Up", bn: "নিরবচ্ছিন্ন ফলো-আপ" },
        description: {
          en: "Digital prescriptions, vitals tracking, courses, and coaching in one portal.",
          bn: "ডিজিটাল প্রেসক্রিপশন, ভাইটাল ট্র্যাকিং, কোর্স ও কোচিং—সবকিছু এক পোর্টালে।",
        },
      },
    ],
    showFounderSpotlight: true,
    founderSpotlightBadge: { en: "Founder & CEO", bn: "প্রতিষ্ঠাতা ও প্রধান নির্বাহী" },
    founderSpotlightName: { en: "", bn: "" },
    founderSpotlightBio: { en: "", bn: "" },
    founderSpotlightImage: "",
    founderSpotlightPrimaryLabel: { en: "Meet Our Founder", bn: "প্রতিষ্ঠাতার সাথে পরিচিত হোন" },
    founderSpotlightPrimaryHref: "/about-dr-kawsar-ahmed",
    founderSpotlightSecondaryLabel: { en: "Book visit", bn: "অ্যাপয়েন্টমেন্ট" },
    founderSpotlightSecondaryHref: "/appointment?doctor=dr-kawsar-ahmed",
    ctaEyebrow: { en: "Live healthy, stay fit", bn: "সুস্থ থাকুন, ফিট থাকুন" },
    ctaTitle: {
      en: "Start your preventive health journey with Holy Life.",
      bn: "হলি লাইফের সাথে আপনার প্রতিরোধমূলক স্বাস্থ্যযাত্রা শুরু করুন।",
    },
    ctaDescription: {
      en: "Book a consultation with our doctors, explore guided wellness programs, or browse practical health courses.",
      bn: "আমাদের চিকিৎসকদের সাথে পরামর্শ করুন, ওয়েলনেস প্রোগ্রামে যুক্ত হোন অথবা স্বাস্থ্যশিক্ষা কোর্সগুলো দেখুন।",
    },
    ctaPrimaryLabel: { en: "Book a consultation", bn: "অ্যাপয়েন্টমেন্ট নিন" },
    ctaPrimaryHref: "/appointment",
    ctaSecondaryLabel: { en: "Explore programs", bn: "প্রোগ্রামসমূহ দেখুন" },
    ctaSecondaryHref: "/programs",
  },
  meetOurFounder: {
    menuLabel: { en: "Meet Our Founder", bn: "প্রতিষ্ঠাতার সাথে পরিচিত হোন" },
    menuSubtitle: {
      en: "Leadership, clinical philosophy & schedule",
      bn: "নেতৃত্ব, চিকিৎসা দর্শন ও সময়সূচি",
    },
    badge: {
      en: "Founder & CEO · Holy Life",
      bn: "প্রতিষ্ঠাতা ও প্রধান নির্বাহী · Holy Life",
    },
    name: { en: "Dr. Kawsar Ahmed", bn: "ডা. কাওসার আহমেদ" },
    role: { en: "Founder & CEO", bn: "প্রতিষ্ঠাতা ও সিইও" },
    qualifications: {
      en: "MBBS, Preventive Healthcare & Lifestyle Medicine",
      bn: "এমবিবিএস, লাইফস্টাইল মেডিসিন ও প্রিভেন্টিভ কেয়ার বিশেষজ্ঞ",
    },
    specialization: {
      en: "Preventive Healthcare, Lifestyle Medicine & Integrated Wellness",
      bn: "প্রিভেন্টিভ হেলথকেয়ার, মেটাবলিক ও ওয়েলনেস মেডিসিন",
    },
    bio: {
      en: "Dr. Kawsar Ahmed is the Founder & CEO of Holy Life, dedicated to reducing lifestyle-related chronic diseases through early prevention, evidence-based holistic care, personalized nutrition, movement coaching, and continuous medical follow-up.",
      bn: "ডা. কাওসার আহমেদ Holy Life-এর প্রতিষ্ঠাতা ও প্রধান নির্বাহী কর্মকর্তা। প্রতিরোধমূলক স্বাস্থ্যসেবা, জীবনধারা পরিবর্তন, পুষ্টি, নিয়মিত ব্যায়াম এবং আধুনিক চিকিৎসাবিজ্ঞানের সমন্বয়ে দীর্ঘমেয়াদী সুস্থতা গড়ে তোলাই তাঁর লক্ষ্য।",
    },
    portraitImage: "",
    portraitInitials: "KA",
    experienceLabel: { en: "Experience", bn: "অভিজ্ঞতা" },
    experienceValue: { en: "", bn: "" },
    feeLabel: { en: "Consultation Fee", bn: "কনসালটেশন ফি" },
    feeValueOverride: { en: "", bn: "" },
    chamberLabel: { en: "Chamber", bn: "চেম্বার" },
    chamberValue: { en: "", bn: "" },
    primaryCtaLabel: { en: "Book Consultation", bn: "অ্যাপয়েন্টমেন্ট বুক করুন" },
    primaryCtaHref: "/appointment?doctor=dr-kawsar-ahmed",
    whatsappCtaLabel: { en: "WhatsApp Inquiry", bn: "WhatsApp যোগাযোগ" },
    profileCtaLabel: { en: "View Clinical Profile", bn: "ডাক্তার প্রোফাইল" },
    showFounderMessage: true,
    messageEyebrow: { en: "Message from our founder", bn: "প্রতিষ্ঠাতার বার্তা" },
    messageTitle: {
      en: "Building a healthier Bangladesh one sustainable habit at a time",
      bn: "প্রতিটি পরিবারের জন্য সহজলভ্য ও প্রতিরোধমূলক স্বাস্থ্যসেবা নিশ্চিত করা",
    },
    messageBody: {
      en: "Too many families face preventable chronic illnesses simply because guidance arrives too late. At Holy Life, we bring doctors, practical nutrition, safe fitness, and continuous follow-up under one roof so lasting health feels achievable—not overwhelming.",
      bn: "সঠিক সময়ে প্রতিরোধমূলক দিকনির্দেশনা না পাওয়ায় অসংখ্য পরিবার দীর্ঘমেয়াদী রোগে ভুগছেন। Holy Life-এ আমরা চিকিৎসক, বাস্তবসম্মত পুষ্টি, নিরাপদ ব্যায়াম এবং নিয়মিত ফলো-আপকে এক ছাতার নিচে নিয়ে এসেছি যেন দীর্ঘমেয়াদী সুস্থতা সবার জন্য সহজ হয়।",
    },
    philosophyEyebrow: { en: "Clinical philosophy", bn: "চিকিৎসা দর্শন" },
    philosophyTitle: {
      en: "Evidence-based medicine paired with sustainable daily habits",
      bn: "সুস্থতা শুধু ওষুধ নয়—সঠিক জীবনধারার ধারাবাহিক অভ্যাস",
    },
    philosophyDescription: {
      en: "Every consultation pairs conventional medical judgment with personalized nutrition, safe movement, habit coaching, and structured follow-up.",
      bn: "প্রতিটি রোগীর শরীরের অবস্থা, খাদ্যাভ্যাস ও দৈনন্দিন রুটিন বুঝে প্রথাগত চিকিৎসার পাশাপাশি জীবনধারা পরিবর্তনের বাস্তবসম্মত পরিকল্পনা তৈরি করা হয়।",
    },
    pillars: [
      {
        icon: "shield",
        title: { en: "Preventive Healthcare", bn: "প্রতিরোধমূলক স্বাস্থ্যসেবা" },
        description: {
          en: "Early risk detection for diabetes, hypertension, obesity, and lifestyle-related NCDs before complications begin.",
          bn: "ডায়াবেটিস, উচ্চ রক্তচাপ, স্থূলতা ও জীবনধারা-সংক্রান্ত রোগ জটিল হওয়ার আগেই প্রাথমিক ঝুঁকি শনাক্তকরণ।",
        },
      },
      {
        icon: "heart",
        title: { en: "Lifestyle Medicine", bn: "লাইফস্টাইল মেডিসিন" },
        description: {
          en: "Evidence-based care combining sleep, stress management, habit building, and structured follow-up.",
          bn: "ঘুম, মানসিক চাপ নিয়ন্ত্রণ, স্বাস্থ্যকর অভ্যাস গঠন ও নিয়মিত ফলো-আপের সমন্বয়ে প্রমাণভিত্তিক চিকিৎসা।",
        },
      },
      {
        icon: "activity",
        title: { en: "Nutrition & Movement", bn: "পুষ্টি ও ব্যায়াম নির্দেশনা" },
        description: {
          en: "Practical Bangladeshi meal guidance and safe home-friendly fitness plans matched to real routines.",
          bn: "বাস্তবসম্মত দেশীয় খাদ্যতালিকা এবং নিরাপদ ও কার্যকর ব্যায়াম পরিকল্পনা।",
        },
      },
      {
        icon: "doctor",
        title: { en: "Integrated Continuous Care", bn: "সমন্বিত নিরবচ্ছিন্ন যত্ন" },
        description: {
          en: "Digital prescriptions, vitals tracking, wellness coaching, and doctor follow-ups connected in one portal.",
          bn: "ডিজিটাল প্রেসক্রিপশন, ভাইটাল ট্র্যাকিং, ওয়েলনেস কোচিং এবং ফলো-আপ—সবকিছু এক প্ল্যাটফর্মে।",
        },
      },
    ],
    showScheduleSection: true,
    scheduleTitle: {
      en: "Weekly consultation schedule",
      bn: "চেম্বার ও কনসালটেশন সময়সূচি",
    },
    scheduleSubtitle: {
      en: "Active chamber and online consultation hours",
      bn: "সরাসরি ও অনলাইন সিরিয়ালের সক্রিয় সময়",
    },
    scheduleLinkLabel: { en: "Reserve slot →", bn: "সিরিয়াল নিন →" },
    closingBadge: { en: "Continue exploring", bn: "আপনার পরবর্তী ধাপ" },
    closingTitle: {
      en: "Start a guided wellness program designed for lasting change",
      bn: "ডাক্তার-নির্দেশিত ওয়েলনেস প্রোগ্রামে যুক্ত হয়ে শুরু করুন আপনার সুস্থতার যাত্রা",
    },
    closingDescription: {
      en: "Explore structured programs for Holistic Health, Weight Management, Diabetes, Hypertension, and Fitness.",
      bn: "ওজন নিয়ন্ত্রণ, ডায়াবেটিস ও উচ্চ রক্তচাপ ব্যবস্থাপনা এবং সার্বিক ফিটনেস প্রোগ্রাম দেখুন।",
    },
    closingPrimaryLabel: { en: "Explore Programs", bn: "প্রোগ্রামসমূহ দেখুন" },
    closingPrimaryHref: "/programs",
    closingSecondaryLabel: { en: "About Holy Life", bn: "Holy Life সম্পর্কে" },
    closingSecondaryHref: "/about",
    closingTertiaryLabel: { en: "All Doctors", bn: "সব চিকিৎসক" },
    closingTertiaryHref: "/doctors",
  },
  ourServices: {
    menuLabel: { en: "Our Services", bn: "আমাদের সেবাসমূহ" },
    heroEyebrow: { en: "Our Services", bn: "আমাদের সেবাসমূহ" },
    heroTitle: {
      en: "Integrated healthcare, lifestyle medicine & wellness—built around real life.",
      bn: "বাস্তব জীবনের সাথে মানানসই সমন্বিত স্বাস্থ্যসেবা, লাইফস্টাইল মেডিসিন ও ওয়েলনেস।",
    },
    heroDescription: {
      en: "Get online appointment booking, HD telemedicine consultations, e-commerce HealthStore essentials, verified online courses, and doctor-led lifestyle wellness—all inside one unified platform.",
      bn: "অনলাইন অ্যাপয়েন্টমেন্ট বুকিং, টেলিমেডিসিন ভিডিও কনসালটেশন, ই-কমার্স হেলথস্টোর, সার্টিফিকেটসহ অনলাইন কোর্স এবং ডাক্তার-নির্দেশিত ওয়েলনেস সেবা—সবকিছু এখন এক প্ল্যাটফর্মে।",
    },
    heroImage: "/home-hero-clinic.jpg",
    heroImageAlt: {
      en: "Doctor consulting a patient at Holy Life clinic",
      bn: "হলি লাইফ ক্লিনিকে চিকিৎসক ও রোগীর পরামর্শ",
    },
    heroTrustNote: {
      en: "Online Appointment · Telemedicine · E-Commerce · Verified Courses",
      bn: "অনলাইন অ্যাপয়েন্টমেন্ট · টেলিমেডিসিন · ই-কমার্স · ভেরিফায়েড কোর্স",
    },
    primaryCtaLabel: { en: "Book a consultation", bn: "অ্যাপয়েন্টমেন্ট নিন" },
    primaryCtaHref: "/appointment",
    secondaryCtaLabel: { en: "View packages", bn: "প্যাকেজসমূহ দেখুন" },
    secondaryCtaHref: "/packages",
    stats: [
      { value: "8", label: { en: "Integrated service areas", bn: "সমন্বিত সেবার ক্ষেত্র" } },
      { value: "100%", label: { en: "Doctor-led protocols", bn: "ডাক্তার-নির্দেশিত পদ্ধতি" } },
      { value: "2 Modes", label: { en: "Online & chamber visits", bn: "অনলাইন ও চেম্বার সেবা" } },
      { value: "1 Portal", label: { en: "Rx, vitals, courses & orders", bn: "প্রেসক্রিপশন, কোর্স ও অর্ডার" } },
    ],
    servicesEyebrow: { en: "What We Offer", bn: "আমরা কী সেবা দিই" },
    servicesTitle: {
      en: "Online Appointment, Telemedicine, E-Commerce, Courses & Wellness Care",
      bn: "অনলাইন অ্যাপয়েন্টমেন্ট, টেলিমেডিসিন, ই-কমার্স, কোর্স ও সমন্বিত স্বাস্থ্যসেবা",
    },
    servicesDescription: {
      en: "Every core service is managed directly from your Holy Life account—and every card below can be edited live from the Admin Dashboard.",
      bn: "প্রতিটি মূল সেবা আপনার একটি হলি লাইফ অ্যাকাউন্ট থেকেই পরিচালনা করুন—আর নিচের প্রতিটি সেবা অ্যাডমিন ড্যাশবোর্ড থেকে সহজেই এডিট করা যাবে।",
    },
    services: [
      {
        id: "online-appointment",
        icon: "clipboard",
        category: { en: "Appointments", bn: "অ্যাপয়েন্টমেন্ট" },
        title: { en: "Online Appointment Support", bn: "অনলাইন অ্যাপয়েন্টমেন্ট সাপোর্ট" },
        description: {
          en: "Book verified specialists instantly with live schedule visibility for both online video slots and in-clinic chamber serials.",
          bn: "লাইভ সময়সূচি দেখে অনলাইন ভিডিও স্লট অথবা সরাসরি চেম্বার সিরিয়াল তাৎক্ষণিকভাবে বুক করুন।",
        },
        highlights: [
          { en: "Real-time doctor availability & slot booking", bn: "রিয়েল-টাইম ডাক্তারের সময়সূচি ও স্লট বুকিং" },
          { en: "Online & in-clinic chamber serial reservation", bn: "অনলাইন ও চেম্বার সিরিয়াল সংরক্ষণ" },
          { en: "SMS, email & WhatsApp booking confirmations", bn: "SMS, ইমেইল ও WhatsApp কনফার্মেশন ও রিমাইন্ডার" },
          { en: "Manage & track visits in Member Dashboard", bn: "মেম্বার ড্যাশবোর্ড থেকে সহজেই ভিজিট ট্র্যাকিং" },
        ],
        ctaLabel: { en: "Book appointment", bn: "অ্যাপয়েন্টমেন্ট নিন" },
        ctaHref: "/appointment",
      },
      {
        id: "telemedicine-support",
        icon: "stethoscope",
        category: { en: "Telemedicine", bn: "টেলিমেডিসিন" },
        title: { en: "Telemedicine & Video Consultation Support", bn: "টেলিমেডিসিন ও ভিডিও কনসালটেশন সাপোর্ট" },
        description: {
          en: "Consult experienced doctors from anywhere in Bangladesh through secure video rooms with instant signed digital prescriptions.",
          bn: "নিরাপদ ভিডিও কলের মাধ্যমে বাংলাদেশের যেকোনো প্রান্ত থেকে অভিজ্ঞ চিকিৎসকের পরামর্শ এবং তাৎক্ষণিক ডিজিটাল প্রেসক্রিপশন পান।",
        },
        highlights: [
          { en: "HD online video consultations nationwide", bn: "সারাদেশে HD অনলাইন ভিডিও কনসালটেশন" },
          { en: "Secure consultation rooms & doctor chat", bn: "নিরাপদ কনসালটেশন রুম ও সরাসরি চ্যাট" },
          { en: "Signed 2-column A4 digital Rx (PDF & print)", bn: "সাইন করা A4 ডিজিটাল প্রেসক্রিপশন (PDF ও প্রিন্ট)" },
          { en: "Longitudinal vitals & follow-up care", bn: "ভাইটালস রেকর্ড ও নিয়মিত ফলো-আপ সেবা" },
        ],
        ctaLabel: { en: "Start telemedicine", bn: "ভিডিও পরামর্শ নিন" },
        ctaHref: "/appointment",
      },
      {
        id: "ecommerce-support",
        icon: "globe",
        category: { en: "E-Commerce", bn: "ই-কমার্স ও শপ" },
        title: { en: "E-Commerce & HealthStore Support", bn: "ই-কমার্স ও হেলথস্টোর সাপোর্ট" },
        description: {
          en: "Shop stock-verified supplements and everyday wellness essentials with fast online checkout, order tracking, and official invoices.",
          bn: "নিরাপদ অনলাইন চেকআউট, লাইভ অর্ডার ট্র্যাকিং ও অফিসিয়াল ইনভয়েসসহ স্টক-ভেরিফায়েড সাপ্লিমেন্ট ও স্বাস্থ্যপণ্য কিনুন।",
        },
        highlights: [
          { en: "Stock-verified supplements & wellness items", bn: "স্টক-ভেরিফায়েড সাপ্লিমেন্ট ও হেলদি পণ্য" },
          { en: "bKash, SSLCommerz cards & Cash on Delivery", bn: "বিকাশ, SSLCommerz কার্ড ও ক্যাশ অন ডেলিভারি" },
          { en: "Public order tracking & photo-backed history", bn: "পাবলিক অর্ডার ট্র্যাকিং ও ছবিসহ ইতিহাস" },
          { en: "1-page A4 invoices plus return & refund care", bn: "১-পৃষ্ঠার A4 ইনভয়েস ও রিটার্ন/রিফান্ড সহায়তা" },
        ],
        ctaLabel: { en: "Visit HealthStore", bn: "হেলথস্টোর দেখুন" },
        ctaHref: "/shop",
      },
      {
        id: "course-support",
        icon: "award",
        category: { en: "Courses & LMS", bn: "কোর্স ও একাডেমি" },
        title: { en: "Course & Learning Academy Support", bn: "কোর্স ও লার্নিং একাডেমি সাপোর্ট" },
        description: {
          en: "Learn practical health, nutrition, and fitness skills with doctor-designed video courses, quizzes, assignments, and verified certificates.",
          bn: "ডাক্তারদের তৈরি ভিডিও কোর্স, ফ্রি প্রিভিউ, কুইজ, অ্যাসাইনমেন্ট এবং যাচাইযোগ্য সার্টিফিকেটসহ স্বাস্থ্য ও ফিটনেস শিখুন।",
        },
        highlights: [
          { en: "Doctor-led health, nutrition & fitness courses", bn: "ডাক্তার-নির্দেশিত স্বাস্থ্য, পুষ্টি ও ফিটনেস কোর্স" },
          { en: "Free preview lessons before enrolling", bn: "ভর্তির আগেই ফ্রি প্রিভিউ লেসন দেখার সুযোগ" },
          { en: "Module-end MCQ quizzes & assignments", bn: "মডিউলভিত্তিক MCQ কুইজ ও অ্যাসাইনমেন্ট" },
          { en: "Publicly verifiable A4 HLC certificates", bn: "অনলাইনে যাচাইযোগ্য A4 HLC সার্টিফিকেট" },
        ],
        ctaLabel: { en: "Browse courses", bn: "কোর্সসমূহ দেখুন" },
        ctaHref: "/courses",
      },
      {
        id: "holistic-assessment",
        icon: "activity",
        category: { en: "Prevention", bn: "প্রতিরোধমূলক" },
        title: { en: "Holistic Health Assessment", bn: "সার্বিক স্বাস্থ্য মূল্যায়ন" },
        description: {
          en: "Comprehensive baseline screening to catch metabolic and lifestyle risks early before chronic illness develops.",
          bn: "দীর্ঘমেয়াদী রোগ জটিল হওয়ার আগেই মেটাবলিক ও জীবনধারা-সংক্রান্ত ঝুঁকি শনাক্ত করতে পূর্ণাঙ্গ প্রাথমিক মূল্যায়ন।",
        },
        highlights: [
          { en: "Blood pressure & blood glucose review", bn: "রক্তচাপ ও ব্লাড গ্লুকোজ পর্যালোচনা" },
          { en: "BMI, body composition & waist ratio", bn: "বিএমআই, বডি কম্পোজিশন ও কোমরের মাপ" },
          { en: "Sleep quality & stress risk assessment", bn: "ঘুমের মান ও মানসিক চাপের ঝুঁকি নির্ণয়" },
          { en: "Personalized lifestyle risk report", bn: "ব্যক্তিগত জীবনধারা ঝুঁকি প্রতিবেদন" },
        ],
        ctaLabel: { en: "Book assessment", bn: "মূল্যায়ন বুক করুন" },
        ctaHref: "/appointment",
      },
      {
        id: "nutrition-weight",
        icon: "heart",
        category: { en: "Nutrition", bn: "পুষ্টি ও ওজন" },
        title: { en: "Nutrition & Weight Management", bn: "পুষ্টি ও ওজন ব্যবস্থাপনা" },
        description: {
          en: "Practical, sustainable meal planning built around everyday Bangladeshi foods—never crash diets.",
          bn: "সহজলভ্য দেশীয় খাবারের মাধ্যমে বাস্তবসম্মত ও দীর্ঘমেয়াদী ওজন নিয়ন্ত্রণ ও পুষ্টি পরিকল্পনা।",
        },
        highlights: [
          { en: "Personalized Bangladeshi meal plans", bn: "ব্যক্তিগত দেশীয় খাদ্যতালিকা" },
          { en: "Safe weight reduction & maintenance", bn: "নিরাপদ ওজন কমানো ও ধরে রাখা" },
          { en: "Metabolic, lipid & sugar-friendly diet", bn: "সুগার ও কোলেস্টেরল-বান্ধব ডায়েট" },
          { en: "Weekly progress & check-in tracking", bn: "সাপ্তাহিক অগ্রগতি ও চেক-ইন" },
        ],
        ctaLabel: { en: "Explore programs", bn: "প্রোগ্রাম দেখুন" },
        ctaHref: "/programs",
      },
      {
        id: "fitness-mental-wellbeing",
        icon: "sparkles",
        category: { en: "Lifestyle Care", bn: "ফিটনেস ও মানসিক যত্ন" },
        title: { en: "Physical Fitness, Sleep & Mental Well-being", bn: "ফিটনেস, ঘুম ও মানসিক সুস্থতা" },
        description: {
          en: "Safe movement coaching paired with calm sleep hygiene, stress management, and habit-building support.",
          bn: "নিরাপদ ব্যায়াম নির্দেশনার পাশাপাশি ভালো ঘুম, মানসিক চাপ নিয়ন্ত্রণ ও স্বাস্থ্যকর অভ্যাস গঠনের সমন্বিত যত্ন।",
        },
        highlights: [
          { en: "Joint-friendly home workout plans", bn: "ঘরে বসে করার মতো নিরাপদ ব্যায়াম" },
          { en: "Functional mobility & posture support", bn: "মবিলিটি ও শরীরের ভঙ্গি উন্নয়ন" },
          { en: "Sleep hygiene & stress relief guidance", bn: "ভালো ঘুম ও মানসিক চাপ কমানোর নির্দেশনা" },
          { en: "Guided transformation milestones", bn: "লক্ষ্যভিত্তিক মাইলফলক ট্র্যাকিং" },
        ],
        ctaLabel: { en: "Start lifestyle plan", bn: "প্রোগ্রাম দেখুন" },
        ctaHref: "/programs",
      },
      {
        id: "corporate-packages",
        icon: "users",
        category: { en: "Packages", bn: "প্যাকেজ ও কর্পোরেট" },
        title: { en: "Wellness & Corporate Packages", bn: "ওয়েলনেস ও কর্পোরেট প্যাকেজ" },
        description: {
          en: "Flexible monthly, yearly, and workplace wellness plans built for individuals, families, and teams.",
          bn: "ব্যক্তি, পরিবার ও প্রতিষ্ঠানের জন্য সাশ্রয়ী মাসিক, বাৎসরিক এবং কর্পোরেট ওয়েলনেস প্ল্যান।",
        },
        highlights: [
          { en: "Basic, Standard & Premium member tiers", bn: "বেসিক, স্ট্যান্ডার্ড ও প্রিমিয়াম প্ল্যান" },
          { en: "Employee health screenings & seminars", bn: "কর্মীদের স্বাস্থ্য পরীক্ষা ও সেমিনার" },
          { en: "Dedicated WhatsApp & follow-up care", bn: "WhatsApp সহায়তা ও নিয়মিত ফলো-আপ" },
          { en: "Custom workplace fitness sessions", bn: "কাস্টম ওয়ার্কপ্লেস ফিটনেস সেশন" },
        ],
        ctaLabel: { en: "Compare packages", bn: "প্যাকেজ তুলনা করুন" },
        ctaHref: "/packages",
      },
    ],
    careJourneyEyebrow: { en: "How Care Works", bn: "সেবা যেভাবে পাবেন" },
    careJourneyTitle: {
      en: "A calm four-step path to lasting health",
      bn: "দীর্ঘমেয়াদী সুস্থতার সহজ ৪টি ধাপ",
    },
    careJourneyDescription: {
      en: "Every service works together so you never have to piece together advice from disconnected places.",
      bn: "প্রতিটি সেবা একে অপরের সাথে যুক্ত, যেন আপনার স্বাস্থ্যযাত্রা হয় সহজ ও গোছানো।",
    },
    careJourneySteps: [
      {
        title: { en: "Assess Your Baseline", bn: "প্রাথমিক স্বাস্থ্য মূল্যায়ন" },
        description: {
          en: "Review key vitals, lifestyle habits, sleep, and risk factors clearly.",
          bn: "ভাইটালস, খাদ্যাভ্যাস, ঘুম ও স্বাস্থ্যঝুঁকি পরিষ্কারভাবে পর্যালোচনা করুন।",
        },
      },
      {
        title: { en: "Consult a Specialist", bn: "বিশেষজ্ঞের পরামর্শ নিন" },
        description: {
          en: "Meet online or in-clinic and receive a signed digital A4 prescription.",
          bn: "অনলাইন বা চেম্বারে পরামর্শ নিয়ে পান সাইন করা ডিজিটাল A4 প্রেসক্রিপশন।",
        },
      },
      {
        title: { en: "Follow Your Plan", bn: "ব্যক্তিগত পরিকল্পনা অনুসরণ" },
        description: {
          en: "Adopt realistic nutrition, movement, course lessons, and daily essentials.",
          bn: "বাস্তবসম্মত ডায়েট, ব্যায়াম, কোর্স ও প্রয়োজনীয় পণ্য নিয়ে এগিয়ে যান।",
        },
      },
      {
        title: { en: "Track & Stay Supported", bn: "নিয়মিত ট্র্যাকিং ও ফলো-আপ" },
        description: {
          en: "Monitor vitals, progress milestones, and follow-ups from one portal.",
          bn: "এক পোর্টাল থেকেই অগ্রগতি, ভাইটালস ও পরবর্তী ফলো-আপ পরিচালনা করুন।",
        },
      },
    ],
    whoWeServeEyebrow: { en: "Who Can Join", bn: "যাদের জন্য আমাদের সেবা" },
    whoWeServeTitle: {
      en: "Designed for adults, families & organizations at every stage",
      bn: "প্রতিটি বয়স ও প্রয়োজনের জন্য সাজানো স্বাস্থ্যসেবা",
    },
    whoWeServeItems: [
      {
        title: { en: "Adults Seeking Prevention", bn: "প্রতিরোধমূলক যত্নে আগ্রহী" },
        description: {
          en: "Build proactive habits for energy, immunity, and long-term wellness.",
          bn: "দীর্ঘমেয়াদী সুস্থতা, এনার্জি ও রোগ প্রতিরোধের অভ্যাস গড়ে তুলুন।",
        },
      },
      {
        title: { en: "Diabetes & Blood Pressure", bn: "ডায়াবেটিস ও রক্তচাপ" },
        description: {
          en: "Structured lifestyle care alongside evidence-based medical treatment.",
          bn: "প্রথাগত চিকিৎসার পাশাপাশি জীবনধারা পরিবর্তনের সমন্বিত সহায়তা।",
        },
      },
      {
        title: { en: "Weight & Metabolic Goals", bn: "ওজন ও মেটাবলিক লক্ষ্য" },
        description: {
          en: "Doctor-guided Bangladeshi diet plans and steady progress tracking.",
          bn: "ডাক্তার-নির্দেশিত দেশীয় ডায়েট ও নিয়মিত অগ্রগতি পর্যবেক্ষণ।",
        },
      },
      {
        title: { en: "Corporate Teams", bn: "কর্পোরেট ও কর্মজীবী" },
        description: {
          en: "Workplace screenings, stress workshops, and group wellness sessions.",
          bn: "কর্মক্ষেত্রে স্বাস্থ্য পরীক্ষা, স্ট্রেস কর্মশালা ও ফিটনেস সেশন।",
        },
      },
      {
        title: { en: "Students, Youth & Families", bn: "শিক্ষার্থী, তরুণ ও পরিবার" },
        description: {
          en: "Practical routines for balanced meals, sleep, and safe daily movement.",
          bn: "সুষম খাবার, ঘুম ও নিরাপদ ব্যায়ামের বাস্তবসম্মত রুটিন।",
        },
      },
      {
        title: { en: "Senior Citizens", bn: "প্রবীণ নাগরিক" },
        description: {
          en: "Gentle, continuous monitoring and coordinated care for co-morbidities.",
          bn: "একাধিক স্বাস্থ্যসমস্যায় যত্নশীল ও ধারাবাহিক পর্যবেক্ষণ।",
        },
      },
    ],
    ctaEyebrow: { en: "Ready to Begin?", bn: "শুরু করতে প্রস্তুত?" },
    ctaTitle: {
      en: "Take your first step toward sustainable, doctor-led wellness.",
      bn: "ডাক্তার-নেতৃত্বাধীন টেকসই সুস্থতার পথে আপনার প্রথম পদক্ষেপ নিন।",
    },
    ctaDescription: {
      en: "Book a consultation today or compare our monthly, yearly, and corporate wellness packages.",
      bn: "আজই একজন বিশেষজ্ঞের সাথে পরামর্শ বুক করুন অথবা আমাদের প্যাকেজগুলো দেখুন।",
    },
    ctaPrimaryLabel: { en: "Book a consultation", bn: "অ্যাপয়েন্টমেন্ট নিন" },
    ctaPrimaryHref: "/appointment",
    ctaSecondaryLabel: { en: "Compare packages", bn: "প্যাকেজ দেখুন" },
    ctaSecondaryHref: "/packages",
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value: unknown, fallback: string, maxLen = 1200): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

function cleanTextAllowEmpty(value: unknown, fallback: string, maxLen = 1200): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

export function sanitizeSiteHref(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("#")) return trimmed;
  if (/^(https:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return fallback;
}

export function sanitizeSiteImageUrl(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().slice(0, 600);
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

export function pickLocalized(locale: Locale, copy: LocalizedCopy, fallback = ""): string {
  const preferred = locale === "bn" ? copy.bn : copy.en;
  const other = locale === "bn" ? copy.en : copy.bn;
  return preferred.trim() || other.trim() || fallback;
}

function mergeLocalized(raw: unknown, fallback: LocalizedCopy, maxLen = 600, allowEmpty = false): LocalizedCopy {
  if (!isRecord(raw)) return { ...fallback };
  if (allowEmpty) {
    return {
      en: cleanTextAllowEmpty(raw.en, fallback.en, maxLen),
      bn: cleanTextAllowEmpty(raw.bn, fallback.bn, maxLen),
    };
  }
  return {
    en: cleanText(raw.en, fallback.en, maxLen) || fallback.en,
    bn: cleanText(raw.bn, fallback.bn, maxLen) || fallback.bn,
  };
}

function mergeHeading(raw: unknown, fallback: SectionHeadingCopy): SectionHeadingCopy {
  if (!isRecord(raw)) return { ...fallback };
  return {
    kicker: mergeLocalized(raw.kicker, fallback.kicker, 120),
    title: mergeLocalized(raw.title, fallback.title, 200),
    subtitle: mergeLocalized(raw.subtitle, fallback.subtitle, 400),
    ctaLabel: mergeLocalized(raw.ctaLabel, fallback.ctaLabel, 80),
  };
}

export function mergeSiteContent(raw: unknown): SiteContentConfig {
  const src = isRecord(raw) ? raw : {};

  // heroSlides
  const heroSlides = Array.isArray(src.heroSlides) && src.heroSlides.length > 0
    ? src.heroSlides.slice(0, 6).map((item, idx) => {
        const fb = DEFAULT_SITE_CONTENT.heroSlides[idx] ?? DEFAULT_SITE_CONTENT.heroSlides[0]!;
        const r = isRecord(item) ? item : {};
        const facts = Array.isArray(r.facts) && r.facts.length > 0
          ? r.facts.slice(0, 4).map((f, fIdx) => {
              const fbFact = fb.facts[fIdx] ?? fb.facts[0]!;
              const rf = isRecord(f) ? f : {};
              return {
                title: mergeLocalized(rf.title, fbFact.title, 80),
                desc: mergeLocalized(rf.desc, fbFact.desc, 120),
              };
            })
          : fb.facts.map((f) => ({ title: { ...f.title }, desc: { ...f.desc } }));

        return {
          num: String(idx + 1).padStart(2, "0"),
          tabLabel: mergeLocalized(r.tabLabel, fb.tabLabel, 60),
          kicker: mergeLocalized(r.kicker, fb.kicker, 160),
          badgeText: mergeLocalized(r.badgeText, fb.badgeText, 80),
          heading: mergeLocalized(r.heading, fb.heading, 240),
          lead: mergeLocalized(r.lead, fb.lead, 500),
          primaryText: mergeLocalized(r.primaryText, fb.primaryText, 80),
          primaryLink: sanitizeSiteHref(r.primaryLink, fb.primaryLink),
          secondaryText: mergeLocalized(r.secondaryText, fb.secondaryText, 80, true),
          secondaryLink: sanitizeSiteHref(r.secondaryLink, fb.secondaryLink),
          image: sanitizeSiteImageUrl(r.image, fb.image),
          imageAlt: mergeLocalized(r.imageAlt, fb.imageAlt, 200),
          imagePosition: cleanText(r.imagePosition, fb.imagePosition, 40) || "center center",
          caption: mergeLocalized(r.caption, fb.caption, 240),
          facts,
        };
      })
    : DEFAULT_SITE_CONTENT.heroSlides;

  // quickSection
  const qSrc = isRecord(src.quickSection) ? src.quickSection : {};
  const qFb = DEFAULT_SITE_CONTENT.quickSection;
  const quickTiles = Array.isArray(qSrc.tiles) && qSrc.tiles.length > 0
    ? qSrc.tiles.slice(0, 8).map((item, idx) => {
        const fb = qFb.tiles[idx] ?? qFb.tiles[0]!;
        const r = isRecord(item) ? item : {};
        return {
          num: String(idx + 1).padStart(2, "0"),
          href: sanitizeSiteHref(r.href, fb.href),
          title: mergeLocalized(r.title, fb.title, 100),
          image: sanitizeSiteImageUrl(r.image, fb.image),
          imageAlt: mergeLocalized(r.imageAlt, fb.imageAlt, 180),
          meta: mergeLocalized(r.meta, fb.meta, 160),
          cta: mergeLocalized(r.cta, fb.cta, 60),
          objectPosition: cleanText(r.objectPosition, fb.objectPosition, 40) || "center center",
        };
      })
    : qFb.tiles;

  // concernsSection
  const cSrc = isRecord(src.concernsSection) ? src.concernsSection : {};
  const cFb = DEFAULT_SITE_CONTENT.concernsSection;
  const concernItems = Array.isArray(cSrc.items) && cSrc.items.length > 0
    ? cSrc.items.slice(0, 12).map((item, idx) => {
        const fb = cFb.items[idx] ?? cFb.items[0]!;
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as ConcernIconKey) : fb.icon;
        return {
          num: String(idx + 1).padStart(2, "0"),
          key: cleanText(r.key, `${fb.key}-${idx + 1}`, 40) || `focus-${idx + 1}`,
          icon: CONCERN_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          title: mergeLocalized(r.title, fb.title, 120),
          hint: mergeLocalized(r.hint, fb.hint, 200),
          href: sanitizeSiteHref(r.href, fb.href),
        };
      })
    : cFb.items;

  // trustSection
  const tSrc = isRecord(src.trustSection) ? src.trustSection : {};
  const tFb = DEFAULT_SITE_CONTENT.trustSection;
  const trustStats = Array.isArray(tSrc.stats) && tSrc.stats.length > 0
    ? tSrc.stats.slice(0, 4).map((item, idx) => {
        const fb = tFb.stats[idx] ?? tFb.stats[0]!;
        const r = isRecord(item) ? item : {};
        return {
          valueOverride: cleanTextAllowEmpty(r.valueOverride, fb.valueOverride, 30),
          label: mergeLocalized(r.label, fb.label, 80),
        };
      })
    : tFb.stats;

  // howItWorksSection
  const hSrc = isRecord(src.howItWorksSection) ? src.howItWorksSection : {};
  const hFb = DEFAULT_SITE_CONTENT.howItWorksSection;
  const steps = Array.isArray(hSrc.steps) && hSrc.steps.length > 0
    ? hSrc.steps.slice(0, 8).map((item, idx) => {
        const fb = hFb.steps[idx] ?? hFb.steps[0]!;
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as HowItWorksIconKey) : fb.icon;
        const stepItems = Array.isArray(r.items) && r.items.length > 0
          ? r.items.slice(0, 6).map((bullet, bIdx) =>
              mergeLocalized(bullet, fb.items[bIdx] ?? { en: "", bn: "" }, 160),
            )
          : fb.items.map((b) => ({ ...b }));
        return {
          num: String(idx + 1).padStart(2, "0"),
          icon: HOW_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          title: mergeLocalized(r.title, fb.title, 120),
          body: mergeLocalized(r.body, fb.body, 320),
          previewTitle: mergeLocalized(r.previewTitle, fb.previewTitle, 120),
          previewHref: sanitizeSiteHref(r.previewHref, fb.previewHref),
          previewCta: mergeLocalized(r.previewCta, fb.previewCta, 80),
          items: stepItems,
        };
      })
    : hFb.steps;

  // faqSection
  const fSrc = isRecord(src.faqSection) ? src.faqSection : {};
  const fFb = DEFAULT_SITE_CONTENT.faqSection;
  const faqItems = Array.isArray(fSrc.items) && fSrc.items.length > 0
    ? fSrc.items.slice(0, 20).map((item, idx) => {
        const fb = fFb.items[idx] ?? { question: { en: "Question", bn: "প্রশ্ন" }, answer: { en: "Answer", bn: "উত্তর" } };
        const r = isRecord(item) ? item : {};
        return {
          question: mergeLocalized(r.question, fb.question, 300),
          answer: mergeLocalized(r.answer, fb.answer, 1200),
        };
      })
    : fFb.items;

  // closingCta
  const clSrc = isRecord(src.closingCta) ? src.closingCta : {};
  const clFb = DEFAULT_SITE_CONTENT.closingCta;

  // floatingConsult
  const flSrc = isRecord(src.floatingConsult) ? src.floatingConsult : {};
  const flFb = DEFAULT_SITE_CONTENT.floatingConsult;

  // footer
  const ftSrc = isRecord(src.footer) ? src.footer : {};
  const ftFb = DEFAULT_SITE_CONTENT.footer;

  // authShell
  const aSrc = isRecord(src.authShell) ? src.authShell : {};
  const aFb = DEFAULT_SITE_CONTENT.authShell;
  const authHighlights = Array.isArray(aSrc.highlights) && aSrc.highlights.length > 0
    ? aSrc.highlights.slice(0, 4).map((item, idx) => {
        const fb = aFb.highlights[idx] ?? aFb.highlights[0]!;
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as AuthHighlightItem["icon"]) : fb.icon;
        return {
          icon: AUTH_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          title: mergeLocalized(r.title, fb.title, 80),
          subtitle: mergeLocalized(r.subtitle, fb.subtitle, 160),
        };
      })
    : aFb.highlights;

  // pageHeaders
  const pSrc = isRecord(src.pageHeaders) ? src.pageHeaders : {};
  const pFb = DEFAULT_SITE_CONTENT.pageHeaders;

  // aboutHolyLife
  const ahSrc = isRecord(src.aboutHolyLife) ? src.aboutHolyLife : {};
  const ahFb = DEFAULT_SITE_CONTENT.aboutHolyLife;
  const ahHighlights = Array.isArray(ahSrc.highlights)
    ? ahSrc.highlights.slice(0, 6).map((item, idx) => {
        const fb = ahFb.highlights[idx] ?? { value: "", label: { en: "Highlight", bn: "বৈশিষ্ট্য" } };
        const r = isRecord(item) ? item : {};
        return {
          value: cleanTextAllowEmpty(r.value, fb.value, 32),
          label: mergeLocalized(r.label, fb.label, 100),
        };
      })
    : ahFb.highlights.map((item) => ({ value: item.value, label: { ...item.label } }));

  const ahStoryBlocks = Array.isArray(ahSrc.storyBlocks) && ahSrc.storyBlocks.length > 0
    ? ahSrc.storyBlocks.slice(0, 8).map((item, idx) => {
        const fb = ahFb.storyBlocks[idx] ?? {
          id: `story-${idx + 1}`,
          eyebrow: { en: "Section", bn: "অংশ" },
          title: { en: "Title", bn: "শিরোনাম" },
          body: { en: "", bn: "" },
        };
        const r = isRecord(item) ? item : {};
        return {
          id: cleanText(r.id, fb.id || `story-${idx + 1}`, 48) || `story-${idx + 1}`,
          eyebrow: mergeLocalized(r.eyebrow, fb.eyebrow, 100, true),
          title: mergeLocalized(r.title, fb.title, 240),
          body: mergeLocalized(r.body, fb.body, 3000, true),
        };
      })
    : ahFb.storyBlocks.map((item) => ({
        id: item.id,
        eyebrow: { ...item.eyebrow },
        title: { ...item.title },
        body: { ...item.body },
      }));

  const ahValues = Array.isArray(ahSrc.values)
    ? ahSrc.values.slice(0, 8).map((item, idx) => {
        const fb = ahFb.values[idx] ?? {
          icon: "shield" as AboutIconKey,
          title: { en: "Core Value", bn: "মূল্যবোধ" },
          description: { en: "", bn: "" },
        };
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as AboutIconKey) : fb.icon;
        return {
          icon: ABOUT_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          title: mergeLocalized(r.title, fb.title, 120),
          description: mergeLocalized(r.description, fb.description, 400, true),
        };
      })
    : ahFb.values.map((item) => ({
        icon: item.icon,
        title: { ...item.title },
        description: { ...item.description },
      }));

  // meetOurFounder
  const mfSrc = isRecord(src.meetOurFounder) ? src.meetOurFounder : {};
  const mfFb = DEFAULT_SITE_CONTENT.meetOurFounder;
  const mfPillars = Array.isArray(mfSrc.pillars)
    ? mfSrc.pillars.slice(0, 8).map((item, idx) => {
        const fb = mfFb.pillars[idx] ?? {
          icon: "shield" as AboutIconKey,
          title: { en: "Care Pillar", bn: "সেবার স্তম্ভ" },
          description: { en: "", bn: "" },
        };
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as AboutIconKey) : fb.icon;
        return {
          icon: ABOUT_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          title: mergeLocalized(r.title, fb.title, 120),
          description: mergeLocalized(r.description, fb.description, 400, true),
        };
      })
    : mfFb.pillars.map((item) => ({
        icon: item.icon,
        title: { ...item.title },
        description: { ...item.description },
      }));

  // ourServices
  const osSrc = isRecord(src.ourServices) ? src.ourServices : {};
  const osFb = DEFAULT_SITE_CONTENT.ourServices;
  const osStats = Array.isArray(osSrc.stats)
    ? osSrc.stats.slice(0, 6).map((item, idx) => {
        const fb = osFb.stats[idx] ?? { value: "", label: { en: "Metric", bn: "তথ্য" } };
        const r = isRecord(item) ? item : {};
        return {
          value: cleanTextAllowEmpty(r.value, fb.value, 32),
          label: mergeLocalized(r.label, fb.label, 100),
        };
      })
    : osFb.stats.map((item) => ({ value: item.value, label: { ...item.label } }));

  const osServices = Array.isArray(osSrc.services) && osSrc.services.length > 0
    ? osSrc.services.slice(0, 12).map((item, idx) => {
        const fb = osFb.services[idx] ?? {
          id: `service-${idx + 1}`,
          icon: "stethoscope" as AboutIconKey,
          category: { en: "Service", bn: "সেবা" },
          title: { en: "New Service", bn: "নতুন সেবা" },
          description: { en: "", bn: "" },
          highlights: [],
          ctaLabel: { en: "Learn more", bn: "বিস্তারিত" },
          ctaHref: "/appointment",
        };
        const r = isRecord(item) ? item : {};
        const iconRaw = typeof r.icon === "string" ? (r.icon as AboutIconKey) : fb.icon;
        const highlights = Array.isArray(r.highlights)
          ? r.highlights.slice(0, 8).map((h, hIdx) =>
              mergeLocalized(h, fb.highlights[hIdx] ?? { en: "", bn: "" }, 180, true),
            )
          : fb.highlights.map((h) => ({ ...h }));
        return {
          id: cleanText(r.id, fb.id || `service-${idx + 1}`, 48) || `service-${idx + 1}`,
          icon: ABOUT_ICONS.has(iconRaw) ? iconRaw : fb.icon,
          category: mergeLocalized(r.category, fb.category, 60, true),
          title: mergeLocalized(r.title, fb.title, 140),
          description: mergeLocalized(r.description, fb.description, 500, true),
          highlights: highlights.filter((h) => h.en.trim() || h.bn.trim()),
          ctaLabel: mergeLocalized(r.ctaLabel, fb.ctaLabel, 60, true),
          ctaHref: sanitizeSiteHref(r.ctaHref, fb.ctaHref),
        };
      })
    : osFb.services.map((item) => ({
        ...item,
        category: { ...item.category },
        title: { ...item.title },
        description: { ...item.description },
        highlights: item.highlights.map((h) => ({ ...h })),
        ctaLabel: { ...item.ctaLabel },
      }));

  const osCareSteps = Array.isArray(osSrc.careJourneySteps)
    ? osSrc.careJourneySteps.slice(0, 6).map((item, idx) => {
        const fb = osFb.careJourneySteps[idx] ?? {
          title: { en: "Step", bn: "ধাপ" },
          description: { en: "", bn: "" },
        };
        const r = isRecord(item) ? item : {};
        return {
          title: mergeLocalized(r.title, fb.title, 100),
          description: mergeLocalized(r.description, fb.description, 260, true),
        };
      })
    : osFb.careJourneySteps.map((item) => ({
        title: { ...item.title },
        description: { ...item.description },
      }));

  const osWhoItems = Array.isArray(osSrc.whoWeServeItems)
    ? osSrc.whoWeServeItems.slice(0, 9).map((item, idx) => {
        const fb = osFb.whoWeServeItems[idx] ?? {
          title: { en: "Group", bn: "দল" },
          description: { en: "", bn: "" },
        };
        const r = isRecord(item) ? item : {};
        return {
          title: mergeLocalized(r.title, fb.title, 100),
          description: mergeLocalized(r.description, fb.description, 260, true),
        };
      })
    : osFb.whoWeServeItems.map((item) => ({
        title: { ...item.title },
        description: { ...item.description },
      }));

  return {
    heroSlides,
    quickSection: {
      kicker: mergeLocalized(qSrc.kicker, qFb.kicker, 120),
      title: mergeLocalized(qSrc.title, qFb.title, 180),
      certificateLinkLabel: mergeLocalized(qSrc.certificateLinkLabel, qFb.certificateLinkLabel, 80),
      tiles: quickTiles,
      finderSpecialistLabel: mergeLocalized(qSrc.finderSpecialistLabel, qFb.finderSpecialistLabel, 60),
      finderModeLabel: mergeLocalized(qSrc.finderModeLabel, qFb.finderModeLabel, 60),
      finderDateLabel: mergeLocalized(qSrc.finderDateLabel, qFb.finderDateLabel, 60),
      finderButtonLabel: mergeLocalized(qSrc.finderButtonLabel, qFb.finderButtonLabel, 60),
    },
    concernsSection: {
      kicker: mergeLocalized(cSrc.kicker, cFb.kicker, 120),
      title: mergeLocalized(cSrc.title, cFb.title, 200),
      description: mergeLocalized(cSrc.description, cFb.description, 400),
      ctaLabel: mergeLocalized(cSrc.ctaLabel, cFb.ctaLabel, 100),
      ctaHref: sanitizeSiteHref(cSrc.ctaHref, cFb.ctaHref),
      items: concernItems,
    },
    specialtiesSection: mergeHeading(src.specialtiesSection, DEFAULT_SITE_CONTENT.specialtiesSection),
    productsSection: mergeHeading(src.productsSection, DEFAULT_SITE_CONTENT.productsSection),
    doctorsSection: mergeHeading(src.doctorsSection, DEFAULT_SITE_CONTENT.doctorsSection),
    coursesSection: mergeHeading(src.coursesSection, DEFAULT_SITE_CONTENT.coursesSection),
    trustSection: {
      kicker: mergeLocalized(tSrc.kicker, tFb.kicker, 120),
      title: mergeLocalized(tSrc.title, tFb.title, 200),
      description: mergeLocalized(tSrc.description, tFb.description, 500),
      image: sanitizeSiteImageUrl(tSrc.image, tFb.image),
      imageAlt: mergeLocalized(tSrc.imageAlt, tFb.imageAlt, 200),
      imageCaption: mergeLocalized(tSrc.imageCaption, tFb.imageCaption, 220),
      stats: trustStats,
    },
    howItWorksSection: {
      kicker: mergeLocalized(hSrc.kicker, hFb.kicker, 120),
      title: mergeLocalized(hSrc.title, hFb.title, 180),
      description: mergeLocalized(hSrc.description, hFb.description, 400),
      portalBadgeLabel: mergeLocalized(hSrc.portalBadgeLabel, hFb.portalBadgeLabel, 80),
      securityNote: mergeLocalized(hSrc.securityNote, hFb.securityNote, 160),
      steps,
    },
    faqSection: {
      kicker: mergeLocalized(fSrc.kicker, fFb.kicker, 120),
      title: mergeLocalized(fSrc.title, fFb.title, 180),
      description: mergeLocalized(fSrc.description, fFb.description, 400),
      items: faqItems,
    },
    closingCta: {
      kicker: mergeLocalized(clSrc.kicker, clFb.kicker, 120),
      title: mergeLocalized(clSrc.title, clFb.title, 200),
      description: mergeLocalized(clSrc.description, clFb.description, 400),
      primaryLabel: mergeLocalized(clSrc.primaryLabel, clFb.primaryLabel, 80),
      primaryHref: sanitizeSiteHref(clSrc.primaryHref, clFb.primaryHref),
      secondaryGuestLabel: mergeLocalized(clSrc.secondaryGuestLabel, clFb.secondaryGuestLabel, 80),
      secondaryMemberLabel: mergeLocalized(clSrc.secondaryMemberLabel, clFb.secondaryMemberLabel, 80),
    },
    floatingConsult: {
      enabled: typeof flSrc.enabled === "boolean" ? flSrc.enabled : flFb.enabled,
      pillLabel: mergeLocalized(flSrc.pillLabel, flFb.pillLabel, 60),
      headerLabel: mergeLocalized(flSrc.headerLabel, flFb.headerLabel, 60),
      title: mergeLocalized(flSrc.title, flFb.title, 80),
      subtitle: mergeLocalized(flSrc.subtitle, flFb.subtitle, 100),
      ctaLabel: mergeLocalized(flSrc.ctaLabel, flFb.ctaLabel, 60),
      ctaHref: sanitizeSiteHref(flSrc.ctaHref, flFb.ctaHref),
      image: sanitizeSiteImageUrl(flSrc.image, flFb.image),
    },
    footer: {
      brandDescription: mergeLocalized(ftSrc.brandDescription, ftFb.brandDescription, 300),
      copyrightOverride: cleanTextAllowEmpty(ftSrc.copyrightOverride, ftFb.copyrightOverride, 200),
      facebookUrl: ftSrc.facebookUrl === "" ? "" : sanitizeSiteHref(ftSrc.facebookUrl, ftFb.facebookUrl),
      youtubeUrl: ftSrc.youtubeUrl === "" ? "" : sanitizeSiteHref(ftSrc.youtubeUrl, ftFb.youtubeUrl),
      instagramUrl: ftSrc.instagramUrl === "" ? "" : sanitizeSiteHref(ftSrc.instagramUrl, ftFb.instagramUrl),
      linkedinUrl: ftSrc.linkedinUrl === "" ? "" : sanitizeSiteHref(ftSrc.linkedinUrl, ftFb.linkedinUrl),
    },
    authShell: {
      badge: mergeLocalized(aSrc.badge, aFb.badge, 80),
      headline: mergeLocalized(aSrc.headline, aFb.headline, 200),
      footerTagline: mergeLocalized(aSrc.footerTagline, aFb.footerTagline, 120),
      highlights: authHighlights,
    },
    pageHeaders: {
      shopTitle: mergeLocalized(pSrc.shopTitle, pFb.shopTitle, 140),
      coursesTitle: mergeLocalized(pSrc.coursesTitle, pFb.coursesTitle, 140),
      doctorsTitle: mergeLocalized(pSrc.doctorsTitle, pFb.doctorsTitle, 140),
      appointmentEyebrow: mergeLocalized(pSrc.appointmentEyebrow, pFb.appointmentEyebrow, 140),
      appointmentTitle: mergeLocalized(pSrc.appointmentTitle, pFb.appointmentTitle, 140),
      appointmentAvailabilityEyebrow: mergeLocalized(pSrc.appointmentAvailabilityEyebrow, pFb.appointmentAvailabilityEyebrow, 100),
      appointmentAvailabilityTitle: mergeLocalized(pSrc.appointmentAvailabilityTitle, pFb.appointmentAvailabilityTitle, 160),
      blogKicker: mergeLocalized(pSrc.blogKicker, pFb.blogKicker, 100),
      blogTitle: mergeLocalized(pSrc.blogTitle, pFb.blogTitle, 140),
      founderTitle: mergeLocalized(pSrc.founderTitle, pFb.founderTitle, 140, true),
      founderRole: mergeLocalized(pSrc.founderRole, pFb.founderRole, 100),
      founderBio: mergeLocalized(pSrc.founderBio, pFb.founderBio, 1500, true),
      founderImage: pSrc.founderImage === "" ? "" : sanitizeSiteImageUrl(pSrc.founderImage, pFb.founderImage),
    },
    aboutHolyLife: {
      menuLabel: mergeLocalized(ahSrc.menuLabel, ahFb.menuLabel, 80),
      menuSubtitle: mergeLocalized(ahSrc.menuSubtitle, ahFb.menuSubtitle, 140, true),
      heroEyebrow: mergeLocalized(ahSrc.heroEyebrow, ahFb.heroEyebrow, 120, true),
      heroTitle: mergeLocalized(ahSrc.heroTitle, ahFb.heroTitle, 260),
      heroDescription: mergeLocalized(ahSrc.heroDescription, ahFb.heroDescription, 600, true),
      heroImage: ahSrc.heroImage === "" ? "" : sanitizeSiteImageUrl(ahSrc.heroImage, ahFb.heroImage),
      heroImageAlt: mergeLocalized(ahSrc.heroImageAlt, ahFb.heroImageAlt, 200, true),
      heroTrustNote: mergeLocalized(ahSrc.heroTrustNote, ahFb.heroTrustNote, 180, true),
      storyImage: ahSrc.storyImage === "" ? "" : sanitizeSiteImageUrl(ahSrc.storyImage, ahFb.storyImage),
      storyImageCaption: mergeLocalized(ahSrc.storyImageCaption, ahFb.storyImageCaption, 180, true),
      primaryCtaLabel: mergeLocalized(ahSrc.primaryCtaLabel, ahFb.primaryCtaLabel, 80, true),
      primaryCtaHref: sanitizeSiteHref(ahSrc.primaryCtaHref, ahFb.primaryCtaHref),
      secondaryCtaLabel: mergeLocalized(ahSrc.secondaryCtaLabel, ahFb.secondaryCtaLabel, 80, true),
      secondaryCtaHref: sanitizeSiteHref(ahSrc.secondaryCtaHref, ahFb.secondaryCtaHref),
      highlights: ahHighlights,
      storyBlocks: ahStoryBlocks,
      valuesEyebrow: mergeLocalized(ahSrc.valuesEyebrow, ahFb.valuesEyebrow, 120, true),
      valuesTitle: mergeLocalized(ahSrc.valuesTitle, ahFb.valuesTitle, 220),
      valuesDescription: mergeLocalized(ahSrc.valuesDescription, ahFb.valuesDescription, 500, true),
      values: ahValues,
      showFounderSpotlight: typeof ahSrc.showFounderSpotlight === "boolean" ? ahSrc.showFounderSpotlight : ahFb.showFounderSpotlight,
      founderSpotlightBadge: mergeLocalized(ahSrc.founderSpotlightBadge, ahFb.founderSpotlightBadge, 100),
      founderSpotlightName: mergeLocalized(ahSrc.founderSpotlightName, ahFb.founderSpotlightName, 140, true),
      founderSpotlightBio: mergeLocalized(ahSrc.founderSpotlightBio, ahFb.founderSpotlightBio, 600, true),
      founderSpotlightImage: ahSrc.founderSpotlightImage === "" ? "" : sanitizeSiteImageUrl(ahSrc.founderSpotlightImage, ahFb.founderSpotlightImage),
      founderSpotlightPrimaryLabel: mergeLocalized(ahSrc.founderSpotlightPrimaryLabel, ahFb.founderSpotlightPrimaryLabel, 80),
      founderSpotlightPrimaryHref: sanitizeSiteHref(ahSrc.founderSpotlightPrimaryHref, ahFb.founderSpotlightPrimaryHref),
      founderSpotlightSecondaryLabel: mergeLocalized(ahSrc.founderSpotlightSecondaryLabel, ahFb.founderSpotlightSecondaryLabel, 80, true),
      founderSpotlightSecondaryHref: sanitizeSiteHref(ahSrc.founderSpotlightSecondaryHref, ahFb.founderSpotlightSecondaryHref),
      ctaEyebrow: mergeLocalized(ahSrc.ctaEyebrow, ahFb.ctaEyebrow, 120, true),
      ctaTitle: mergeLocalized(ahSrc.ctaTitle, ahFb.ctaTitle, 220),
      ctaDescription: mergeLocalized(ahSrc.ctaDescription, ahFb.ctaDescription, 500, true),
      ctaPrimaryLabel: mergeLocalized(ahSrc.ctaPrimaryLabel, ahFb.ctaPrimaryLabel, 80, true),
      ctaPrimaryHref: sanitizeSiteHref(ahSrc.ctaPrimaryHref, ahFb.ctaPrimaryHref),
      ctaSecondaryLabel: mergeLocalized(ahSrc.ctaSecondaryLabel, ahFb.ctaSecondaryLabel, 80, true),
      ctaSecondaryHref: sanitizeSiteHref(ahSrc.ctaSecondaryHref, ahFb.ctaSecondaryHref),
    },
    meetOurFounder: {
      menuLabel: mergeLocalized(mfSrc.menuLabel, mfFb.menuLabel, 80),
      menuSubtitle: mergeLocalized(mfSrc.menuSubtitle, mfFb.menuSubtitle, 140, true),
      badge: mergeLocalized(mfSrc.badge, mfFb.badge, 120, true),
      name: mergeLocalized(mfSrc.name, mfFb.name, 140),
      role: mergeLocalized(mfSrc.role, mfFb.role, 100),
      qualifications: mergeLocalized(mfSrc.qualifications, mfFb.qualifications, 240, true),
      specialization: mergeLocalized(mfSrc.specialization, mfFb.specialization, 240, true),
      bio: mergeLocalized(mfSrc.bio, mfFb.bio, 2000, true),
      portraitImage: mfSrc.portraitImage === "" ? "" : sanitizeSiteImageUrl(mfSrc.portraitImage, mfFb.portraitImage),
      portraitInitials: cleanText(mfSrc.portraitInitials, mfFb.portraitInitials, 4) || mfFb.portraitInitials,
      experienceLabel: mergeLocalized(mfSrc.experienceLabel, mfFb.experienceLabel, 60),
      experienceValue: mergeLocalized(mfSrc.experienceValue, mfFb.experienceValue, 80, true),
      feeLabel: mergeLocalized(mfSrc.feeLabel, mfFb.feeLabel, 60),
      feeValueOverride: mergeLocalized(mfSrc.feeValueOverride, mfFb.feeValueOverride, 80, true),
      chamberLabel: mergeLocalized(mfSrc.chamberLabel, mfFb.chamberLabel, 60),
      chamberValue: mergeLocalized(mfSrc.chamberValue, mfFb.chamberValue, 160, true),
      primaryCtaLabel: mergeLocalized(mfSrc.primaryCtaLabel, mfFb.primaryCtaLabel, 80),
      primaryCtaHref: sanitizeSiteHref(mfSrc.primaryCtaHref, mfFb.primaryCtaHref),
      whatsappCtaLabel: mergeLocalized(mfSrc.whatsappCtaLabel, mfFb.whatsappCtaLabel, 80),
      profileCtaLabel: mergeLocalized(mfSrc.profileCtaLabel, mfFb.profileCtaLabel, 80),
      showFounderMessage: typeof mfSrc.showFounderMessage === "boolean" ? mfSrc.showFounderMessage : mfFb.showFounderMessage,
      messageEyebrow: mergeLocalized(mfSrc.messageEyebrow, mfFb.messageEyebrow, 120, true),
      messageTitle: mergeLocalized(mfSrc.messageTitle, mfFb.messageTitle, 220),
      messageBody: mergeLocalized(mfSrc.messageBody, mfFb.messageBody, 2500, true),
      philosophyEyebrow: mergeLocalized(mfSrc.philosophyEyebrow, mfFb.philosophyEyebrow, 120, true),
      philosophyTitle: mergeLocalized(mfSrc.philosophyTitle, mfFb.philosophyTitle, 220),
      philosophyDescription: mergeLocalized(mfSrc.philosophyDescription, mfFb.philosophyDescription, 600, true),
      pillars: mfPillars,
      showScheduleSection: typeof mfSrc.showScheduleSection === "boolean" ? mfSrc.showScheduleSection : mfFb.showScheduleSection,
      scheduleTitle: mergeLocalized(mfSrc.scheduleTitle, mfFb.scheduleTitle, 160),
      scheduleSubtitle: mergeLocalized(mfSrc.scheduleSubtitle, mfFb.scheduleSubtitle, 240, true),
      scheduleLinkLabel: mergeLocalized(mfSrc.scheduleLinkLabel, mfFb.scheduleLinkLabel, 80),
      closingBadge: mergeLocalized(mfSrc.closingBadge, mfFb.closingBadge, 100, true),
      closingTitle: mergeLocalized(mfSrc.closingTitle, mfFb.closingTitle, 220),
      closingDescription: mergeLocalized(mfSrc.closingDescription, mfFb.closingDescription, 500, true),
      closingPrimaryLabel: mergeLocalized(mfSrc.closingPrimaryLabel, mfFb.closingPrimaryLabel, 80, true),
      closingPrimaryHref: sanitizeSiteHref(mfSrc.closingPrimaryHref, mfFb.closingPrimaryHref),
      closingSecondaryLabel: mergeLocalized(mfSrc.closingSecondaryLabel, mfFb.closingSecondaryLabel, 80, true),
      closingSecondaryHref: sanitizeSiteHref(mfSrc.closingSecondaryHref, mfFb.closingSecondaryHref),
      closingTertiaryLabel: mergeLocalized(mfSrc.closingTertiaryLabel, mfFb.closingTertiaryLabel, 80, true),
      closingTertiaryHref: sanitizeSiteHref(mfSrc.closingTertiaryHref, mfFb.closingTertiaryHref),
    },
    ourServices: {
      menuLabel: mergeLocalized(osSrc.menuLabel, osFb.menuLabel, 60),
      heroEyebrow: mergeLocalized(osSrc.heroEyebrow, osFb.heroEyebrow, 100, true),
      heroTitle: mergeLocalized(osSrc.heroTitle, osFb.heroTitle, 240),
      heroDescription: mergeLocalized(osSrc.heroDescription, osFb.heroDescription, 600, true),
      heroImage: osSrc.heroImage === "" ? "" : sanitizeSiteImageUrl(osSrc.heroImage, osFb.heroImage),
      heroImageAlt: mergeLocalized(osSrc.heroImageAlt, osFb.heroImageAlt, 200, true),
      heroTrustNote: mergeLocalized(osSrc.heroTrustNote, osFb.heroTrustNote, 180, true),
      primaryCtaLabel: mergeLocalized(osSrc.primaryCtaLabel, osFb.primaryCtaLabel, 80, true),
      primaryCtaHref: sanitizeSiteHref(osSrc.primaryCtaHref, osFb.primaryCtaHref),
      secondaryCtaLabel: mergeLocalized(osSrc.secondaryCtaLabel, osFb.secondaryCtaLabel, 80, true),
      secondaryCtaHref: sanitizeSiteHref(osSrc.secondaryCtaHref, osFb.secondaryCtaHref),
      stats: osStats,
      servicesEyebrow: mergeLocalized(osSrc.servicesEyebrow, osFb.servicesEyebrow, 100, true),
      servicesTitle: mergeLocalized(osSrc.servicesTitle, osFb.servicesTitle, 220),
      servicesDescription: mergeLocalized(osSrc.servicesDescription, osFb.servicesDescription, 450, true),
      services: osServices,
      careJourneyEyebrow: mergeLocalized(osSrc.careJourneyEyebrow, osFb.careJourneyEyebrow, 100, true),
      careJourneyTitle: mergeLocalized(osSrc.careJourneyTitle, osFb.careJourneyTitle, 200),
      careJourneyDescription: mergeLocalized(osSrc.careJourneyDescription, osFb.careJourneyDescription, 400, true),
      careJourneySteps: osCareSteps,
      whoWeServeEyebrow: mergeLocalized(osSrc.whoWeServeEyebrow, osFb.whoWeServeEyebrow, 100, true),
      whoWeServeTitle: mergeLocalized(osSrc.whoWeServeTitle, osFb.whoWeServeTitle, 200),
      whoWeServeItems: osWhoItems,
      ctaEyebrow: mergeLocalized(osSrc.ctaEyebrow, osFb.ctaEyebrow, 100, true),
      ctaTitle: mergeLocalized(osSrc.ctaTitle, osFb.ctaTitle, 220),
      ctaDescription: mergeLocalized(osSrc.ctaDescription, osFb.ctaDescription, 450, true),
      ctaPrimaryLabel: mergeLocalized(osSrc.ctaPrimaryLabel, osFb.ctaPrimaryLabel, 80, true),
      ctaPrimaryHref: sanitizeSiteHref(osSrc.ctaPrimaryHref, osFb.ctaPrimaryHref),
      ctaSecondaryLabel: mergeLocalized(osSrc.ctaSecondaryLabel, osFb.ctaSecondaryLabel, 80, true),
      ctaSecondaryHref: sanitizeSiteHref(osSrc.ctaSecondaryHref, osFb.ctaSecondaryHref),
    },
  };
}
