import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { HomeHeroCarousel } from "@/components/home/home-hero-carousel";
import { Icon, type IconName } from "@/components/ui/icon";
import { readItems, readString } from "@/lib/cms/content";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import type { HeroSlideItem } from "@/lib/cms/site-content";
import type { CmsSectionContent, PublicWebsitePage, PublicWebsiteSection, WebsiteBranding } from "@/lib/cms/types";
import { localizeDefaultCmsText } from "@/lib/i18n/default-cms";
import { uiText } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/config";
import { getUiPreferences } from "@/lib/i18n/server";
import { isPlaceholderOrAgencyEmail, isPlaceholderOrAgencyPhone } from "@/lib/launch/status";
import { buildWhatsAppClickToChatUrl, normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

const ICONS = new Set<IconName>([
  "activity", "appointment", "arrow-left", "arrow-right", "bell", "book", "calendar", "cart", "chevron-down", "chevron-right", "clipboard", "close", "dashboard", "doctor", "file", "globe", "heart", "home", "inventory", "learning", "lock", "logout", "menu", "message", "monitor", "moon", "package", "permission", "profile", "reports", "search", "settings", "shield", "shop", "sun", "users",
]);

function iconName(value: unknown): IconName {
  return typeof value === "string" && ICONS.has(value as IconName) ? (value as IconName) : "heart";
}

function safeHref(value: unknown, fallback = "#"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("https://") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) return trimmed;
  return fallback;
}

function localize(locale: Locale, value: string): string {
  return localizeDefaultCmsText(locale, value);
}

function localizedString(locale: Locale, content: CmsSectionContent, key: string, fallback = ""): string {
  return localize(locale, readString(content, key, fallback));
}

function SectionHeading({ content, locale }: { content: CmsSectionContent; locale: Locale }) {
  const eyebrow = localizedString(locale, content, "eyebrow");
  const title = localizedString(locale, content, "title");
  const description = localizedString(locale, content, "description");
  if (!eyebrow && !title && !description) return null;
  return (
    <div className="public-section-heading">
      {eyebrow ? <span>{eyebrow}</span> : null}
      {title ? <h2>{title}</h2> : null}
      {description ? <p>{description}</p> : null}
    </div>
  );
}

type HeroVisualVariant = "health" | "doctors" | "appointment" | "learning" | "commerce" | "about";

function heroVariant(section: PublicWebsiteSection): HeroVisualVariant {
  const content = section.content;
  const tone = readString(content, "tone", "health").toLowerCase();
  const haystack = `${section.title} ${readString(content, "title")} ${readString(content, "eyebrow")}`.toLowerCase();
  if (haystack.includes("appointment") || haystack.includes("booking")) return "appointment";
  if (haystack.includes("doctor") || haystack.includes("clinical")) return "doctors";
  if (tone === "learning" || haystack.includes("course") || haystack.includes("learning")) return "learning";
  if (tone === "commerce" || haystack.includes("shop") || haystack.includes("product")) return "commerce";
  if (haystack.includes("about") || haystack.includes("mission")) return "about";
  return "health";
}

