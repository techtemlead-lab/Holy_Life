/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { HeroSlideItem } from "@/lib/cms/site-content";
import { pickLocalized } from "@/lib/cms/site-content";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type HomeHeroCarouselProps = {
  locale: Locale;
  eyebrow: string;
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  slides?: HeroSlideItem[];
};

export function HomeHeroCarousel({
  locale,
  eyebrow,
  title,
  description,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
  slides: customSlides,
}: HomeHeroCarouselProps) {
  const isBn = locale === "bn";
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const defaultSlides = [
    {
      num: "01",
      tabLabel: isBn ? "চিকিৎসক পরামর্শ" : "Consultations",
      kicker: isBn
        ? "অনলাইন ও ইন-ক্লিনিক · রংপুর ও সারাদেশ"
        : eyebrow || "Online & In-Clinic · Rangpur & Nationwide",
      badgeText: isBn ? "Online & In-Clinic" : "Online & In-Clinic",
      heading: title,
      lead: description,
      primaryText: primaryLabel,
      primaryLink: primaryHref,
      secondaryText: secondaryLabel,
      secondaryLink: secondaryHref,
      image: "/home-hero-clinic.jpg",
      imageAlt: isBn ? "ডাক্তার ও রোগীর পরামর্শ" : "Doctor consulting a patient at Holy Life",
      imagePosition: "center center",
      caption: isBn
        ? "ভিডিও ও চেম্বার পরামর্শ · সাইন করা A4 ডিজিটাল প্রেসক্রিপশন"
        : "Video & Chamber Consultations · Signed A4 Digital Rx",
      facts: isBn
        ? [
            { title: "বিশেষজ্ঞ টিম", desc: "যাচাইকৃত চিকিৎসক" },
            { title: "A4 প্রেসক্রিপশন", desc: "ডিজিটাল ও প্রিন্টযোগ্য" },
            { title: "ভিডিও ও চেম্বার", desc: "তাৎক্ষণিক স্লট বুকিং" },
          ]
        : [
            { title: "Verified Specialists", desc: "Doctor-led clinical care" },
            { title: "Signed A4 Digital Rx", desc: "Instant PDF & print view" },
            { title: "Video & Chamber", desc: "Online slots or serials" },
          ],
    },
    {
      num: "02",
      tabLabel: isBn ? "একাডেমি" : "Academy",
      kicker: isBn ? "হলি লাইফ একাডেমি · ফ্রি প্রিভিউ ও সনদ" : "Holy Life Academy · Guided Health Education",
      badgeText: isBn ? "Free Previews" : "Free Previews",
      heading: isBn
        ? "স্বাস্থ্য, পুষ্টি ও ফিটনেস শিখুন যাচাইযোগ্য সনদসহ"
        : "Structured Health, Nutrition & Fitness with Verified Certificates",
      lead: isBn
        ? "অভিজ্ঞ চিকিৎসকদের তৈরি ভিডিও মডিউল, MCQ কুইজ এবং পাবলিকলি যাচাইযোগ্য A4 ডিজিটাল সার্টিফিকেট এক পোর্টালেই।"
        : "Doctor-designed video modules, module-end MCQ quizzes, free preview lessons, and publicly verifiable A4 certificates.",
      primaryText: isBn ? "কোর্সসমূহ দেখুন" : "Explore Courses",
      primaryLink: "/courses",
      secondaryText: isBn ? "সার্টিফিকেট যাচাই" : "Verify Certificate",
      secondaryLink: "/verify-certificate",
      image: "/home/service-courses.jpg",
      imageAlt: isBn ? "হলি লাইফ একাডেমি ইনস্ট্রাক্টর" : "Holy Life Academy nutrition instructor",
      imagePosition: "50% 15%",
      caption: isBn
        ? "ফ্রি প্রিভিউ লেসন · মডিউলভিত্তিক কুইজ ও যাচাইযোগ্য A4 সনদ"
        : "Free Preview Lessons · MCQ Quizzes & Verifiable A4 Certificate",
      facts: isBn
        ? [
            { title: "ফ্রি প্রিভিউ", desc: "ভর্তির আগেই দেখুন" },
            { title: "কুইজ ও অগ্রগতি", desc: "মডিউলভিত্তিক মূল্যায়ন" },
            { title: "পাবলিক ভেরিফিকেশন", desc: "ইউনিক HLC সনদ কোড" },
          ]
        : [
            { title: "Free Preview Lessons", desc: "Watch before enrolling" },
            { title: "Structured Modules", desc: "Video, quizzes & progress" },
            { title: "Verified Certificates", desc: "Public HLC code lookup" },
          ],
    },
    {
      num: "03",
      tabLabel: isBn ? "হেলথস্টোর" : "HealthStore",
      kicker: isBn ? "হলি লাইফ হেলথস্টোর · স্টক ভেরিফায়েড" : "Holy Life HealthStore · Curated Essentials",
      badgeText: isBn ? "Stock Verified" : "Stock Verified",
      heading: isBn
        ? "দৈনন্দিন সুস্থতার জন্য যাচাইকৃত সাপ্লিমেন্ট ও স্বাস্থ্যপণ্য"
        : "Curated Daily Supplements & Verified Wellness Essentials",
      lead: isBn
        ? "নিয়ন্ত্রিত স্টক, বিকাশ ও কার্ডে নিরাপদ চেকআউট এবং ড্যাশবোর্ডে ছবিসহ ১-পৃষ্ঠার অফিসিয়াল A4 ইনভয়েস।"
        : "Quality-checked daily essentials with instant bKash and SSLCommerz checkout, photo-backed tracking, and 1-page A4 invoices.",
      primaryText: isBn ? "শপ ব্রাউজ করুন" : "Browse HealthStore",
      primaryLink: "/shop",
      secondaryText: isBn ? "ডাক্তারের পরামর্শ" : "Consult a Doctor",
      secondaryLink: "/appointment",
      image: "/home/service-shop.jpg",
      imageAlt: isBn ? "হলি লাইফ হেলথস্টোর সাপ্লিমেন্ট" : "Curated supplements at Holy Life HealthStore",
      imagePosition: "center center",
      caption: isBn
        ? "ভেরিফায়েড স্টক · বিকাশ ও কার্ড পেমেন্ট · ১-পৃষ্ঠার A4 ইনভয়েস"
        : "Audited Inventory · Instant bKash & Card · 1-Page A4 Invoice",
      facts: isBn
        ? [
            { title: "স্টক ভেরিফায়েড", desc: "মান নিয়ন্ত্রিত ইনভেন্টরি" },
            { title: "তাৎক্ষণিক পেমেন্ট", desc: "বিকাশ, নগদ ও কার্ড" },
            { title: "১-পৃষ্ঠার ইনভয়েস", desc: "ছবিসহ অর্ডার ট্র্যাকিং" },
          ]
        : [
            { title: "Audited Inventory", desc: "Real-time stock control" },
            { title: "Instant Checkout", desc: "bKash, Nagad & cards" },
            { title: "1-Page A4 Invoices", desc: "Photo-backed order trail" },
          ],
    },
  ];

  const slides =
    customSlides && customSlides.length > 0
      ? customSlides.map((slide) => ({
          num: slide.num,
          tabLabel: pickLocalized(locale, slide.tabLabel),
          kicker: pickLocalized(locale, slide.kicker),
          badgeText: pickLocalized(locale, slide.badgeText),
          heading: pickLocalized(locale, slide.heading, title),
          lead: pickLocalized(locale, slide.lead, description),
          primaryText: pickLocalized(locale, slide.primaryText, primaryLabel),
          primaryLink: slide.primaryLink || primaryHref,
          secondaryText: pickLocalized(locale, slide.secondaryText),
          secondaryLink: slide.secondaryLink || secondaryHref,
          image: slide.image || "/home-hero-clinic.jpg",
          imageAlt: pickLocalized(locale, slide.imageAlt),
          imagePosition: slide.imagePosition || "center center",
          caption: pickLocalized(locale, slide.caption),
          facts: slide.facts.map((fact) => ({
            title: pickLocalized(locale, fact.title),
            desc: pickLocalized(locale, fact.desc),
          })),
        }))
      : defaultSlides;

  const slideCount = Math.max(1, slides.length);
  const safeActiveIndex = activeIndex % slideCount;

  useEffect(() => {
    if (paused || slideCount <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [paused, slideCount]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slideCount);

  return (
    <section
      aria-label={isBn ? "প্রধান প্রচার ব্যানার" : "Featured platform highlights"}
      className="border-b border-[#E3DFD4] bg-[#F7F5EF] dark:border-slate-800 dark:bg-[#0D1614]"
      data-accent-token="#0D9488"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="relative">
          {slides.map((slide, idx) => {
            const isActive = safeActiveIndex === idx;
            return (
              <div
                aria-hidden={!isActive}
                className={cn(
                  "transition-opacity duration-500",
                  isActive
                    ? "relative opacity-100"
                    : "pointer-events-none absolute inset-0 opacity-0",
                )}
                key={slide.num}
              >
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                  {/* Editorial Copy Column */}
                  <div className="space-y-6 lg:col-span-6">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-block h-px w-7 bg-[#0C2E28] dark:bg-teal-400"
                      />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0C2E28]/80 dark:text-teal-300/90">
                        {slide.kicker}
                      </span>
                    </div>

                    {idx === 0 ? (
                      <h1 className="font-[family-name:var(--font-editorial),Georgia,serif] text-[38px] font-medium leading-[1.04] tracking-[-0.025em] text-[#111A18] sm:text-[48px] lg:text-[58px] dark:text-[#F5F3EE]">
                        {slide.heading}
                      </h1>
                    ) : (
                      <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-[36px] font-medium leading-[1.05] tracking-[-0.025em] text-[#111A18] sm:text-[46px] lg:text-[54px] dark:text-[#F5F3EE]">
                        {slide.heading}
                      </h2>
                    )}

                    <p className="max-w-lg text-[15px] leading-[1.65] text-[#43524E] sm:text-base dark:text-slate-300">
                      {slide.lead}
                    </p>

                    <div className="flex flex-wrap items-center gap-5 pt-1">
                      <Link
                        className="inline-flex h-12 items-center justify-center gap-2.5 rounded-lg bg-[#0C2E28] px-6 text-sm font-semibold !text-white transition hover:bg-[#13423A]"
                        href={slide.primaryLink}
                        style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
                      >
                        <span>{slide.primaryText}</span>
                        <ArrowRight className="size-4" />
                      </Link>
                      {slide.secondaryText ? (
                        <Link
                          className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/40 pb-0.5 text-sm font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                          href={slide.secondaryLink}
                        >
                          <span>{slide.secondaryText}</span>
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      ) : null}
                    </div>

                    {/* Hairline 3-Column Clinical Proof Strip */}
                    <div className="grid grid-cols-1 gap-4 border-t border-[#DED9CD] pt-6 sm:grid-cols-3 sm:gap-5 dark:border-slate-800">
                      {slide.facts.map((fact) => (
                        <div key={fact.title}>
                          <strong className="block text-[13px] font-semibold text-[#111A18] dark:text-white">
                            {fact.title}
                          </strong>
                          <span className="mt-0.5 block text-xs text-[#5A6964] dark:text-slate-400">
                            {fact.desc}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clean Unobstructed Photograph + Editorial Caption */}
                  <div className="lg:col-span-6">
                    <figure className="m-0">
                      <div className="relative aspect-[16/11] w-full overflow-hidden rounded-xl bg-[#EAE6DC] shadow-[0_24px_60px_-32px_rgba(12,46,40,0.3)] dark:bg-slate-900">
                        <img
                          alt={slide.imageAlt}
                          className="absolute inset-0 h-full w-full object-cover"
                          decoding="async"
                          loading={idx === 0 ? "eager" : "lazy"}
                          src={slide.image}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            objectPosition: slide.imagePosition,
                          }}
                        />
                      </div>
                      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#586762] dark:text-slate-400">
                        <span className="font-mono text-[11px] font-medium tracking-wide text-[#0C2E28] dark:text-teal-300">
                          {slide.num} / 03 · {slide.badgeText}
                        </span>
                        <span>{slide.caption}</span>
                      </figcaption>
                    </figure>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Hairline Index Switcher Bar */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#DED9CD] pt-5 dark:border-slate-800">
          <div
            aria-label={isBn ? "হিরো সেকশন পিলার" : "Hero pillars"}
            className="flex flex-wrap items-center gap-6 sm:gap-8"
            role="tablist"
          >
            {slides.map((slide, idx) => {
              const active = safeActiveIndex === idx;
              return (
                <button
                  aria-selected={active}
                  className={cn(
                    "cursor-pointer border-b-2 pb-1.5 text-xs font-semibold transition-colors sm:text-[13px]",
                    active
                      ? "border-[#0C2E28] text-[#0C2E28] dark:border-teal-400 dark:text-teal-200"
                      : "border-transparent text-[#6A7873] hover:text-[#111A18] dark:text-slate-400 dark:hover:text-white",
                  )}
                  key={slide.num}
                  onClick={() => setActiveIndex(idx)}
                  role="tab"
                  type="button"
                >
                  <span className="mr-2 font-mono text-[11px] opacity-70">{slide.num}</span>
                  <span>{slide.tabLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              aria-label={isBn ? "আগের ব্যানার" : "Previous banner"}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-[#D4CFC2] bg-transparent text-[#1C2A26] transition hover:border-[#0C2E28] hover:bg-[#0C2E28] hover:text-white dark:border-slate-700 dark:text-slate-200 dark:hover:border-teal-400"
              onClick={goPrev}
              type="button"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              aria-label={isBn ? "পরের ব্যানার" : "Next banner"}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-[#D4CFC2] bg-transparent text-[#1C2A26] transition hover:border-[#0C2E28] hover:bg-[#0C2E28] hover:text-white dark:border-slate-700 dark:text-slate-200 dark:hover:border-teal-400"
              onClick={goNext}
              type="button"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
