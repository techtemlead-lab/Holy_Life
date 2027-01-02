import type {
  PublicWebsitePage,
  WebsiteBranding,
  WebsiteSectionTypeValue,
  WebsiteThemeConfig,
  WebsiteThemePreset,
} from "./types";

export type WebsitePageSeed = {
  slug: string;
  title: string;
  navigationLabel?: string;
  excerpt: string;
  showInHeader?: boolean;
  showInFooter?: boolean;
  headerOrder?: number;
  footerOrder?: number;
  isSystem?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  sections: Array<{
    key: string;
    type: WebsiteSectionTypeValue;
    title: string;
    position: number;
    content: Record<string, unknown>;
  }>;
};

export const DEFAULT_WEBSITE_THEME: WebsiteThemeConfig = {
  preset: "emerald",
  primaryColor: "#0f766e",
  primaryHoverColor: "#0d5f59",
  accentColor: "#059669",
  backgroundColor: "#fafafa",
  surfaceColor: "#ffffff",
  radius: "rounded",
  defaultMode: "light",
};

export const WEBSITE_THEME_PRESETS: ReadonlyArray<{
  id: Exclude<WebsiteThemePreset, "custom">;
  label: string;
  description: string;
  theme: WebsiteThemeConfig;
}> = [
  {
    id: "emerald",
    label: "Emerald Medical",
    description: "Default clinical teal & crisp white",
    theme: DEFAULT_WEBSITE_THEME,
  },
  {
    id: "ocean",
    label: "Ocean Teal",
    description: "Fresh sky & deep marine blue",
    theme: {
      preset: "ocean",
      primaryColor: "#0369a1",
      primaryHoverColor: "#075985",
      accentColor: "#0891b2",
      backgroundColor: "#f8fbfd",
      surfaceColor: "#ffffff",
      radius: "rounded",
      defaultMode: "light",
    },
  },
  {
    id: "royal",
    label: "Royal Navy",
    description: "Executive hospital slate & indigo",
    theme: {
      preset: "royal",
      primaryColor: "#1e3a8a",
      primaryHoverColor: "#1e40af",
      accentColor: "#2563eb",
      backgroundColor: "#f8fafc",
      surfaceColor: "#ffffff",
      radius: "rounded",
      defaultMode: "light",
    },
  },
  {
    id: "gold",
    label: "Warm Gold",
    description: "Premium wellness bronze & ivory",
    theme: {
      preset: "gold",
      primaryColor: "#9a6b2f",
      primaryHoverColor: "#7c541f",
      accentColor: "#b45309",
      backgroundColor: "#faf8f4",
      surfaceColor: "#ffffff",
      radius: "rounded",
      defaultMode: "light",
    },
  },
  {
    id: "violet",
    label: "Violet Wellness",
    description: "Calm mindfulness & holistic care",
    theme: {
      preset: "violet",
      primaryColor: "#6d28d9",
      primaryHoverColor: "#5b21b6",
      accentColor: "#7c3aed",
      backgroundColor: "#faf8fc",
      surfaceColor: "#ffffff",
      radius: "rounded",
      defaultMode: "light",
    },
  },
  {
    id: "rose",
    label: "Rose Care",
    description: "Warm family & women's health",
    theme: {
      preset: "rose",
      primaryColor: "#be123c",
      primaryHoverColor: "#9f1239",
      accentColor: "#e11d48",
      backgroundColor: "#fdf9fa",
      surfaceColor: "#ffffff",
      radius: "rounded",
      defaultMode: "light",
    },
  },
];

export const DEFAULT_WEBSITE_BRANDING: WebsiteBranding = {
  name: "Holy Life",
  tagline: "An Integrated Health, Fitness & Wellness Platform",
  supportEmail: "support@holylife.example",
  supportPhone: "+8801XXXXXXXXX",
  address: "Rangpur, Bangladesh",
  hours: "Every day, 8:00 AM–10:00 PM",
  whatsappNumber: "",
  mapEmbedUrl: "",
  logoUrl: "/holy-life-logo-hd.png",
  faviconUrl: "/brand-mark.png",
  theme: DEFAULT_WEBSITE_THEME,
};