function HeroVisual({
  variant,
  locale,
  pictureUrl,
  homeHeroMode = false,
}: {
  variant: HeroVisualVariant;
  locale: Locale;
  pictureUrl?: string;
  homeHeroMode?: boolean;
}) {
  const pictureByVariant: Partial<Record<HeroVisualVariant, string>> = {
    health: "/api/media/hero-health",
    doctors: "/api/media/hero-doctors",
    appointment: "/api/media/hero-appointment",
    learning: "/api/media/hero-learning",
    commerce: "/api/media/hero-commerce",
    about: "/api/media/hero-about",
  };
  const isHomeClinicalHero = homeHeroMode && variant === "health";
  const picture = isHomeClinicalHero ? "/home-hero-clinic.jpg" : pictureUrl || pictureByVariant[variant];
  const isBn = locale === "bn";

  if (isHomeClinicalHero && picture) {
    return (
      <div className="cms-hero-visual cms-hero-visual-health cms-hero-visual-picture relative flex items-center justify-center" aria-hidden="true">
        <div className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
          <Image
            alt=""
            className="cms-hero-picture aspect-[3/2] w-full object-cover"
            decoding="async"
            fetchPriority="high"
            height={720}
            src={picture}
            unoptimized
            width={1080}
          />
        </div>
        <div className="absolute -top-3 right-3 hidden items-center gap-2.5 rounded-xl border border-border bg-card/95 px-3.5 py-2 text-left shadow-md backdrop-blur-sm sm:flex">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          <div className="leading-tight">
            <strong className="block text-xs font-semibold text-foreground">
              {isBn ? "অনলাইন ও চেম্বার সেবা" : "Online & In-Clinic"}
            </strong>
            <small className="block text-[11px] text-muted-foreground">
              {isBn ? "আজকের স্লট চালু" : "Same-day slots"}
            </small>
          </div>
        </div>
        <div className="absolute -bottom-3 left-3 hidden items-center gap-2.5 rounded-xl border border-border bg-card/95 px-3.5 py-2 text-left shadow-md backdrop-blur-sm sm:flex">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground">
            <Icon name="clipboard" size={16} />
          </span>
          <div className="leading-tight">
            <strong className="block text-xs font-semibold text-foreground">
              {isBn ? "ডাক্তার-নির্দেশিত যত্ন" : "Doctor-Led Care"}
            </strong>
            <small className="block text-[11px] text-muted-foreground">
              {isBn ? "ডিজিটাল প্রেসক্রিপশন ও রেকর্ড" : "Digital Rx · Vitals · Invoices"}
            </small>
          </div>
        </div>
      </div>
    );
  }

  if (picture) {
    return (
      <div className={`cms-hero-visual cms-hero-visual-${variant} cms-hero-visual-picture`} aria-hidden="true">
        <Image alt="" className="cms-hero-picture" decoding="async" fetchPriority="high" height={720} src={picture} unoptimized width={1080} />
        <span className="cms-hero-photo-glow" />
      </div>
    );
  }

  const variants: Record<HeroVisualVariant, { icon: IconName; titleKey: Parameters<typeof uiText>[1]; descriptionKey: Parameters<typeof uiText>[1]; points: Array<{ icon: IconName; en: string; bn: string }> }> = {
    health: {
      icon: "heart", titleKey: "hero.healthTitle", descriptionKey: "hero.healthDescription",
      points: [
        { icon: "doctor", en: "Doctor-led guidance", bn: "চিকিৎসকের নির্দেশনা" },
        { icon: "learning", en: "Practical learning", bn: "ব্যবহারিক স্বাস্থ্যশিক্ষা" },
        { icon: "shop", en: "Wellness choices", bn: "সুস্থতার প্রয়োজনীয় পণ্য" },
      ],
    },
    doctors: {
      icon: "doctor", titleKey: "hero.doctorsTitle", descriptionKey: "hero.doctorsDescription",
      points: [
        { icon: "profile", en: "Clear profiles", bn: "পরিষ্কার প্রোফাইল" },
        { icon: "activity", en: "Specialty & experience", bn: "বিশেষত্ব ও অভিজ্ঞতা" },
        { icon: "appointment", en: "Booking path", bn: "সহজ অ্যাপয়েন্টমেন্ট" },
      ],
    },
    appointment: {
      icon: "appointment", titleKey: "hero.appointmentTitle", descriptionKey: "hero.appointmentDescription",
      points: [
        { icon: "calendar", en: "Live schedule", bn: "হালনাগাদ সময়সূচি" },
        { icon: "doctor", en: "Doctor selection", bn: "ডাক্তার নির্বাচন" },
        { icon: "shield", en: "Protected history", bn: "সুরক্ষিত ইতিহাস" },
      ],
    },
    learning: {
      icon: "learning", titleKey: "hero.learningTitle", descriptionKey: "hero.learningDescription",
      points: [
        { icon: "book", en: "Structured lessons", bn: "গোছানো পাঠ" },
        { icon: "activity", en: "Progress tracking", bn: "অগ্রগতি অনুসরণ" },
        { icon: "file", en: "Assessments & certificates", bn: "মূল্যায়ন ও সনদ" },
      ],
    },
    commerce: {
      icon: "shop", titleKey: "hero.commerceTitle", descriptionKey: "hero.commerceDescription",
      points: [
        { icon: "inventory", en: "Controlled stock", bn: "নিয়ন্ত্রিত স্টক" },
        { icon: "cart", en: "Clear checkout", bn: "সহজ চেকআউট" },
        { icon: "package", en: "Order tracking", bn: "অর্ডার অনুসরণ" },
      ],
    },
    about: {
      icon: "globe", titleKey: "hero.aboutTitle", descriptionKey: "hero.aboutDescription",
      points: [
        { icon: "heart", en: "Healthcare", bn: "স্বাস্থ্যসেবা" },
        { icon: "learning", en: "Learning", bn: "স্বাস্থ্যশিক্ষা" },
        { icon: "shop", en: "Commerce", bn: "কেনাকাটা" },
      ],
    },
  };
  const item = variants[variant];
  return (
    <div className={`cms-hero-visual cms-hero-visual-${variant}`} aria-hidden="true">
      <div className="cms-hero-visual-head">
        <span><Icon name={item.icon} size={28} /></span>
        <div><small>Holy Life</small><strong>{uiText(locale, item.titleKey)}</strong></div>
      </div>
      <p>{uiText(locale, item.descriptionKey)}</p>
      <div className="cms-hero-visual-list">
        {item.points.map((point) => (
          <div key={point.en}><span><Icon name={point.icon} size={17} /></span><strong>{locale === "bn" ? point.bn : point.en}</strong></div>
        ))}
      </div>
      <div className="cms-hero-visual-orbit"><i /><i /><i /></div>
    </div>
  );
}

