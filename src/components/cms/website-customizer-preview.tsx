/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import {
  Accessibility,
  Activity,
  Apple,
  ArrowRight,
  ArrowUpRight,
  Award,
  Brain,
  Calendar,
  CalendarCheck,
  Check,
  ChevronDown,
  CreditCard,
  Dumbbell,
  Eye,
  FileCheck2,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  MessageCircle,
  Minus,
  Monitor,
  Scale,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Users,
  Video,
  Wind,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AboutFeatureIcon } from "@/components/public/about-section-switcher";
import {
  pickLocalized,
  type ConcernIconKey,
  type HowItWorksIconKey,
  type SiteContentConfig,
} from "@/lib/cms/site-content";
import type { WebsiteBranding } from "@/lib/cms/types";
import { cn } from "@/lib/utils";

export type CustomizerTabId =
  | "heroSlides"
  | "quickSection"
  | "concernsSection"
  | "sectionHeadings"
  | "trustSection"
  | "howItWorksSection"
  | "faqSection"
  | "closingAndFloating"
  | "footerAndAuth"
  | "pageHeaders"
  | "aboutHolyLife"
  | "meetOurFounder"
  | "ourServices";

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

const HOW_ICON_MAP: Record<HowItWorksIconKey, typeof Stethoscope> = {
  stethoscope: Stethoscope,
  calendar: CalendarCheck,
  "credit-card": CreditCard,
  "file-check": FileCheck2,
  dashboard: LayoutDashboard,
  shield: ShieldCheck,
};

const PREVIEW_URL_MAP: Record<CustomizerTabId, string> = {
  heroSlides: "/",
  quickSection: "/#services",
  concernsSection: "/#clinical-focus",
  sectionHeadings: "/#sections",
  trustSection: "/#trust",
  howItWorksSection: "/#how-it-works",
  faqSection: "/#faq",
  closingAndFloating: "/#get-started",
  footerAndAuth: "/login · Footer",
  pageHeaders: "/shop · /courses · /about-dr-kawsar-ahmed",
  aboutHolyLife: "/about",
  meetOurFounder: "/about-dr-kawsar-ahmed",
  ourServices: "/services",
};

function PreviewHeading({
  kicker,
  title,
  subtitle,
  cta,
  isMobile,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  cta: string;
  isMobile: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E3DFD4] pb-4">
      <div className="space-y-1">
        <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
          {kicker}
        </span>
        <h3
          className={cn(
            "font-[family-name:var(--font-editorial),Georgia,serif] font-medium tracking-[-0.02em] text-[#111A18]",
            isMobile ? "text-xl leading-tight" : "text-2xl leading-tight",
          )}
        >
          {title}
        </h3>
        <p className="max-w-lg text-xs text-[#4F5E59]">{subtitle}</p>
      </div>
      <span className="inline-flex items-center gap-1 border-b border-[#0C2E28]/40 pb-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#0C2E28]">
        {cta}
        <ArrowRight className="size-3" />
      </span>
    </div>
  );
}