export const DEFAULT_WEBSITE_PAGES: WebsitePageSeed[] = [
  {
    slug: "home",
    title: "Home",
    navigationLabel: "Home",
    excerpt: "Doctor-led preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching in one integrated platform.",
    showInHeader: true,
    showInFooter: false,
    headerOrder: 10,
    isSystem: true,
    seoTitle: "Holy Life — Integrated Health, Fitness & Wellness Platform",
    seoDescription: "Prevent. Progress. Prosper. Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching in one doctor-led platform.",
    sections: [
      {
        key: "hero",
        type: "HERO",
        title: "Home hero",
        position: 10,
        content: {
          eyebrow: "Prevent. Progress. Prosper.",
          title: "An Integrated Health, Fitness & Wellness Platform",
          description: "Holy Life is a doctor-led platform for evidence-based preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching—designed to support healthier, sustainable lifestyles.",
          primaryLabel: "Book a consultation",
          primaryHref: "/appointment",
          secondaryLabel: "Explore our services",
          secondaryHref: "/services",
          tone: "health",
          imageUrl: "/api/media/hero-health",
        },
      },
      {
        key: "about",
        type: "RICH_TEXT",
        title: "About Holy Life",
        position: 20,
        content: {
          eyebrow: "About Holy Life",
          title: "Doctor-led, evidence-based support for healthier living.",
          body: "Holy Life is a doctor-led Integrated Health, Fitness & Wellness Platform committed to promoting healthier lifestyles through evidence-based preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching.\n\nOur mission is to reduce the burden of non-communicable diseases (NCDs) by empowering individuals and organizations to adopt sustainable healthy lifestyle practices. We also provide evidence-based, holistic and integrated healthcare along with conventional medical care.",
        },
      },
      {
        key: "solution",
        type: "CARD_GRID",
        title: "Our solution",
        position: 30,
        content: {
          eyebrow: "Our solution",
          title: "Integrated support across the full lifestyle journey",
          description: "Holy Life brings assessment, consultation, coaching, and follow-up together so members can move from risk awareness to sustainable action.",
          items: [
            { title: "Holistic Health Assessment", icon: "activity", tone: "health" },
            { title: "Medical Consultation (Online/Offline)", icon: "doctor", tone: "health" },
            { title: "Personalized Nutrition Guidance", icon: "clipboard", tone: "learning" },
            { title: "Fitness & Exercise Coaching", icon: "heart", tone: "learning" },
            { title: "Weight Management Program", icon: "reports", tone: "health" },
            { title: "Sleep & Stress Management", icon: "moon", tone: "learning" },
            { title: "Habit Change Tracking & Coaching", icon: "dashboard", tone: "health" },
            { title: "Regular Follow-up & Continuous Support", icon: "message", tone: "health" },
          ],
        },
      },
      {
        key: "why",
        type: "CARD_GRID",
        title: "Why Holy Life",
        position: 40,
        content: {
          eyebrow: "Why Holy Life?",
          title: "A preventive, holistic and practical model of care",
          items: [
            { title: "Doctor-led and evidence-based management", icon: "doctor", tone: "health" },
            { title: "Holistic and Integrated Health Care System", icon: "heart", tone: "health" },
            { title: "Preventive Healthcare centric approach", icon: "shield", tone: "health" },
            { title: "Conventional, Functional and Lifestyle Medicine Integration", icon: "activity", tone: "learning" },
            { title: "Integrated services for physical, mental and spiritual well-being", icon: "profile", tone: "learning" },
            { title: "Affordable and sustainable health development model", icon: "reports", tone: "commerce" },
          ],
        },
      },
      {
        key: "audience",
        type: "CARD_GRID",
        title: "Who can join",
        position: 50,
        content: {
          eyebrow: "Who can join?",
          title: "Built for adults at different stages of their health journey",
          items: [
            { title: "Adult men and women", description: "Any adult seeking structured support for a healthier lifestyle." },
            { title: "People with diabetes and high blood pressure", description: "Lifestyle support alongside appropriate medical care." },
            { title: "Overweight or obese individuals", description: "Structured weight, nutrition, movement, and follow-up support." },
            { title: "Corporate officials and employees", description: "Individual and workplace-focused preventive wellness support." },
            { title: "Students, youth and housewives", description: "Practical guidance for sustainable daily health habits." },
            { title: "Senior citizens with co-morbidities", description: "Integrated support designed around ongoing health needs." },
          ],
        },
      },
      {
        key: "cta",
        type: "CTA",
        title: "Home call to action",
        position: 90,
        content: {
          eyebrow: "Live healthy, stay fit",
          title: "Start with a clear, preventive next step.",
          description: "Explore Holy Life services, packages, and doctor-led support for sustainable health improvement.",
          primaryLabel: "Explore services",
          primaryHref: "/services",
          secondaryLabel: "View packages",
          secondaryHref: "/packages",
        },
      },
    ],
  },
  {
    slug: "about",
    title: "About Holy Life",
    navigationLabel: "About",
    excerpt: "A doctor-led integrated platform focused on prevention, lifestyle modification, and evidence-based holistic healthcare.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 20,
    footerOrder: 10,
    isSystem: true,
    seoTitle: "About Holy Life — Doctor-led Integrated Wellness",
    seoDescription: "Learn how Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching to support sustainable healthier living.",
    sections: [
      {
        key: "hero",
        type: "HERO",
        title: "About hero",
        position: 10,
        content: {
          eyebrow: "About Holy Life",
          title: "Doctor-led integrated care built around prevention and sustainable lifestyle change.",
          description: "Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, wellness coaching, and conventional medical care in one connected platform.",
          primaryLabel: "Explore our services",
          primaryHref: "/services",
          secondaryLabel: "Meet our experts",
          secondaryHref: "/our-expertise",
          tone: "health",
          imageUrl: "/api/media/hero-about",
        },
      },
      {
        key: "problem",
        type: "RICH_TEXT",
        title: "Problem statement",
        position: 20,
        content: {
          eyebrow: "Problem statement",
          title: "The growing burden of lifestyle-related chronic disease needs earlier action.",
          body: "Bangladesh is experiencing a rapid rise in non-communicable diseases (NCDs), including diabetes, hypertension, obesity, cardiovascular diseases, and other lifestyle-related conditions. While most people seek medical care only after developing illness, access to comprehensive preventive healthcare and integrated lifestyle management services remains limited. As a result, opportunities for early detection, risk reduction, and long-term health improvement are often missed, leading to a growing burden of chronic disease, reduced quality of life, and increased healthcare costs.",
        },
      },
      {
        key: "mission",
        type: "RICH_TEXT",
        title: "Mission",
        position: 30,
        content: {
          eyebrow: "Our mission",
          title: "Empower people and organizations to build sustainable healthy lifestyles.",
          body: "Our mission is to reduce the burden of non-communicable diseases (NCDs) by empowering individuals and organizations to adopt sustainable healthy lifestyle practices. We also provide evidence-based, holistic and integrated healthcare along with conventional medical care.",
        },
      },
      {
        key: "vision",
        type: "RICH_TEXT",
        title: "Vision",
        position: 40,
        content: {
          eyebrow: "Our vision",
          title: "Transform lives through prevention, lifestyle modification, and integrated healthcare.",
          body: "To become Bangladesh's leading doctor-led integrated health, fitness and wellness platform, transforming lives through prevention, lifestyle modification and evidence-based holistic and integrated healthcare.",
        },
      },
      {
        key: "conclusion",
        type: "RICH_TEXT",
        title: "Our belief",
        position: 50,
        content: {
          eyebrow: "Our belief",
          title: "Health is built through care, lifestyle, movement, nutrition, well-being, and continuous monitoring.",
          body: "Holy Life believes that a healthy life can be achieved not only through medical treatment but also through the right lifestyle, regular physical activity, a balanced diet, mental well-being and continuous health monitoring. Our goal is to make individuals, families, and society healthy and happy.\n\nLive healthy, stay fit.",
        },
      },
    ],
  },
  {
    slug: "our-expertise",
    title: "Our Expertise",
    navigationLabel: "Our Expertise",
    excerpt: "Meet the healthcare professionals and clinical expertise supporting the Holy Life community.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 30,
    footerOrder: 20,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Our Expertise hero", position: 10, content: { eyebrow: "Our expertise", title: "Choose a professional whose expertise matches your goal.", description: "Explore doctor profiles and continue to appointment booking when you are ready.", primaryLabel: "Book appointment", primaryHref: "/appointment", tone: "health", imageUrl: "/api/media/hero-doctors" } },
      { key: "doctor-grid", type: "CARD_GRID", title: "Doctor profiles", position: 20, content: { eyebrow: "Healthcare team", title: "Professionals supporting your journey", items: [{ title: "Dr. Kawsar Ahmed", description: "Lifestyle medicine and wellness consultation.", label: "Book appointment", href: "/appointment", icon: "doctor", tone: "health" }, { title: "Dr. Nusrat Jahan", description: "Nutrition and weight management.", label: "Book appointment", href: "/appointment", icon: "doctor", tone: "health" }, { title: "Dr. Farhan Kabir", description: "Fitness and preventive care.", label: "Book appointment", href: "/appointment", icon: "doctor", tone: "health" }] } },
    ],
  },
  {
    slug: "appointment",
    title: "Doctor & Appointment",
    navigationLabel: "Appointment",
    excerpt: "Choose a doctor and begin an appointment request from one clear flow.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 40,
    footerOrder: 30,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Appointment hero", position: 10, content: { eyebrow: "Doctor & appointment", title: "Book the right care without a complicated process.", description: "Choose a doctor, select your preferred time, and track every appointment from your Holy Life dashboard.", primaryLabel: "Open dashboard", primaryHref: "/dashboard/healthcare/appointments", secondaryLabel: "Our Expertise", secondaryHref: "/our-expertise", tone: "health", imageUrl: "/api/media/hero-appointment" } },
      { key: "steps", type: "FEATURE_GRID", title: "Booking steps", position: 20, content: { eyebrow: "How booking works", title: "A clear appointment request journey", items: [{ title: "Choose a doctor", description: "Review the available professional and service." }, { title: "Request a suitable time", description: "Select your preferred date and time." }, { title: "Track confirmation", description: "Follow appointment status from your dashboard." }] } },
      { key: "cta", type: "CTA", title: "Appointment CTA", position: 30, content: { eyebrow: "Member appointment tools", title: "Sign in to request and track your appointment.", primaryLabel: "Sign in", primaryHref: "/login", secondaryLabel: "Create account", secondaryHref: "/register" } },
    ],
  },
  {
    slug: "services",
    title: "Our Services",
    navigationLabel: "Our Services",
    excerpt: "Integrated preventive healthcare, consultation, nutrition, fitness, mental well-being, awareness, and digital health support.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 25,
    footerOrder: 35,
    isSystem: true,
    seoTitle: "Our Services — Holy Life",
    seoDescription: "Explore Holy Life health assessment, integrated medicine consultation, nutrition, fitness, mental well-being, health awareness, and digital health support services.",
    sections: [
      {
        key: "hero",
        type: "HERO",
        title: "Services hero",
        position: 10,
        content: {
          eyebrow: "Our services",
          title: "Integrated services for prevention, progress, and sustainable well-being.",
          description: "Holy Life combines assessment, medical consultation, nutrition, fitness, mental well-being, awareness, and digital follow-up through one doctor-led platform.",
          primaryLabel: "Book a consultation",
          primaryHref: "/appointment",
          secondaryLabel: "View packages",
          secondaryHref: "/packages",
          tone: "health",
          imageUrl: "/api/media/hero-health",
        },
      },
      {
        key: "service-grid",
        type: "CARD_GRID",
        title: "Service areas",
        position: 20,
        content: {
          eyebrow: "Our services",
          title: "Support across assessment, treatment, lifestyle, and follow-up",
          items: [
            { title: "Holistic Health Assessment", icon: "activity", tone: "health", details: ["Blood Pressure", "Blood Glucose", "BMI & Body Composition", "Waist Circumference", "Sleep quality and mental stress", "Lifestyle Risk Assessment"] },
            { title: "Integrated Medicine Consultation", icon: "doctor", tone: "health", details: ["Individual Health Assessment", "Chronic Disease Management", "Personalized Lifestyle Prescription"] },
            { title: "Nutrition & Weight Management", icon: "clipboard", tone: "learning", details: ["Personalized Nutrition Planning", "Healthy Eating Workshops", "Weight Reduction Programs"] },
            { title: "Physical Fitness", icon: "heart", tone: "learning", details: ["Exercise Prescription", "Workplace Fitness Sessions", "Functional Fitness Assessment"] },
            { title: "Mental Well-being", icon: "profile", tone: "learning", details: ["Stress Management", "Sleep Health", "Mindfulness & Resilience Sessions"] },
            { title: "Health Awareness", icon: "learning", tone: "health", details: ["Seminars", "Workshops", "Awareness Campaigns", "Monthly Wellness Talks"] },
            { title: "Digital Health Support", icon: "monitor", tone: "health", details: ["Online Consultation", "Follow-up Coaching", "Health Progress Monitoring"] },
          ],
        },
      },
      {
        key: "cta",
        type: "CTA",
        title: "Services CTA",
        position: 30,
        content: {
          eyebrow: "Choose your next step",
          title: "Start with the service or package that matches your health goal.",
          primaryLabel: "Book consultation",
          primaryHref: "/appointment",
          secondaryLabel: "Compare packages",
          secondaryHref: "/packages",
        },
      },
    ],
  },
  {
    slug: "programs",
    title: "Wellness Programs",
    navigationLabel: "Programs",
    excerpt: "Structured wellness programs that connect professional guidance with practical habits and regular follow-up.",
    showInHeader: false,
    showInFooter: true,
    footerOrder: 40,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Programs hero", position: 10, content: { eyebrow: "Wellness programs", title: "Structured support for sustainable lifestyle change.", description: "Combine professional guidance, personalized plans, progress tracking, coaching, and regular follow-up around real health goals.", primaryLabel: "Explore services", primaryHref: "/services", secondaryLabel: "View packages", secondaryHref: "/packages", tone: "learning", imageUrl: "/api/media/hero-health" } },
      { key: "programs", type: "CARD_GRID", title: "Program list", position: 20, content: { eyebrow: "Program areas", title: "Support built around real lifestyle goals", items: [{ title: "Weight Management Program", description: "Nutrition, activity, tracking, and regular follow-up for sustainable weight improvement." }, { title: "Personalized Nutrition Guidance", description: "Practical nutrition planning aligned with individual health needs and goals." }, { title: "Fitness & Exercise Coaching", description: "Exercise guidance and coaching designed to support safe, repeatable movement." }, { title: "Sleep & Stress Management", description: "Structured support for sleep health, stress management, and resilience." }, { title: "Habit Change Tracking & Coaching", description: "Track meaningful habits and receive coaching to support consistency." }, { title: "Regular Follow-up & Continuous Support", description: "Ongoing review and support to help maintain progress over time." }] } },
    ],
  },
  {
    slug: "packages",
    title: "Our Packages",
    navigationLabel: "Packages",
    excerpt: "Flexible monthly, yearly, and corporate wellness packages for different levels of support.",
    showInHeader: false,
    showInFooter: true,
    footerOrder: 45,
    isSystem: true,
    seoTitle: "Wellness Packages — Holy Life",
    seoDescription: "Compare Holy Life Basic, Standard, Premium, and Corporate wellness packages.",
    sections: [
      {
        key: "hero",
        type: "HERO",
        title: "Packages hero",
        position: 10,
        content: {
          eyebrow: "Our packages",
          title: "Choose a level of support that fits your health journey.",
          description: "Holy Life offers monthly, yearly, and corporate options that combine consultation, assessment, guidance, and follow-up.",
          primaryLabel: "Book a consultation",
          primaryHref: "/appointment",
          secondaryLabel: "Explore services",
          secondaryHref: "/services",
          tone: "health",
          imageUrl: "/api/media/hero-health",
        },
      },
      {
        key: "package-grid",
        type: "CARD_GRID",
        title: "Package options",
        position: 20,
        content: {
          eyebrow: "Package options",
          title: "Practical support from essential follow-up to year-round progress tracking",
          items: [
            { title: "Basic Package", meta: "BDT 1,000/month", tone: "health", icon: "heart", details: ["Consultation", "Blood Pressure", "Blood Sugar", "BMI", "Waist-to-Hip Ratio (WHR)", "Lifestyle assessment", "Diet and exercise guideline", "Regular follow-up"] },
            { title: "Standard Package", meta: "BDT 1,500/month", tone: "learning", icon: "activity", details: ["Everything in Basic Package", "Body composition", "WhatsApp support"] },
            { title: "Premium Package", meta: "BDT 10,000/year", tone: "commerce", icon: "reports", details: ["Everything in Standard Package", "Progress tracking", "Customized plans"] },
            { title: "Corporate Package", meta: "Corporate wellness", tone: "health", icon: "users", details: ["Employee health screening", "Workshops / seminars", "Doctor consultations", "Fitness sessions"] },
          ],
        },
      },
      {
        key: "cta",
        type: "CTA",
        title: "Packages CTA",
        position: 30,
        content: {
          eyebrow: "Need help choosing?",
          title: "Talk with Holy Life about the package that best matches your needs.",
          primaryLabel: "Book consultation",
          primaryHref: "/appointment",
          secondaryLabel: "Contact Holy Life",
          secondaryHref: "/contact",
        },
      },
    ],
  },
  {
    slug: "courses",
    title: "Courses",
    navigationLabel: "Courses",
    excerpt: "Practical health learning designed for steady, useful progress.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 50,
    footerOrder: 50,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Courses hero", position: 10, content: { eyebrow: "Holy Life learning", title: "Learn healthier habits through clear, structured lessons.", description: "Explore practical courses designed to turn health knowledge into daily action.", primaryLabel: "Open learning dashboard", primaryHref: "/dashboard/learning/courses", tone: "learning", imageUrl: "/api/media/hero-learning" } },
      { key: "course-grid", type: "CARD_GRID", title: "Course cards", position: 20, content: { eyebrow: "Featured learning", title: "Build useful knowledge at your own pace", items: [{ title: "Healthy Lifestyle Foundations", description: "Core habits for food, sleep, movement, and consistency.", icon: "learning", tone: "learning" }, { title: "Nutrition Basics", description: "Understand balanced meals and practical portions.", icon: "learning", tone: "learning" }, { title: "Everyday Fitness", description: "Simple movement strategies for sustainable progress.", icon: "learning", tone: "learning" }] } },
    ],
  },
  {
    slug: "shop",
    title: "Wellness Shop",
    navigationLabel: "Shop",
    excerpt: "Selected wellness products with clear ordering and tracking.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 60,
    footerOrder: 60,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Shop hero", position: 10, content: { eyebrow: "Holy Life shop", title: "Trusted products for healthier everyday routines.", description: "Browse selected wellness products and manage future orders through one member dashboard.", primaryLabel: "Open my orders", primaryHref: "/dashboard/shopping/orders", tone: "commerce", imageUrl: "/api/media/hero-commerce" } },
      { key: "categories", type: "FEATURE_GRID", title: "Shop categories", position: 20, content: { eyebrow: "Shop by purpose", title: "Simple categories, useful products", items: [{ title: "Healthy kitchen", description: "Practical tools and products for meal routines.", icon: "shop", tone: "commerce" }, { title: "Fitness essentials", description: "Selected items that support safe movement.", icon: "package", tone: "commerce" }, { title: "Wellness resources", description: "Useful materials for healthier daily planning.", icon: "clipboard", tone: "commerce" }] } },
    ],
  },
  {
    slug: "blog",
    title: "Health Articles",
    navigationLabel: "Blog",
    excerpt: "Doctor-informed articles and practical wellness guidance.",
    showInHeader: true,
    showInFooter: true,
    headerOrder: 70,
    footerOrder: 70,
    isSystem: true,
    sections: [
      { key: "hero", type: "HERO", title: "Blog hero", position: 10, content: { eyebrow: "Health articles", title: "Clear guidance for better everyday decisions.", description: "Publish doctor-informed articles, updates, and useful resources from the Holy Life CMS.", tone: "learning", imageUrl: "/api/media/blog-01" } },
      { key: "articles", type: "CARD_GRID", title: "Article cards", position: 20, content: { eyebrow: "Latest resources", title: "Start with practical topics", items: [{ title: "Building a consistent sleep routine", description: "Simple ideas for creating a healthier evening pattern." }, { title: "Balanced meals without confusion", description: "A practical way to think about everyday portions." }, { title: "Movement that fits a busy day", description: "Small activity choices that are easier to repeat." }] } },
    ],
  },
  {
    slug: "contact",
    title: "Contact",
    navigationLabel: "Contact",
    excerpt: "Contact Holy Life for support and general information.",
    showInHeader: false,
    showInFooter: true,
    footerOrder: 80,
    isSystem: true,
    sections: [
      { key: "contact", type: "CONTACT", title: "Contact details", position: 10, content: { eyebrow: "Contact Holy Life", title: "We are here to help.", description: "Use the details below for general questions and support.", email: "support@holylife.example", phone: "+8801XXXXXXXXX", address: "Rangpur, Bangladesh", hours: "Every day, 8:00 AM–10:00 PM" } },
      { key: "faq", type: "FAQ", title: "Contact FAQ", position: 20, content: { eyebrow: "Before you contact us", title: "Common questions", items: [{ question: "Can I manage appointments, courses, and orders from one account?", answer: "Yes. Holy Life uses one member account across all three departments." }, { question: "Where can I see my activity?", answer: "Sign in and open your member dashboard to see current and historical activity." }] } },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    navigationLabel: "Privacy",
    excerpt: "Holy Life privacy and data handling policy.",
    showInFooter: true,
    footerOrder: 90,
    isSystem: true,
    sections: [
      {
        key: "content",
        type: "RICH_TEXT",
        title: "Privacy policy",
        position: 10,
        content: {
          eyebrow: "Privacy",
          title: "Your health, learning, and personal information deserves responsible protection.",
          body: [
            "1. Information We Collect: When you register or use Holy Life, we collect your name, verified email or phone contact details, appointment and clinical consultation records, commerce delivery addresses, course enrollments and assignment submissions, and transaction references.",
            "2. How We Use Information: We use your data strictly to schedule and deliver healthcare consultations, fulfill wellness shop orders, track learning progress and issue certificates, send essential verification or service notifications, and maintain platform security.",
            "3. Clinical & Account Data Protection: Access to clinical records, prescriptions, and member profiles is enforced through role-based permissions, record-level data scopes, HttpOnly session cookies, immutable signed prescription locking, and audit logging.",
            "4. Online Payments: Online payments processed through SSLCommerz and bKash occur on official hosted payment gateways. Holy Life does not collect or store raw debit/credit card numbers or mobile wallet PINs.",
            "5. Retention, Correction & Support Rights: Members may review and update their profile details and delivery addresses from the Member Dashboard or contact Holy Life support for assistance with account status or data inquiries.",
          ].join("\n\n"),
        },
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms of Use",
    navigationLabel: "Terms",
    excerpt: "Holy Life terms of use across healthcare, shop, and learning services.",
    showInFooter: true,
    footerOrder: 100,
    isSystem: true,
    sections: [
      {
        key: "content",
        type: "RICH_TEXT",
        title: "Terms",
        position: 10,
        content: {
          eyebrow: "Terms",
          title: "Clear expectations for using Holy Life services.",
          body: [
            "1. Platform Scope & Accounts: Holy Life provides a unified account across Healthcare Appointments, the Wellness Shop, and the Learning Academy. Users must provide accurate, verified contact details and safeguard their login credentials.",
            "2. Healthcare & Medical Disclaimer: Consultations, clinical notes, prescriptions, and wellness programs on Holy Life support preventive and clinical care, but do not replace emergency medical care. In any medical emergency, seek immediate in-person hospital treatment.",
            "3. Commerce Orders, Cancellations & Refunds: Shop prices are listed in Bangladeshi Taka (BDT). Orders may be cancelled by the customer prior to shipment, and approved returns/refunds on delivered paid orders are reconciled through the Holy Life Finance ledger and payment provider.",
            "4. Courses, Assignments & Certificates: Paid courses require verified fee settlement before accessing course lessons or submitting assignments. Certificates are issued once all required lessons and passing assignment requirements are completed.",
            "5. Acceptable Use & Governing Law: Automated scraping, unauthorized access attempts, or misuse of clinical and member data is strictly prohibited. Use of Holy Life is governed by the applicable laws of the People's Republic of Bangladesh.",
          ].join("\n\n"),
        },
      },
    ],
  },
];

export function defaultPublicPage(slug: string): PublicWebsitePage | null {
  const seed = DEFAULT_WEBSITE_PAGES.find((page) => page.slug === slug);
  if (!seed) return null;
  return {
    id: `default-${seed.slug}`,
    slug: seed.slug,
    title: seed.title,
    navigationLabel: seed.navigationLabel ?? null,
    excerpt: seed.excerpt,
    seoTitle: seed.seoTitle ?? null,
    seoDescription: seed.seoDescription ?? seed.excerpt,
    canonicalPath: seed.slug === "home" ? "/" : `/${seed.slug}`,
    sections: seed.sections.map((section) => ({ id: `default-${seed.slug}-${section.key}`, key: section.key, type: section.type, title: section.title, position: section.position, isEnabled: true, content: section.content })),
  };
}