function HeroSection({
  section,
  locale,
  homeHeroMode = false,
  heroSlides,
}: {
  section: PublicWebsiteSection;
  locale: Locale;
  homeHeroMode?: boolean;
  heroSlides?: HeroSlideItem[];
}) {
  const content = section.content;
  const tone = readString(content, "tone", "health");
  const primaryLabel = localizedString(locale, content, "primaryLabel");
  const secondaryLabel = localizedString(locale, content, "secondaryLabel");
  const variant = heroVariant(section);
  const isBn = locale === "bn";
  const localizedTitle = localizedString(locale, content, "title", section.title);
  const localizedDescription = localizedString(locale, content, "description");
  const title = isBn && variant === "health"
    ? "চিকিৎসা, শেখা, সুস্থতা—একসাথে।"
    : isBn && variant === "about"
      ? "বিশ্বস্ত যত্ন, সহজ অভিজ্ঞতা।"
      : localizedTitle;
  const description = isBn && variant === "health"
    ? "ডাক্তার, কোর্স ও প্রয়োজনীয় পণ্য—এক অ্যাকাউন্টে।"
    : isBn && variant === "about"
      ? "ডাক্তার-নির্দেশিত সেবা, শেখা ও সুস্থতার পণ্য।"
      : localizedDescription;

  if (homeHeroMode && variant === "health") {
    const eyebrow = readString(content, "eyebrow") ? localizedString(locale, content, "eyebrow") : "";
    return (
      <HomeHeroCarousel
        description={description}
        eyebrow={eyebrow}
        locale={locale}
        primaryHref={safeHref(content.primaryHref, "/appointment")}
        primaryLabel={primaryLabel || (isBn ? "অ্যাপয়েন্টমেন্ট নিন" : "Book a consultation")}
        secondaryHref={safeHref(content.secondaryHref, "/about")}
        secondaryLabel={secondaryLabel || (isBn ? "সেবাসমূহ দেখুন" : "Explore our services")}
        slides={heroSlides}
        title={title}
      />
    );
  }

  return (
    <section className={`cms-hero cms-hero-${tone} cms-hero-context-${variant}`}>
      <div className="public-container cms-hero-grid">
        <div className="cms-hero-copy">
          {readString(content, "eyebrow") ? <span className="public-eyebrow">{localizedString(locale, content, "eyebrow")}</span> : null}
          <h1>{title}</h1>
          {description ? <p>{description}</p> : null}
          {primaryLabel || secondaryLabel ? (
            <div className="public-hero-actions">
              {primaryLabel ? <Link className="public-primary-button public-primary-button-large" href={safeHref(content.primaryHref, "/register")}>{primaryLabel}<Icon name="arrow-right" size={18} /></Link> : null}
              {secondaryLabel ? <Link className="public-secondary-button" href={safeHref(content.secondaryHref, "/about")}>{secondaryLabel}</Link> : null}
            </div>
          ) : null}
          {homeHeroMode && variant === "health" ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground shadow-xs">
                <Icon name="doctor" size={14} />
                {isBn ? "অভিজ্ঞ বিশেষজ্ঞ চিকিৎসক" : "Verified Specialists"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground shadow-xs">
                <Icon name="shield" size={14} />
                {isBn ? "বিকাশ ও কার্ড পেমেন্ট" : "bKash & Card Payments"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground shadow-xs">
                <Icon name="file" size={14} />
                {isBn ? "ডিজিটাল A4 প্রেসক্রিপশন" : "Signed Digital A4 Rx"}
              </span>
            </div>
          ) : null}
        </div>
        <HeroVisual homeHeroMode={homeHeroMode} locale={locale} pictureUrl={readString(content, "imageUrl") || undefined} variant={variant} />
      </div>
    </section>
  );
}

function RichTextSection({ section, locale }: { section: PublicWebsiteSection; locale: Locale }) {
  const content = section.content;
  const paragraphs = readString(content, "body").split(/\n\s*\n/).map((value) => localize(locale, value.trim())).filter(Boolean);
  return (
    <section className="public-section cms-rich-section">
      <div className="public-container cms-rich-grid">
        <SectionHeading content={content} locale={locale} />
        <div className="cms-rich-copy">{paragraphs.map((paragraph, index) => <p key={`${section.id}-${index}`}>{paragraph}</p>)}</div>
      </div>
    </section>
  );
}

function GridSection({ section, locale, cards = false }: { section: PublicWebsiteSection; locale: Locale; cards?: boolean }) {
  const items = readItems(section.content);
  const journeyLike = items.length === 3 && items.every((item) => typeof item.title === "string");
  const fourColLike = cards && (items.length === 4 || items.length === 8);
  return (
    <section className={`public-section ${cards ? "public-section-soft" : ""}`}>
      <div className="public-container">
        <SectionHeading content={section.content} locale={locale} />
        <div className={`${cards ? "cms-card-grid" : "public-department-grid"} ${journeyLike ? "cms-card-grid-journey" : ""} ${fourColLike ? "cms-card-grid-four" : ""}`}>
          {items.map((item, index) => {
            const title = localize(locale, typeof item.title === "string" ? item.title : locale === "bn" ? `আইটেম ${index + 1}` : `Item ${index + 1}`);
            const description = localize(locale, typeof item.description === "string" ? item.description : "");
            const label = localize(locale, typeof item.label === "string" ? item.label : "");
            const meta = localize(locale, typeof item.meta === "string" ? item.meta : "");
            const details = Array.isArray(item.details)
              ? item.details.filter((detail): detail is string => typeof detail === "string" && detail.trim().length > 0).map((detail) => localize(locale, detail))
              : [];
            const href = safeHref(item.href);
            const tone = typeof item.tone === "string" ? item.tone : index === 1 ? "learning" : index === 2 ? "commerce" : "health";
            return (
              <article className={`${cards ? "cms-content-card" : "public-department-card"} cms-tone-${tone}`} key={`${section.id}-${index}`}>
                <span className={cards ? "cms-content-card-icon" : "public-department-icon"}><Icon name={iconName(item.icon)} size={23} /></span>
                <h3>{title}</h3>
                {meta ? <strong className="cms-content-card-meta">{meta}</strong> : null}
                {description ? <p>{description}</p> : null}
                {details.length ? <ul className="cms-content-card-details">{details.map((detail, detailIndex) => <li key={`${section.id}-${index}-${detailIndex}`}>{detail}</li>)}</ul> : null}
                {label && href !== "#" ? <Link href={href}>{label}<Icon name="arrow-right" size={17} /></Link> : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StatsSection({ section, locale }: { section: PublicWebsiteSection; locale: Locale }) {
  const items = readItems(section.content);
  return (
    <section className="public-trust-strip">
      <div className="public-container public-trust-grid">
        {items.map((item, index) => <div key={`${section.id}-${index}`}><strong>{typeof item.value === "string" ? item.value : "—"}</strong><span>{localize(locale, typeof item.label === "string" ? item.label : locale === "bn" ? "তথ্য" : "Metric")}</span></div>)}
      </div>
    </section>
  );
}

function CtaSection({ section, locale }: { section: PublicWebsiteSection; locale: Locale }) {
  const content = section.content;
  const primaryLabel = localizedString(locale, content, "primaryLabel");
  const secondaryLabel = localizedString(locale, content, "secondaryLabel");
  return (
    <section className="public-cta-section">
      <div className="public-container public-cta-card">
        <div>{readString(content, "eyebrow") ? <span>{localizedString(locale, content, "eyebrow")}</span> : null}<h2>{localizedString(locale, content, "title", section.title)}</h2>{readString(content, "description") ? <p>{localizedString(locale, content, "description")}</p> : null}</div>
        <div className="public-hero-actions">
          {primaryLabel ? <Link className="public-primary-button public-primary-button-light" href={safeHref(content.primaryHref, "/register")}>{primaryLabel}</Link> : null}
          {secondaryLabel ? <Link className="public-secondary-button public-secondary-button-dark" href={safeHref(content.secondaryHref, "/about")}>{secondaryLabel}</Link> : null}
        </div>
      </div>
    </section>
  );
}

function FaqSection({ section, locale }: { section: PublicWebsiteSection; locale: Locale }) {
  const items = readItems(section.content);
  return (
    <section className="public-section public-section-soft">
      <div className="public-container cms-faq-wrap">
        <SectionHeading content={section.content} locale={locale} />
        <div className="cms-faq-list">
          {items.map((item, index) => <details key={`${section.id}-${index}`}><summary>{localize(locale, typeof item.question === "string" ? item.question : locale === "bn" ? "প্রশ্ন" : "Question")}</summary><p>{localize(locale, typeof item.answer === "string" ? item.answer : "")}</p></details>)}
        </div>
      </div>
    </section>
  );
}

function safeMapEmbedSrc(customUrl: string | undefined, address: string): string {
  if (customUrl?.trim()) {
    try {
      const parsed = new URL(customUrl.trim());
      if (
        parsed.protocol === "https:" &&
        ["google.com", "maps.google.com", "openstreetmap.org"].some(
          (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`),
        )
      ) {
        return parsed.toString();
      }
    } catch {
      // fall through to address-based map embed
    }
  }
  return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
}

function ContactSection({
  section,
  locale,
  branding,
}: {
  section: PublicWebsiteSection;
  locale: Locale;
  branding: WebsiteBranding;
}) {
  const content = section.content;
  const isBn = locale === "bn";
  const email = !isPlaceholderOrAgencyEmail(branding.supportEmail)
    ? branding.supportEmail
    : readString(content, "email") || branding.supportEmail;
  const phone = !isPlaceholderOrAgencyPhone(branding.supportPhone)
    ? branding.supportPhone
    : readString(content, "phone") || branding.supportPhone;
  const address = branding.address.trim() || readString(content, "address") || "Rangpur, Bangladesh";
  const hours = branding.hours.trim() || readString(content, "hours");

  const whatsappCandidate = branding.whatsappNumber?.trim()
    ? branding.whatsappNumber
    : !isPlaceholderOrAgencyPhone(phone)
      ? phone
      : "";
  const whatsappHref =
    whatsappCandidate && normalizeWhatsAppPhone(whatsappCandidate)
      ? buildWhatsAppClickToChatUrl(
        whatsappCandidate,
        isBn
          ? `হ্যালো ${branding.name}, আমি আপনাদের স্বাস্থ্যসেবা ও অ্যাপয়েন্টমেন্ট সম্পর্কে জানতে চাই।`
          : `Hello ${branding.name}, I would like to ask about your healthcare services and appointments.`,
      ).toString()
      : null;

  const mapEmbedUrl = safeMapEmbedSrc(branding.mapEmbedUrl, address);
  const googleMapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

  const contactItems = [
    { icon: "message" as IconName, label: isBn ? "ইমেইল" : "Email", value: email, href: `mailto:${email}` },
    { icon: "appointment" as IconName, label: isBn ? "ফোন" : "Phone", value: phone, href: `tel:${phone.replace(/\s/g, "")}` },
    { icon: "home" as IconName, label: isBn ? "ঠিকানা" : "Address", value: localize(locale, address), href: "#" },
    { icon: "calendar" as IconName, label: isBn ? "সময়" : "Hours", value: localize(locale, hours), href: "#" },
  ];

  return (
    <section className="public-section cms-contact-section">
      <div className="public-container space-y-10">
        <div className="cms-contact-grid">
          <div className="space-y-6">
            <SectionHeading content={content} locale={locale} />
            <div className="flex flex-wrap items-center gap-3">
              {whatsappHref ? (
                <a
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-emerald-700"
                  href={whatsappHref}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Icon name="message" size={18} />
                  {isBn ? "WhatsApp-এ মেসেজ দিন" : "Chat on WhatsApp"}
                </a>
              ) : null}
              <Link
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-xs transition hover:bg-muted"
                href="/appointment"
              >
                <Icon name="calendar" size={18} />
                {isBn ? "অ্যাপয়েন্টমেন্ট নিন" : "Book Appointment"}
              </Link>
            </div>
          </div>
          <div className="cms-contact-list">
            {contactItems.filter((item) => item.value).map((item) => (
              <div key={item.label}>
                <span><Icon name={item.icon} size={21} /></span>
                <div>
                  <strong>{item.label}</strong>
                  {item.href === "#" ? <p>{item.value}</p> : <Link href={item.href}>{item.value}</Link>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Icon name="home" size={17} />
              </span>
              <div>
                <strong className="block text-sm font-semibold text-foreground">
                  {isBn ? "আমাদের চেম্বার ও লোকেশন" : "Find our clinic"}
                </strong>
                <span className="block text-xs text-muted-foreground">{localize(locale, address)}</span>
              </div>
            </div>
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
              href={googleMapsLink}
              rel="noopener noreferrer"
              target="_blank"
            >
              {isBn ? "Google Maps-এ খুলুন" : "Open in Google Maps"}
              <Icon name="arrow-right" size={14} />
            </a>
          </div>
          <div className="aspect-[16/7] min-h-[260px] w-full bg-muted/40">
            <iframe
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={mapEmbedUrl}
              title={isBn ? `${branding.name} লোকেশন ম্যাপ` : `${branding.name} clinic location map`}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function renderSection(
  section: PublicWebsiteSection,
  locale: Locale,
  branding: WebsiteBranding,
  homeHeroMode = false,
  heroSlides?: HeroSlideItem[],
) {
  switch (section.type) {
    case "HERO": return <HeroSection heroSlides={heroSlides} homeHeroMode={homeHeroMode} key={section.id} locale={locale} section={section} />;
    case "RICH_TEXT": return <RichTextSection key={section.id} locale={locale} section={section} />;
    case "FEATURE_GRID": return <GridSection key={section.id} locale={locale} section={section} />;
    case "CARD_GRID": return <GridSection cards key={section.id} locale={locale} section={section} />;
    case "STATS": return <StatsSection key={section.id} locale={locale} section={section} />;
    case "CTA": return <CtaSection key={section.id} locale={locale} section={section} />;
    case "FAQ": return <FaqSection key={section.id} locale={locale} section={section} />;
    case "CONTACT": return <ContactSection branding={branding} key={section.id} locale={locale} section={section} />;
  }
}

export async function PublicPageRenderer({
  page,
  insertBeforeFinalCta,
  hideFinalCta = false,
  homeHeroMode = false,
  excludeSectionKeys = [],
}: {
  page: PublicWebsitePage;
  insertBeforeFinalCta?: ReactNode;
  hideFinalCta?: boolean;
  homeHeroMode?: boolean;
  excludeSectionKeys?: string[];
}) {
  const [{ locale }, branding, siteContent] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding(),
    getWebsiteContent(),
  ]);
  const excludedSectionKeys = new Set(excludeSectionKeys);
  const sections = page.sections
    .filter((section) => section.isEnabled && !excludedSectionKeys.has(section.key))
    .sort((a, b) => a.position - b.position);
  const finalCtaIndex = sections.map((section) => section.type).lastIndexOf("CTA");

  return (
    <>
      {sections.map((section, index) => (
        <Fragment key={section.id}>
          {insertBeforeFinalCta && index === finalCtaIndex ? insertBeforeFinalCta : null}
          {hideFinalCta && index === finalCtaIndex ? null : renderSection(section, locale, branding, homeHeroMode, siteContent.heroSlides)}
        </Fragment>
      ))}
      {insertBeforeFinalCta && finalCtaIndex === -1 ? insertBeforeFinalCta : null}
    </>
  );
}