export function WebsiteCustomizerPreview({
  activeTab,
  content,
  branding,
  previewLocale,
  onPreviewLocaleChange,
  viewport,
  onViewportChange,
  hasUnsavedChanges,
}: {
  activeTab: CustomizerTabId;
  content: SiteContentConfig;
  branding: WebsiteBranding;
  previewLocale: "en" | "bn";
  onPreviewLocaleChange: (next: "en" | "bn") => void;
  viewport: "desktop" | "mobile";
  onViewportChange: (next: "desktop" | "mobile") => void;
  hasUnsavedChanges: boolean;
}) {
  const [heroIdx, setHeroIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [floatingExpanded, setFloatingExpanded] = useState(true);

  const isBn = previewLocale === "bn";
  const isMobile = viewport === "mobile";
  const logoSrc = branding.logoUrl?.trim() || "/holy-life-logo-hd.png";

  const slides = content.heroSlides;
  const currentSlide = slides[heroIdx % Math.max(1, slides.length)] ?? slides[0];

  const steps = content.howItWorksSection.steps;
  const currentStep = steps[stepIdx % Math.max(1, steps.length)] ?? steps[0];
  const ActiveStepIcon = currentStep ? HOW_ICON_MAP[currentStep.icon] ?? Stethoscope : Stethoscope;

  const sampleStatDefaults = ["6+", "12+", "33+", "100%"];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {/* Browser Chrome Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div aria-hidden="true" className="hidden items-center gap-1.5 sm:flex">
            <span className="size-2.5 rounded-full bg-rose-400/90" />
            <span className="size-2.5 rounded-full bg-amber-400/90" />
            <span className="size-2.5 rounded-full bg-emerald-400/90" />
          </div>
          <div className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground">
            <Eye className="size-3 shrink-0 text-[#0D9488]" />
            <span className="truncate font-mono">{PREVIEW_URL_MAP[activeTab]}</span>
          </div>
          <Badge
            className={cn(
              "hidden h-5 shrink-0 rounded-full px-2 text-[10px] font-medium sm:inline-flex",
              hasUnsavedChanges
                ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
            )}
            variant="outline"
          >
            {hasUnsavedChanges ? "Unsaved preview" : "Synced live"}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Preview Language Toggle */}
          <div className="inline-flex h-7 items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
            {(["en", "bn"] as const).map((loc) => {
              const isSelected = previewLocale === loc;
              return (
                <button
                  className={cn(
                    "inline-flex !h-6 cursor-pointer items-center rounded !px-2.5 !text-[11px] !font-semibold whitespace-nowrap transition",
                    isSelected
                      ? "bg-[#0C2E28] !text-white"
                      : "!text-slate-600 hover:!text-slate-900 dark:!text-slate-300 dark:hover:!text-white",
                  )}
                  key={loc}
                  onClick={() => onPreviewLocaleChange(loc)}
                  style={isSelected ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                  type="button"
                >
                  {loc === "en" ? "EN" : "বাংলা"}
                </button>
              );
            })}
          </div>

          {/* Viewport Switcher */}
          <div className="inline-flex h-7 items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
            <button
              aria-label="Desktop preview"
              className={cn(
                "inline-flex !size-6 cursor-pointer items-center justify-center rounded transition",
                viewport === "desktop"
                  ? "bg-[#0C2E28] !text-white"
                  : "!text-slate-500 hover:!text-slate-900 dark:!text-slate-400 dark:hover:!text-white",
              )}
              onClick={() => onViewportChange("desktop")}
              style={viewport === "desktop" ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
              title="Desktop view"
              type="button"
            >
              <Monitor className="size-3.5" />
            </button>
            <button
              aria-label="Mobile preview"
              className={cn(
                "inline-flex !size-6 cursor-pointer items-center justify-center rounded transition",
                viewport === "mobile"
                  ? "bg-[#0C2E28] !text-white"
                  : "!text-slate-500 hover:!text-slate-900 dark:!text-slate-400 dark:hover:!text-white",
              )}
              onClick={() => onViewportChange("mobile")}
              style={viewport === "mobile" ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
              title="Mobile view (375px)"
              type="button"
            >
              <Smartphone className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="bg-slate-100/80 p-3 dark:bg-slate-950/60">
        <div
          className={cn(
            "mx-auto overflow-hidden rounded-xl border border-[#E3DFD4] bg-white text-[#111A18] shadow-sm transition-all duration-200",
            isMobile ? "max-w-[375px]" : "w-full",
          )}
        >
          {/* 1. Hero Carousel Preview */}
          {activeTab === "heroSlides" && currentSlide ? (
            <div className="bg-[#F7F5EF] p-4 sm:p-6">
              <div
                className={cn(
                  "grid items-center gap-5",
                  isMobile ? "grid-cols-1" : "grid-cols-12",
                )}
              >
                <div className={cn("space-y-3.5", isMobile ? "" : "col-span-6")}>
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-px w-5 bg-[#0C2E28]" />
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#0C2E28]/80">
                      {pickLocalized(previewLocale, currentSlide.kicker)}
                    </span>
                  </div>
                  <h2
                    className={cn(
                      "font-[family-name:var(--font-editorial),Georgia,serif] font-medium leading-[1.08] tracking-[-0.02em] text-[#111A18]",
                      isMobile ? "text-2xl" : "text-[26px] xl:text-[30px]",
                    )}
                  >
                    {pickLocalized(previewLocale, currentSlide.heading)}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#43524E]">
                    {pickLocalized(previewLocale, currentSlide.lead)}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0C2E28] px-4 text-[11px] font-semibold text-white">
                      {pickLocalized(previewLocale, currentSlide.primaryText)}
                      <ArrowRight className="size-3.5" />
                    </span>
                    {pickLocalized(previewLocale, currentSlide.secondaryText) ? (
                      <span className="inline-flex items-center gap-1 border-b border-[#0C2E28]/40 pb-0.5 text-[11px] font-semibold text-[#0C2E28]">
                        {pickLocalized(previewLocale, currentSlide.secondaryText)}
                        <ArrowRight className="size-3" />
                      </span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-3 gap-2 border-t border-[#DED9CD] pt-3">
                    {currentSlide.facts.slice(0, 3).map((fact, idx) => (
                      <div key={idx}>
                        <strong className="block truncate text-[10.5px] font-semibold text-[#111A18]">
                          {pickLocalized(previewLocale, fact.title)}
                        </strong>
                        <span className="block truncate text-[9.5px] text-[#5A6964]">
                          {pickLocalized(previewLocale, fact.desc)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={cn(isMobile ? "" : "col-span-6")}>
                  <div className="relative aspect-[16/11] w-full overflow-hidden rounded-lg bg-[#EAE6DC]">
                    <img
                      alt={pickLocalized(previewLocale, currentSlide.imageAlt)}
                      className="h-full w-full object-cover"
                      src={currentSlide.image || "/home-hero-clinic.jpg"}
                      style={{ objectPosition: currentSlide.imagePosition || "center center" }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[9.5px] text-[#586762]">
                    <span className="font-mono font-semibold text-[#0C2E28]">
                      {currentSlide.num} / {String(slides.length).padStart(2, "0")} ·{" "}
                      {pickLocalized(previewLocale, currentSlide.badgeText)}
                    </span>
                    <span className="truncate">{pickLocalized(previewLocale, currentSlide.caption)}</span>
                  </div>
                </div>
              </div>

              {/* Slide Tabs */}
              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#DED9CD] pt-3">
                {slides.map((s, idx) => (
                  <button
                    className={cn(
                      "cursor-pointer border-b-2 pb-1 !text-[11px] !font-semibold transition",
                      heroIdx % slides.length === idx
                        ? "border-[#0C2E28] !text-[#0C2E28]"
                        : "border-transparent !text-[#6A7873] hover:!text-[#111A18]",
                    )}
                    key={s.num}
                    onClick={() => setHeroIdx(idx)}
                    type="button"
                  >
                    <span className="mr-1 font-mono opacity-70">{s.num}</span>
                    {pickLocalized(previewLocale, s.tabLabel)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 2. Quick Pillars & Appointment Finder */}
          {activeTab === "quickSection" ? (
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                    {pickLocalized(previewLocale, content.quickSection.kicker)}
                  </span>
                  <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium text-[#111A18]">
                    {pickLocalized(previewLocale, content.quickSection.title)}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 border-b border-[#0C2E28]/35 pb-0.5 text-[10.5px] font-semibold text-[#0C2E28]">
                  <Award className="size-3 text-[#0D9488]" />
                  {pickLocalized(previewLocale, content.quickSection.certificateLinkLabel)}
                </span>
              </div>

              <div
                className={cn(
                  "grid divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white",
                  isMobile ? "grid-cols-1" : "grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-y-0",
                )}
              >
                {content.quickSection.tiles.map((tile) => (
                  <div className="flex flex-col justify-between p-3" key={tile.num}>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono font-semibold text-[#7A8782]">{tile.num}</span>
                        <ArrowUpRight className="size-3.5 text-[#0C2E28]/60" />
                      </div>
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-md bg-[#EFECE3]">
                        <img
                          alt={pickLocalized(previewLocale, tile.imageAlt)}
                          className="h-full w-full object-cover"
                          src={tile.image || "/home/service-doctor.jpg"}
                          style={{ objectPosition: tile.objectPosition || "center center" }}
                        />
                      </div>
                      <div>
                        <strong className="block text-xs font-semibold text-[#111A18]">
                          {pickLocalized(previewLocale, tile.title)}
                        </strong>
                        <span className="block text-[10px] text-[#5B6A65]">
                          {pickLocalized(previewLocale, tile.meta)}
                        </span>
                      </div>
                    </div>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0C2E28]">
                      {pickLocalized(previewLocale, tile.cta)}
                      <ArrowRight className="size-3" />
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-3">
                <div
                  className={cn(
                    "grid gap-2",
                    isMobile ? "grid-cols-1" : "grid-cols-[1.2fr_1fr_0.9fr_auto] items-end",
                  )}
                >
                  <div>
                    <span className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#53625D]">
                      <Stethoscope className="size-3 text-[#0D9488]" />
                      {pickLocalized(previewLocale, content.quickSection.finderSpecialistLabel)}
                    </span>
                    <div className="flex h-8 items-center rounded-md border border-[#D7D2C5] bg-white px-2 text-[11px] text-[#53625D]">
                      {isBn ? "যেকোনো উপলব্ধ চিকিৎসক" : "Any specialist"}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#53625D]">
                      <Video className="size-3 text-[#0D9488]" />
                      {pickLocalized(previewLocale, content.quickSection.finderModeLabel)}
                    </span>
                    <div className="flex h-8 items-center rounded-md border border-[#D7D2C5] bg-white px-2 text-[11px] text-[#53625D]">
                      {isBn ? "অনলাইন ভিডিও" : "Online Video"}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#53625D]">
                      <Calendar className="size-3 text-[#0D9488]" />
                      {pickLocalized(previewLocale, content.quickSection.finderDateLabel)}
                    </span>
                    <div className="flex h-8 items-center rounded-md border border-[#D7D2C5] bg-white px-2 font-mono text-[10.5px] text-[#53625D]">
                      2026-12-23
                    </div>
                  </div>
                  <div className="inline-flex h-8 items-center justify-center gap-1 rounded-md bg-[#0D9488] px-3 text-[11px] font-semibold text-white">
                    <Search className="size-3" />
                    {pickLocalized(previewLocale, content.quickSection.finderButtonLabel)}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* 3. Clinical Focus Preview */}
          {activeTab === "concernsSection" ? (
            <div className="bg-[#F7F5EF] p-5">
              <div className={cn("grid gap-6", isMobile ? "grid-cols-1" : "grid-cols-12")}>
                <div className={cn("space-y-2.5", isMobile ? "" : "col-span-5")}>
                  <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                    {pickLocalized(previewLocale, content.concernsSection.kicker)}
                  </span>
                  <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium leading-tight text-[#111A18]">
                    {pickLocalized(previewLocale, content.concernsSection.title)}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#4F5E59]">
                    {pickLocalized(previewLocale, content.concernsSection.description)}
                  </p>
                  <span className="inline-flex items-center gap-1 border-b border-[#0C2E28]/45 pb-0.5 pt-1 text-xs font-semibold text-[#0C2E28]">
                    {pickLocalized(previewLocale, content.concernsSection.ctaLabel)}
                    <ArrowRight className="size-3.5" />
                  </span>
                </div>
                <div
                  className={cn(
                    "divide-y divide-[#DDD8CB] border-y border-[#DDD8CB]",
                    isMobile ? "" : "col-span-7",
                  )}
                >
                  {content.concernsSection.items.map((item) => {
                    const ItemIcon = CONCERN_ICON_MAP[item.icon] ?? Stethoscope;
                    return (
                      <div className="flex items-center justify-between gap-3 py-2.5" key={item.key}>
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="pt-0.5 font-mono text-[10px] text-[#7B8883]">
                            {item.num}
                          </span>
                          <ItemIcon className="mt-0.5 size-4 shrink-0 text-[#0D9488]" />
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-semibold text-[#111A18]">
                              {pickLocalized(previewLocale, item.title)}
                            </strong>
                            <span className="block truncate text-[10.5px] text-[#5A6964]">
                              {pickLocalized(previewLocale, item.hint)}
                            </span>
                          </div>
                        </div>
                        <ArrowRight className="size-3.5 shrink-0 text-[#86928D]" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {/* 4. Section Headings Preview */}
          {activeTab === "sectionHeadings" ? (
            <div className="space-y-6 p-5">
              {[
                { key: "specialties", copy: content.specialtiesSection },
                { key: "products", copy: content.productsSection },
                { key: "doctors", copy: content.doctorsSection },
                { key: "courses", copy: content.coursesSection },
              ].map((sec) => (
                <PreviewHeading
                  cta={pickLocalized(previewLocale, sec.copy.ctaLabel)}
                  isMobile={isMobile}
                  key={sec.key}
                  kicker={pickLocalized(previewLocale, sec.copy.kicker)}
                  subtitle={pickLocalized(previewLocale, sec.copy.subtitle)}
                  title={pickLocalized(previewLocale, sec.copy.title)}
                />
              ))}
            </div>
          ) : null}

          {/* 5. Trust Band Preview */}
          {activeTab === "trustSection" ? (
            <div className="bg-[#0C2E28] p-5 text-[#F7F5EF]">
              <div
                className={cn(
                  "grid items-center gap-6",
                  isMobile ? "grid-cols-1" : "grid-cols-12",
                )}
              >
                <div className={cn("space-y-3.5", isMobile ? "" : "col-span-6")}>
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-px w-5 bg-teal-300/70" />
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-teal-200">
                      {pickLocalized(previewLocale, content.trustSection.kicker)}
                    </span>
                  </div>
                  <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium leading-tight text-white">
                    {pickLocalized(previewLocale, content.trustSection.title)}
                  </h3>
                  <p className="text-xs leading-relaxed text-teal-50/80">
                    {pickLocalized(previewLocale, content.trustSection.description)}
                  </p>
                  <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4 sm:grid-cols-4">
                    {content.trustSection.stats.map((stat, idx) => (
                      <div key={idx}>
                        <strong className="block font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium text-white">
                          {stat.valueOverride || sampleStatDefaults[idx] || "10+"}
                        </strong>
                        <span className="block text-[10px] text-teal-100/75">
                          {pickLocalized(previewLocale, stat.label)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={cn(isMobile ? "" : "col-span-6")}>
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#13423A]">
                    <img
                      alt={pickLocalized(previewLocale, content.trustSection.imageAlt)}
                      className="h-full w-full object-cover"
                      src={content.trustSection.image || "/home/trust-care.jpg"}
                    />
                  </div>
                  <p className="mt-2 text-[10px] text-teal-100/70">
                    {pickLocalized(previewLocale, content.trustSection.imageCaption)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* 6. How It Works Preview */}
          {activeTab === "howItWorksSection" && currentStep ? (
            <div className="space-y-4 p-5">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                  {pickLocalized(previewLocale, content.howItWorksSection.kicker)}
                </span>
                <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium text-[#111A18]">
                  {pickLocalized(previewLocale, content.howItWorksSection.title)}
                </h3>
                <p className="mt-1 text-xs text-[#4F5E59]">
                  {pickLocalized(previewLocale, content.howItWorksSection.description)}
                </p>
              </div>
              <div className={cn("grid gap-4", isMobile ? "grid-cols-1" : "grid-cols-12")}>
                <div
                  className={cn(
                    "divide-y divide-[#E3DFD4] border-y border-[#E3DFD4]",
                    isMobile ? "" : "col-span-5",
                  )}
                >
                  {steps.map((s, idx) => (
                    <button
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-2.5 border-l-2 py-2.5 pl-2.5 text-left !text-[11px] transition",
                        stepIdx % steps.length === idx
                          ? "border-l-[#0C2E28] bg-[#F7F5EF]/80"
                          : "border-l-transparent hover:bg-[#F7F5EF]/40",
                      )}
                      key={s.num}
                      onClick={() => setStepIdx(idx)}
                      type="button"
                    >
                      <span className="font-mono text-[10px] font-semibold text-[#0C2E28]">
                        {s.num}
                      </span>
                      <span className="min-w-0">
                        <strong className="block text-[11px] font-semibold text-[#111A18]">
                          {pickLocalized(previewLocale, s.title)}
                        </strong>
                        <span className="line-clamp-1 block text-[10px] text-[#5E6D68]">
                          {pickLocalized(previewLocale, s.body)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className={cn(isMobile ? "" : "col-span-7")}>
                  <div className="rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#DED9CD] pb-2 text-[10.5px]">
                      <span className="flex items-center gap-1.5 font-semibold text-[#111A18]">
                        <ActiveStepIcon className="size-3.5 text-[#0D9488]" />
                        {branding.name} Portal
                      </span>
                      <span className="font-mono text-[#5A6964]">
                        Step {currentStep.num}/{String(steps.length).padStart(2, "0")}
                      </span>
                    </div>
                    <h4 className="font-[family-name:var(--font-editorial),Georgia,serif] text-lg font-medium text-[#111A18]">
                      {pickLocalized(previewLocale, currentStep.previewTitle)}
                    </h4>
                    <p className="text-[11px] text-[#4F5E59]">
                      {pickLocalized(previewLocale, currentStep.body)}
                    </p>
                    <ul className="divide-y divide-[#DED9CD] border-y border-[#DED9CD]">
                      {currentStep.items.map((b, i) => (
                        <li
                          className="flex items-center gap-2 py-1.5 text-[11px] font-medium text-[#1C2A26]"
                          key={i}
                        >
                          <Check className="size-3 text-[#0D9488]" />
                          <span>{pickLocalized(previewLocale, b)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#53625D]">
                        <ShieldCheck className="size-3 text-[#0D9488]" />
                        {pickLocalized(previewLocale, content.howItWorksSection.securityNote)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#0D9488] px-3 py-1.5 text-[10.5px] font-semibold text-white">
                        {pickLocalized(previewLocale, currentStep.previewCta)}
                        <ArrowRight className="size-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* 7. FAQ Preview */}
          {activeTab === "faqSection" ? (
            <div className="bg-[#F7F5EF] p-5">
              <div className={cn("grid gap-5", isMobile ? "grid-cols-1" : "grid-cols-12")}>
                <div className={cn("space-y-2", isMobile ? "" : "col-span-4")}>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                    {pickLocalized(previewLocale, content.faqSection.kicker)}
                  </span>
                  <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium leading-tight text-[#111A18]">
                    {pickLocalized(previewLocale, content.faqSection.title)}
                  </h3>
                  <p className="text-[11px] leading-relaxed text-[#4F5E59]">
                    {pickLocalized(previewLocale, content.faqSection.description)}
                  </p>
                </div>
                <div
                  className={cn(
                    "divide-y divide-[#DDD8CB] border-y border-[#DDD8CB]",
                    isMobile ? "" : "col-span-8",
                  )}
                >
                  {content.faqSection.items.map((faq, idx) => (
                    <details className="group py-2.5" key={idx} open={idx === 0}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-[#111A18]">
                        <span>{pickLocalized(previewLocale, faq.question)}</span>
                        <ChevronDown className="size-3.5 shrink-0 text-[#0C2E28] transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#4F5E59]">
                        {pickLocalized(previewLocale, faq.answer)}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* 8. Closing CTA & Floating Widget Preview */}
          {activeTab === "closingAndFloating" ? (
            <div className="space-y-5 p-5">
              <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#DFD9CB] bg-[#EFECE3] p-5">
                <div className="space-y-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0C2E28]/75">
                    {pickLocalized(previewLocale, content.closingCta.kicker)}
                  </span>
                  <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium leading-tight text-[#111A18]">
                    {pickLocalized(previewLocale, content.closingCta.title)}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#4B5A55]">
                    {pickLocalized(previewLocale, content.closingCta.description)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0C2E28] px-4 text-xs font-semibold text-white">
                    {pickLocalized(previewLocale, content.closingCta.primaryLabel)}
                    <ArrowRight className="size-3.5" />
                  </span>
                  <span className="inline-flex h-9 items-center rounded-lg border border-[#0C2E28]/30 bg-white px-4 text-xs font-semibold text-[#0C2E28]">
                    {pickLocalized(previewLocale, content.closingCta.secondaryGuestLabel)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-border bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Floating Consult Widget Preview
                  </span>
                  {content.floatingConsult.enabled ? (
                    <button
                      className="cursor-pointer !text-[11px] !font-semibold !text-[#0D9488] hover:!text-[#0C2E28]"
                      onClick={() => setFloatingExpanded((v) => !v)}
                      type="button"
                    >
                      {floatingExpanded ? "Preview collapsed pill" : "Preview expanded card"}
                    </button>
                  ) : null}
                </div>

                {!content.floatingConsult.enabled ? (
                  <p className="text-xs text-muted-foreground">
                    Widget is currently <strong>hidden</strong> on the live site.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-end justify-end gap-4">
                    <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#0EA5A4] bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-md">
                      <span className="size-2 rounded-full bg-emerald-500" />
                      <MessageCircle className="size-3.5 text-[#0D9488]" />
                      {pickLocalized(previewLocale, content.floatingConsult.pillLabel)}
                    </div>
                    {floatingExpanded ? (
                      <div className="w-[210px] overflow-hidden rounded-2xl border-2 border-[#12B8CC] bg-white shadow-lg">
                        <div
                          className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold text-white"
                          style={{ background: "linear-gradient(90deg, #079BB1 0%, #12B8CC 100%)" }}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span className="size-1.5 rounded-full bg-emerald-300" />
                            {pickLocalized(previewLocale, content.floatingConsult.headerLabel)}
                          </span>
                          <Minus className="size-3" />
                        </div>
                        <div className="flex items-center gap-2 p-2.5">
                          <img
                            alt="Consult preview"
                            className="size-10 shrink-0 rounded-lg object-cover object-top"
                            src={content.floatingConsult.image || "/home/service-doctor.jpg"}
                          />
                          <div className="min-w-0">
                            <strong className="block truncate text-[11px] font-bold text-slate-900">
                              {pickLocalized(previewLocale, content.floatingConsult.title)}
                            </strong>
                            <span className="block text-[10px] text-slate-500">
                              {pickLocalized(previewLocale, content.floatingConsult.subtitle)}
                            </span>
                          </div>
                        </div>
                        <div className="px-2.5 pb-2.5">
                          <div className="flex h-7 items-center justify-center gap-1 rounded-lg bg-[#0D9488] text-[10.5px] font-bold text-white">
                            {pickLocalized(previewLocale, content.floatingConsult.ctaLabel)}
                            <ArrowRight className="size-3" />
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* 9. Footer & Auth Shell Preview */}
          {activeTab === "footerAndAuth" ? (
            <div className="space-y-4 p-4">
              {/* Footer preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Global Footer Preview
                </span>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-3">
                  <div className="max-w-xs space-y-2">
                    <div className="flex items-center gap-2">
                      <img alt={branding.name} className="size-7 rounded object-contain" src={logoSrc} />
                      <strong className="text-sm font-bold text-slate-900">{branding.name}</strong>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      {pickLocalized(previewLocale, content.footer.brandDescription)}
                    </p>
                    <div className="flex flex-wrap gap-2.5 text-[10.5px] font-semibold text-[#0D9488]">
                      {content.footer.facebookUrl ? <span>Facebook</span> : null}
                      {content.footer.youtubeUrl ? <span>YouTube</span> : null}
                      {content.footer.instagramUrl ? <span>Instagram</span> : null}
                      {content.footer.linkedinUrl ? <span>LinkedIn</span> : null}
                    </div>
                  </div>
                  <div className="space-y-0.5 text-[10.5px] text-slate-600">
                    <strong className="block text-slate-900">{isBn ? "সাপোর্ট" : "Support"}</strong>
                    <span className="block">{branding.address}</span>
                    <span className="block">{branding.supportEmail}</span>
                    <span className="block">{branding.supportPhone}</span>
                  </div>
                </div>
                <p className="mt-2.5 text-[10px] text-slate-500">
                  {content.footer.copyrightOverride.trim() ||
                    `© ${new Date().getFullYear()} ${branding.name}. All rights reserved.`}
                </p>
              </div>

              {/* Auth shell panel preview */}
              <div className="rounded-xl bg-[#0C2E28] p-5 text-white">
                <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-100">
                  {pickLocalized(previewLocale, content.authShell.badge)}
                </span>
                <h3 className="mt-2.5 text-lg font-semibold leading-snug text-white">
                  {pickLocalized(previewLocale, content.authShell.headline)}
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {content.authShell.highlights.map((hl, idx) => (
                    <div
                      className="rounded-lg border border-white/10 bg-white/5 p-2.5"
                      key={idx}
                    >
                      <div className="mb-1 flex items-center gap-1.5 text-emerald-300">
                        {hl.icon === "file-text" ? (
                          <FileText className="size-3.5" />
                        ) : hl.icon === "sparkles" ? (
                          <Sparkles className="size-3.5" />
                        ) : hl.icon === "shield" ? (
                          <ShieldCheck className="size-3.5" />
                        ) : (
                          <Stethoscope className="size-3.5" />
                        )}
                        <strong className="text-[11px] font-semibold text-white">
                          {pickLocalized(previewLocale, hl.title)}
                        </strong>
                      </div>
                      <span className="block text-[10px] text-teal-100/80">
                        {pickLocalized(previewLocale, hl.subtitle)}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10.5px] text-teal-100/75">
                  {pickLocalized(previewLocale, content.authShell.footerTagline)}
                </p>
              </div>
            </div>
          ) : null}

          {/* 10. Inner Page Headers & Founder Preview */}
          {activeTab === "pageHeaders" ? (
            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  { path: "/shop", title: pickLocalized(previewLocale, content.pageHeaders.shopTitle) },
                  { path: "/courses", title: pickLocalized(previewLocale, content.pageHeaders.coursesTitle) },
                  { path: "/our-expertise", title: pickLocalized(previewLocale, content.pageHeaders.doctorsTitle) },
                  { path: "/blog", title: pickLocalized(previewLocale, content.pageHeaders.blogTitle), kicker: pickLocalized(previewLocale, content.pageHeaders.blogKicker) },
                  { path: "/appointment", title: pickLocalized(previewLocale, content.pageHeaders.appointmentTitle), kicker: pickLocalized(previewLocale, content.pageHeaders.appointmentEyebrow) },
                ].map((pg) => (
                  <div className="rounded-lg border border-[#E3DFD4] bg-[#FAF9F5] p-3" key={pg.path}>
                    <span className="font-mono text-[9.5px] font-semibold text-[#0D9488]">
                      {pg.path}
                    </span>
                    {pg.kicker ? (
                      <span className="mt-1 block text-[9.5px] uppercase tracking-wider text-[#5B6A65]">
                        {pg.kicker}
                      </span>
                    ) : null}
                    <strong className="mt-0.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-base font-medium text-[#111A18]">
                      {pg.title}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-teal-50/40 p-4">
                <span className="mb-2 block font-mono text-[10px] font-semibold text-[#0D9488]">
                  /about-dr-kawsar-ahmed
                </span>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-emerald-200 bg-gradient-to-b from-emerald-600 to-teal-800">
                    {content.pageHeaders.founderImage ? (
                      <img
                        alt="Founder preview"
                        className="h-full w-full object-cover object-top"
                        src={content.pageHeaders.founderImage}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                        KA
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <strong className="block text-sm font-bold text-[#111A18]">
                      {pickLocalized(previewLocale, content.pageHeaders.founderTitle) ||
                        (isBn ? "ডা. কাওসার আহমেদ" : "Dr. Kawsar Ahmed")}
                    </strong>
                    <span className="block text-[11px] font-semibold text-emerald-700">
                      {pickLocalized(previewLocale, content.pageHeaders.founderRole)}
                    </span>
                    <p className="line-clamp-2 text-[11px] text-[#4F5E59]">
                      {pickLocalized(previewLocale, content.pageHeaders.founderBio) ||
                        (isBn
                          ? "প্রোফাইল থেকে স্বয়ংক্রিয়ভাবে বায়ো লোড হবে।"
                          : "Uses the linked Doctor profile bio when left blank.")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* 11. About Holy Life Preview */}
          {activeTab === "aboutHolyLife" ? (
            <div className="space-y-4 bg-[#FAF9F5] p-4 sm:p-5">
              {/* Editorial Hero + Integrated Highlights */}
              <div className="space-y-3 rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-4">
                <div className="text-[9.5px] font-medium text-[#5A6964]">
                  {isBn ? "হোম" : "Home"} /{" "}
                  <span className="font-semibold text-[#0C2E28]">
                    {pickLocalized(previewLocale, content.aboutHolyLife.menuLabel)}
                  </span>
                </div>
                <div
                  className={cn(
                    "grid items-center gap-4",
                    isMobile ? "grid-cols-1" : "grid-cols-12",
                  )}
                >
                  <div className={cn("space-y-2.5", isMobile ? "" : "col-span-7")}>
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-px w-5 bg-[#0C2E28]" />
                      <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#0C2E28]/80">
                        {pickLocalized(previewLocale, content.aboutHolyLife.heroEyebrow)}
                      </span>
                    </div>
                    <h3
                      className={cn(
                        "leading-[1.1] text-[#111A18]",
                        isBn
                          ? "text-lg font-bold"
                          : "font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium tracking-[-0.02em]",
                      )}
                    >
                      {pickLocalized(previewLocale, content.aboutHolyLife.heroTitle)}
                    </h3>
                    <p className="text-[11px] leading-relaxed text-[#45544F]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.heroDescription)}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {pickLocalized(previewLocale, content.aboutHolyLife.primaryCtaLabel) ? (
                        <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#0C2E28] px-3 text-[10px] font-semibold text-white">
                          {pickLocalized(previewLocale, content.aboutHolyLife.primaryCtaLabel)}
                          <ArrowRight className="size-3" />
                        </span>
                      ) : null}
                      {pickLocalized(previewLocale, content.aboutHolyLife.secondaryCtaLabel) ? (
                        <span className="inline-flex h-7 items-center rounded-lg border border-[#C9C2B3] bg-white px-3 text-[10px] font-semibold text-[#0C2E28]">
                          {pickLocalized(previewLocale, content.aboutHolyLife.secondaryCtaLabel)}
                        </span>
                      ) : null}
                    </div>
                    {pickLocalized(previewLocale, content.aboutHolyLife.heroTrustNote) ? (
                      <div className="flex items-center gap-1.5 pt-1 text-[9.5px] font-medium text-[#52615C]">
                        <ShieldCheck className="size-3 shrink-0 text-[#0D9488]" />
                        <span>{pickLocalized(previewLocale, content.aboutHolyLife.heroTrustNote)}</span>
                      </div>
                    ) : null}
                  </div>
                  <div className={cn(isMobile ? "" : "col-span-5")}>
                    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 shadow-sm">
                      <img
                        alt={pickLocalized(previewLocale, content.aboutHolyLife.heroImageAlt)}
                        className="aspect-[16/11] h-full w-full object-cover"
                        src={content.aboutHolyLife.heroImage || "/home/trust-care.jpg"}
                      />
                    </div>
                    {pickLocalized(previewLocale, content.aboutHolyLife.heroImageAlt) ? (
                      <p className="mt-1.5 truncate text-right text-[8.5px] text-slate-500">
                        {pickLocalized(previewLocale, content.aboutHolyLife.heroImageAlt)}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Integrated Highlights Strip */}
                {content.aboutHolyLife.highlights.length > 0 ? (
                  <div className="overflow-hidden rounded-xl border border-[#DFD9CB] bg-white/95">
                    <div
                      className={cn(
                        "grid divide-y divide-[#E8E3D8] sm:divide-x sm:divide-y-0",
                        isMobile ? "grid-cols-2" : "grid-cols-4",
                      )}
                    >
                      {content.aboutHolyLife.highlights.map((h, idx) => (
                        <div className="p-2.5" key={idx}>
                          <span className="font-mono text-[8.5px] font-semibold text-[#0D9488]">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <strong className="mt-0.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-base font-medium text-[#0C2E28]">
                            {h.value || "—"}
                          </strong>
                          <span className="block truncate text-[9px] text-[#52615C]">
                            {pickLocalized(previewLocale, h.label)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Story Blocks: Lead + Mission/Vision Contrast Pair */}
              {content.aboutHolyLife.storyBlocks.length > 0 ? (
                <div className="space-y-2.5">
                  {content.aboutHolyLife.storyBlocks[0] ? (
                    <div
                      className={cn(
                        "grid items-center gap-3 rounded-xl border border-[#E3DFD4] bg-white p-3.5",
                        !isMobile && content.aboutHolyLife.storyImage ? "grid-cols-12" : "grid-cols-1",
                      )}
                    >
                      {content.aboutHolyLife.storyImage ? (
                        <div className={cn(isMobile ? "" : "col-span-5")}>
                          <div className="overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100">
                            <img
                              alt={pickLocalized(previewLocale, content.aboutHolyLife.storyImageCaption)}
                              className="aspect-[4/3] h-full w-full object-cover"
                              src={content.aboutHolyLife.storyImage}
                            />
                          </div>
                          {pickLocalized(previewLocale, content.aboutHolyLife.storyImageCaption) ? (
                            <p className="mt-1 truncate text-[8.5px] text-slate-500">
                              {pickLocalized(previewLocale, content.aboutHolyLife.storyImageCaption)}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                      <div className={cn(!isMobile && content.aboutHolyLife.storyImage ? "col-span-7" : "")}>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full border border-[#DFD9CB] bg-[#F7F5EF] px-2 py-0.5 font-mono text-[8.5px] font-bold text-[#0C2E28]">
                            01
                          </span>
                          <span className="text-[9px] font-semibold uppercase tracking-wider text-[#0D9488]">
                            {pickLocalized(
                              previewLocale,
                              content.aboutHolyLife.storyBlocks[0].eyebrow,
                            )}
                          </span>
                        </div>
                        <strong className="mt-1 block font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium text-[#111A18]">
                          {pickLocalized(previewLocale, content.aboutHolyLife.storyBlocks[0].title)}
                        </strong>
                        <p className="mt-1 line-clamp-3 border-l-2 border-[#0D9488]/40 pl-2.5 text-[10px] text-[#45544F]">
                          {pickLocalized(previewLocale, content.aboutHolyLife.storyBlocks[0].body)}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {content.aboutHolyLife.storyBlocks.length >= 3 ? (
                    <div className={cn("grid gap-2.5", isMobile ? "grid-cols-1" : "grid-cols-2")}>
                      <div className="rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-[#0C2E28]">
                            {pickLocalized(
                              previewLocale,
                              content.aboutHolyLife.storyBlocks[1]!.eyebrow,
                            )}
                          </span>
                          <span className="font-mono text-[9px] text-[#7A8782]">02</span>
                        </div>
                        <strong className="mt-1.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-xs font-medium text-[#111A18]">
                          {pickLocalized(
                            previewLocale,
                            content.aboutHolyLife.storyBlocks[1]!.title,
                          )}
                        </strong>
                        <p className="mt-1 line-clamp-2 text-[9.5px] text-[#45544F]">
                          {pickLocalized(previewLocale, content.aboutHolyLife.storyBlocks[1]!.body)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#0C2E28] p-3.5 text-white">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-teal-200">
                            {pickLocalized(
                              previewLocale,
                              content.aboutHolyLife.storyBlocks[2]!.eyebrow,
                            )}
                          </span>
                          <span className="font-mono text-[9px] text-teal-200/70">03</span>
                        </div>
                        <strong className="mt-1.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-xs font-medium text-white">
                          {pickLocalized(
                            previewLocale,
                            content.aboutHolyLife.storyBlocks[2]!.title,
                          )}
                        </strong>
                        <p className="mt-1 line-clamp-2 text-[9.5px] text-teal-50/85">
                          {pickLocalized(previewLocale, content.aboutHolyLife.storyBlocks[2]!.body)}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Core Values */}
              {content.aboutHolyLife.values.length > 0 ? (
                <div className="space-y-2.5 rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-3.5">
                  <div>
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-[#0D9488]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.valuesEyebrow)}
                    </span>
                    <strong className="block font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium text-[#111A18]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.valuesTitle)}
                    </strong>
                  </div>
                  <div className={cn("grid gap-2", isMobile ? "grid-cols-1" : "grid-cols-2")}>
                    {content.aboutHolyLife.values.map((val, idx) => (
                      <div
                        className="rounded-lg border border-[#E3DFD4] bg-white p-2.5"
                        key={idx}
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex size-7 items-center justify-center rounded-md bg-emerald-50 text-[#0C2E28]">
                            <AboutFeatureIcon className="size-3.5" name={val.icon} />
                          </span>
                          <span className="font-mono text-[9px] text-[#8A9691]">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                        </div>
                        <strong className="mt-2 block text-[11px] font-semibold text-[#111A18]">
                          {pickLocalized(previewLocale, val.title)}
                        </strong>
                        <span className="line-clamp-2 block text-[9.5px] text-[#4F5E59]">
                          {pickLocalized(previewLocale, val.description)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Founder Spotlight */}
              {content.aboutHolyLife.showFounderSpotlight ? (
                <div className="flex items-center gap-3.5 rounded-xl border border-[#DFD9CB] bg-gradient-to-br from-[#FAF9F5] via-white to-emerald-50/45 p-3.5">
                  <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-emerald-200 bg-gradient-to-br from-[#0C2E28] to-teal-800">
                    {content.aboutHolyLife.founderSpotlightImage ||
                    content.meetOurFounder.portraitImage ? (
                      <img
                        alt="Founder"
                        className="h-full w-full object-cover object-top"
                        src={
                          content.aboutHolyLife.founderSpotlightImage ||
                          content.meetOurFounder.portraitImage
                        }
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-white">
                        {content.meetOurFounder.portraitInitials || "KA"}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-[8.5px] font-semibold uppercase tracking-wider text-[#0C2E28]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.founderSpotlightBadge)}
                    </span>
                    <strong className="block truncate font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium text-[#111A18]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.founderSpotlightName) ||
                        pickLocalized(previewLocale, content.meetOurFounder.name)}
                    </strong>
                    <span className="line-clamp-1 block text-[10px] text-[#45544F]">
                      {pickLocalized(previewLocale, content.aboutHolyLife.founderSpotlightBio) ||
                        pickLocalized(previewLocale, content.meetOurFounder.bio)}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#0C2E28] px-2.5 py-1.5 text-[9.5px] font-semibold text-white">
                    {pickLocalized(
                      previewLocale,
                      content.aboutHolyLife.founderSpotlightPrimaryLabel,
                    )}
                  </span>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#D4CFC2] p-2.5 text-center text-[10.5px] text-[#5B6A65]">
                  Founder spotlight is hidden on /about
                </div>
              )}

              {/* Closing CTA */}
              <div className="rounded-xl bg-[#0C2E28] p-4 text-white">
                <span className="text-[8.5px] font-semibold uppercase tracking-wider text-teal-200">
                  {pickLocalized(previewLocale, content.aboutHolyLife.ctaEyebrow)}
                </span>
                <strong className="mt-0.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium">
                  {pickLocalized(previewLocale, content.aboutHolyLife.ctaTitle)}
                </strong>
                <p className="mt-1 text-[10px] text-teal-50/85">
                  {pickLocalized(previewLocale, content.aboutHolyLife.ctaDescription)}
                </p>
              </div>
            </div>
          ) : null}

          {/* 12. Meet Our Founder Preview */}
          {activeTab === "meetOurFounder" ? (
            <div className="space-y-4 bg-[#FAF9F5] p-4 sm:p-5">
              {/* Editorial Hero Profile Card */}
              <div
                className={cn(
                  "grid items-center gap-4 rounded-xl border border-[#E3DFD4] bg-[#F7F5EF] p-4",
                  isMobile ? "grid-cols-1" : "grid-cols-[124px_minmax(0,1fr)]",
                )}
              >
                <div className="mx-auto w-28 rounded-2xl border border-[#DDD7C9] bg-white p-1 shadow-sm sm:mx-0 sm:w-full">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-gradient-to-b from-[#0C2E28] to-teal-900">
                    {content.meetOurFounder.portraitImage ? (
                      <img
                        alt="Founder portrait"
                        className="h-full w-full object-cover object-top"
                        src={content.meetOurFounder.portraitImage}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-white">
                        <span className="flex size-10 items-center justify-center rounded-full border border-white/35 bg-white/10 font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium">
                          {content.meetOurFounder.portraitInitials || "KA"}
                        </span>
                        <span className="mt-1.5 text-[8.5px] text-teal-100">
                          {pickLocalized(previewLocale, content.meetOurFounder.role)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <span className="inline-flex rounded-full border border-[#0C2E28]/15 bg-white px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0C2E28]">
                    {pickLocalized(previewLocale, content.meetOurFounder.badge)}
                  </span>
                  <div>
                    <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium leading-tight text-[#111A18]">
                      {pickLocalized(previewLocale, content.meetOurFounder.name)}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#0D9488]">
                      {pickLocalized(previewLocale, content.meetOurFounder.qualifications)}
                    </p>
                    <p className="text-[10px] text-[#52615C]">
                      {pickLocalized(previewLocale, content.meetOurFounder.specialization)}
                    </p>
                  </div>
                  <p className="line-clamp-3 text-[10.5px] leading-relaxed text-[#45544F]">
                    {pickLocalized(previewLocale, content.meetOurFounder.bio)}
                  </p>
                  <div className="grid grid-cols-3 divide-x divide-[#E8E3D8] overflow-hidden rounded-lg border border-[#DFD9CB] bg-white">
                    <div className="px-2 py-1.5">
                      <span className="block text-[8px] uppercase text-[#6B7A74]">
                        {pickLocalized(previewLocale, content.meetOurFounder.experienceLabel)}
                      </span>
                      <strong className="block truncate text-[10px] text-[#111A18]">
                        {pickLocalized(previewLocale, content.meetOurFounder.experienceValue) ||
                          (isBn ? "অভিজ্ঞ চিকিৎসক" : "Lead Physician")}
                      </strong>
                    </div>
                    <div className="px-2 py-1.5">
                      <span className="block text-[8px] uppercase text-[#6B7A74]">
                        {pickLocalized(previewLocale, content.meetOurFounder.feeLabel)}
                      </span>
                      <strong className="block truncate text-[10px] text-[#111A18]">
                        {pickLocalized(previewLocale, content.meetOurFounder.feeValueOverride) ||
                          "From DB"}
                      </strong>
                    </div>
                    <div className="px-2 py-1.5">
                      <span className="block text-[8px] uppercase text-[#6B7A74]">
                        {pickLocalized(previewLocale, content.meetOurFounder.chamberLabel)}
                      </span>
                      <strong className="block truncate text-[10px] text-[#111A18]">
                        {pickLocalized(previewLocale, content.meetOurFounder.chamberValue) ||
                          branding.address}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="rounded-lg bg-[#0C2E28] px-2.5 py-1 text-[10px] font-semibold text-white">
                      {pickLocalized(previewLocale, content.meetOurFounder.primaryCtaLabel)}
                    </span>
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-[#0C2E28]">
                      {pickLocalized(previewLocale, content.meetOurFounder.whatsappCtaLabel)}
                    </span>
                    <span className="rounded-lg border border-[#C9C2B3] bg-white px-2.5 py-1 text-[10px] font-medium text-[#111A18]">
                      {pickLocalized(previewLocale, content.meetOurFounder.profileCtaLabel)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Founder Message */}
              {content.meetOurFounder.showFounderMessage ? (
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                    {pickLocalized(previewLocale, content.meetOurFounder.messageEyebrow)}
                  </span>
                  <strong className="mt-0.5 block text-xs font-bold text-[#111A18]">
                    {pickLocalized(previewLocale, content.meetOurFounder.messageTitle)}
                  </strong>
                  <p className="mt-1 line-clamp-3 text-[10.5px] leading-relaxed text-[#4F5E59]">
                    {pickLocalized(previewLocale, content.meetOurFounder.messageBody)}
                  </p>
                </div>
              ) : null}

              {/* Philosophy & Pillars */}
              {content.meetOurFounder.pillars.length > 0 ? (
                <div className="space-y-2 rounded-xl border border-[#E3DFD4] bg-white p-3.5">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                      {pickLocalized(previewLocale, content.meetOurFounder.philosophyEyebrow)}
                    </span>
                    <strong className="block text-sm font-bold text-[#111A18]">
                      {pickLocalized(previewLocale, content.meetOurFounder.philosophyTitle)}
                    </strong>
                  </div>
                  <div className={cn("grid gap-2", isMobile ? "grid-cols-1" : "grid-cols-2")}>
                    {content.meetOurFounder.pillars.map((pillar, idx) => (
                      <div
                        className="flex items-start gap-2 rounded-lg border border-[#E8E4DA] bg-[#FAF9F5] p-2.5"
                        key={idx}
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
                          <AboutFeatureIcon className="size-3.5" name={pillar.icon} />
                        </span>
                        <div className="min-w-0">
                          <strong className="block text-[11px] font-semibold text-[#111A18]">
                            {pickLocalized(previewLocale, pillar.title)}
                          </strong>
                          <span className="line-clamp-2 block text-[10px] text-[#5B6A65]">
                            {pickLocalized(previewLocale, pillar.description)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Schedule + Closing Card */}
              <div className={cn("grid gap-2.5", isMobile ? "grid-cols-1" : "grid-cols-2")}>
                {content.meetOurFounder.showScheduleSection ? (
                  <div className="rounded-xl border border-[#E3DFD4] bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[11px] font-bold text-[#111A18]">
                        {pickLocalized(previewLocale, content.meetOurFounder.scheduleTitle)}
                      </strong>
                      <span className="text-[9.5px] font-semibold text-emerald-700">
                        {pickLocalized(previewLocale, content.meetOurFounder.scheduleLinkLabel)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[9.5px] text-[#5B6A65]">
                      {pickLocalized(previewLocale, content.meetOurFounder.scheduleSubtitle)}
                    </p>
                  </div>
                ) : null}
                <div className="rounded-xl bg-emerald-950 p-3 text-white">
                  <span className="text-[8.5px] uppercase tracking-wider text-emerald-200">
                    {pickLocalized(previewLocale, content.meetOurFounder.closingBadge)}
                  </span>
                  <strong className="mt-0.5 block text-[11px] font-bold leading-snug">
                    {pickLocalized(previewLocale, content.meetOurFounder.closingTitle)}
                  </strong>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {pickLocalized(previewLocale, content.meetOurFounder.closingPrimaryLabel) ? (
                      <span className="rounded bg-white px-2 py-0.5 text-[9px] font-semibold text-emerald-950">
                        {pickLocalized(previewLocale, content.meetOurFounder.closingPrimaryLabel)}
                      </span>
                    ) : null}
                    {pickLocalized(previewLocale, content.meetOurFounder.closingSecondaryLabel) ? (
                      <span className="rounded border border-white/25 px-2 py-0.5 text-[9px] text-white">
                        {pickLocalized(previewLocale, content.meetOurFounder.closingSecondaryLabel)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* 13. Our Services Preview */}
          {activeTab === "ourServices" ? (
            <div className="space-y-4 bg-[#FAF9F5] p-4 sm:p-5">
              {/* Hero */}
              <div className="space-y-3 rounded-xl border border-slate-200/80 bg-gradient-to-b from-[#F3F8F6] to-white p-4">
                <div className="text-[9.5px] font-medium text-slate-500">
                  {isBn ? "হোম" : "Home"} /{" "}
                  <span className="font-semibold text-[#0C2E28]">
                    {pickLocalized(previewLocale, content.ourServices.menuLabel)}
                  </span>
                </div>
                <div className={cn("grid items-center gap-4", isMobile ? "grid-cols-1" : "grid-cols-12")}>
                  <div className={cn("space-y-2", isMobile ? "" : "col-span-7")}>
                    <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                      {pickLocalized(previewLocale, content.ourServices.heroEyebrow)}
                    </span>
                    <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-lg font-medium leading-tight text-[#10201C]">
                      {pickLocalized(previewLocale, content.ourServices.heroTitle)}
                    </h3>
                    <p className="text-[10.5px] leading-relaxed text-slate-600">
                      {pickLocalized(previewLocale, content.ourServices.heroDescription)}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {pickLocalized(previewLocale, content.ourServices.primaryCtaLabel) ? (
                        <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#0C2E28] px-3 text-[9.5px] font-semibold text-white">
                          {pickLocalized(previewLocale, content.ourServices.primaryCtaLabel)}
                          <ArrowRight className="size-3" />
                        </span>
                      ) : null}
                      {pickLocalized(previewLocale, content.ourServices.secondaryCtaLabel) ? (
                        <span className="inline-flex h-7 items-center rounded-lg border border-slate-300 bg-white px-3 text-[9.5px] font-semibold text-[#0C2E28]">
                          {pickLocalized(previewLocale, content.ourServices.secondaryCtaLabel)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className={cn(isMobile ? "" : "col-span-5")}>
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      <img
                        alt={pickLocalized(previewLocale, content.ourServices.heroImageAlt)}
                        className="aspect-[16/11] h-full w-full object-cover"
                        src={content.ourServices.heroImage || "/home-hero-clinic.jpg"}
                      />
                    </div>
                  </div>
                </div>

                {content.ourServices.stats.length > 0 ? (
                  <div className="grid grid-cols-2 divide-x divide-slate-200/80 border-t border-slate-200/80 pt-3 sm:grid-cols-4">
                    {content.ourServices.stats.map((s, idx) => (
                      <div className="px-2 first:pl-0" key={idx}>
                        <strong className="block font-[family-name:var(--font-editorial),Georgia,serif] text-base font-medium text-[#0C2E28]">
                          {s.value || "—"}
                        </strong>
                        <span className="block truncate text-[9px] text-slate-500">
                          {pickLocalized(previewLocale, s.label)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Services Cards */}
              <div className="space-y-2">
                <div>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                    {pickLocalized(previewLocale, content.ourServices.servicesEyebrow)}
                  </span>
                  <strong className="block font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium text-[#10201C]">
                    {pickLocalized(previewLocale, content.ourServices.servicesTitle)}
                  </strong>
                </div>
                <div className={cn("grid gap-2.5", isMobile ? "grid-cols-1" : "grid-cols-2")}>
                  {content.ourServices.services.map((svc, idx) => (
                    <div
                      className="rounded-xl border border-slate-200/80 bg-white p-3"
                      key={svc.id || idx}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-50 text-[#0C2E28]">
                          <AboutFeatureIcon className="size-3.5" name={svc.icon} />
                        </span>
                        <span className="rounded-full bg-[#FAFBF9] px-2 py-0.5 text-[8px] font-semibold uppercase text-slate-500">
                          {pickLocalized(previewLocale, svc.category)}
                        </span>
                      </div>
                      <strong className="mt-2 block text-[11.5px] font-bold text-[#10201C]">
                        {pickLocalized(previewLocale, svc.title)}
                      </strong>
                      <p className="mt-1 line-clamp-2 text-[9.5px] text-slate-600">
                        {pickLocalized(previewLocale, svc.description)}
                      </p>
                      {svc.highlights.length > 0 ? (
                        <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                          {svc.highlights.slice(0, 3).map((b, bi) => (
                            <li className="flex items-center gap-1.5 text-[9px] text-slate-600" key={bi}>
                              <Check className="size-2.5 shrink-0 text-[#0D9488]" />
                              <span className="truncate">{pickLocalized(previewLocale, b)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Closing CTA */}
              <div className="rounded-xl bg-gradient-to-br from-[#0C2E28] to-[#11483E] p-4 text-white">
                <span className="text-[8.5px] font-semibold uppercase tracking-wider text-teal-200">
                  {pickLocalized(previewLocale, content.ourServices.ctaEyebrow)}
                </span>
                <strong className="mt-0.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-sm font-medium">
                  {pickLocalized(previewLocale, content.ourServices.ctaTitle)}
                </strong>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
