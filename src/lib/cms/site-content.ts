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
  };
}
