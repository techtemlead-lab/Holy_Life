/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Video,
} from "lucide-react";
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
}: HomeHeroCarouselProps) {
  const isBn = locale === "bn";
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slideCount = 3;

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slideCount);

  const pillarTabs = [
    {
      index: 0,
      num: "01",
      label: isBn ? "চিকিৎসক পরামর্শ" : "Consultations",
      dotClass: "bg-[#0D9488]",
      activeClass:
        "border-teal-300/90 bg-teal-50/90 text-teal-950 shadow-xs dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-100",
    },
    {
      index: 1,
      num: "02",
      label: isBn ? "একাডেমি" : "Academy",
      dotClass: "bg-[#4F46E5]",
      activeClass:
        "border-indigo-300/90 bg-indigo-50/90 text-indigo-950 shadow-xs dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-100",
    },
    {
      index: 2,
      num: "03",
      label: isBn ? "হেলথস্টোর" : "HealthStore",
      dotClass: "bg-[#047857]",
      activeClass:
        "border-emerald-300/90 bg-emerald-50/90 text-emerald-950 shadow-xs dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-100",
    },
  ];

  return (
    <section
      aria-label={isBn ? "প্রধান প্রচার ব্যানার" : "Featured platform highlights"}
      className="bg-white pb-4 pt-4 sm:pt-5 dark:bg-background"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
        <div className="relative overflow-hidden rounded-[28px]">
          {/* Slide 1: Calm Editorial Clinical Consultations Hero */}
          <div
            aria-hidden={activeIndex !== 0}
            className={cn(
              "transition-opacity duration-500",
              activeIndex === 0
                ? "relative opacity-100"
                : "pointer-events-none absolute inset-0 opacity-0",
            )}
          >
            <div className="relative overflow-hidden rounded-[28px] border border-teal-900/10 bg-gradient-to-br from-[#F2FAF7] via-[#FFFFFF] to-[#EBF7F4] px-6 py-7 shadow-[0_18px_48px_-24px_rgba(15,61,56,0.18)] sm:px-10 sm:py-9 lg:px-14 lg:py-11 dark:border-teal-500/20 dark:from-[#0C1D1B] dark:via-[#0F2422] dark:to-[#112A27]">
              {/* Subtle ambient radial glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl dark:bg-teal-500/10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-emerald-200/25 blur-3xl dark:bg-emerald-500/10"
              />

              <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="space-y-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 py-1 text-[11.5px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
                        <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
                      </span>
                      {isBn ? "অনলাইন ও চেম্বার সেবা · লাইভ স্লট" : "Online & In-Clinic · Live Slots"}
                    </span>
                    {eyebrow ? (
                      <span className="hidden text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800/75 sm:inline-flex dark:text-teal-300/80">
                        {eyebrow}
                      </span>
                    ) : null}
                  </div>

                  <h1 className="text-balance text-3xl font-extrabold tracking-[-0.03em] text-slate-950 sm:text-4xl lg:text-[48px] lg:leading-[1.07] dark:text-white">
                    {title}
                  </h1>

                  <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15.5px] dark:text-slate-300">
                    {description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D9488] px-6 py-3.5 text-sm font-bold !text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B7E74]"
                      href={primaryHref}
                      style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                    >
                      <span>{primaryLabel}</span>
                      <ArrowRight className="size-4" />
                    </Link>
                    {secondaryLabel ? (
                      <Link
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white px-5 py-3.5 text-sm font-semibold !text-slate-800 shadow-2xs transition hover:border-teal-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:!text-slate-100"
                        href={secondaryHref}
                      >
                        <span>{secondaryLabel}</span>
                      </Link>
                    ) : null}
                  </div>

                  {/* Subtle Clinical Trust Strip */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-teal-900/10 pt-4 text-xs font-medium text-slate-600 dark:border-teal-400/15 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Stethoscope className="size-4 text-[#0D9488]" />
                      {isBn ? "যাচাইকৃত বিশেষজ্ঞ চিকিৎসক" : "Verified Specialists"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck2 className="size-4 text-[#0D9488]" />
                      {isBn ? "সাইন করা A4 প্রেসক্রিপশন" : "Signed A4 Digital Rx"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Video className="size-4 text-[#0D9488]" />
                      {isBn ? "ভিডিও ও চেম্বার স্লট" : "Video & Chamber Slots"}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative mx-auto max-w-md lg:max-w-none">
                    <div className="relative aspect-[4/3.25] w-full overflow-hidden rounded-[22px] bg-slate-100 shadow-xl shadow-teal-950/15 ring-1 ring-slate-900/5">
                      <img
                        alt={isBn ? "ডাক্তার ও রোগীর পরামর্শ" : "Doctor consulting a patient at Holy Life"}
                        className="absolute inset-0 h-full w-full object-cover object-center"
                        decoding="async"
                        loading="eager"
                        src="/home-hero-clinic.jpg"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/50 via-slate-950/15 to-transparent"
                      />

                      <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-slate-900 shadow-sm backdrop-blur-md">
                        <span className="size-2 rounded-full bg-emerald-500" />
                        {isBn ? "ভিডিও ও ইন-ক্লিনিক কেয়ার" : "Video & In-Clinic Care"}
                      </span>

                      <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-3 rounded-2xl border border-white/75 bg-white/92 px-3.5 py-2.5 shadow-lg backdrop-blur-md">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
                            <ShieldCheck className="size-4.5" />
                          </span>
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-bold text-slate-950">
                              {isBn ? "সাইন করা A4 ডিজিটাল প্রেসক্রিপশন" : "Signed A4 Digital Rx"}
                            </strong>
                            <span className="block truncate text-[10.5px] text-slate-600">
                              {isBn ? "বিকাশ, নগদ ও SSLCommerz সাপোর্ট" : "bKash, Nagad & SSLCommerz Ready"}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {isBn ? "যাচাইকৃত" : "Verified"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slide 2: Calm Lavender-Indigo Academy Hero */}
          <div
            aria-hidden={activeIndex !== 1}
            className={cn(
              "transition-opacity duration-500",
              activeIndex === 1
                ? "relative opacity-100"
                : "pointer-events-none absolute inset-0 opacity-0",
            )}
          >
            <div className="relative overflow-hidden rounded-[28px] border border-indigo-900/10 bg-gradient-to-br from-[#F6F4FD] via-[#FFFFFF] to-[#F0ECFB] px-6 py-7 shadow-[0_18px_48px_-24px_rgba(49,46,129,0.16)] sm:px-10 sm:py-9 lg:px-14 lg:py-11 dark:border-indigo-500/20 dark:from-[#161329] dark:via-[#18152E] dark:to-[#1D1938]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-300/20 blur-3xl dark:bg-indigo-500/10"
              />

              <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="space-y-5 lg:col-span-7">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50 px-3.5 py-1 text-[11.5px] font-semibold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
                    <Sparkles className="size-3.5 text-indigo-600" />
                    {isBn ? "ফ্রি প্রিভিউ লেসন ও ডিজিটাল সনদ" : "Free Preview Lessons & Certificates"}
                  </span>

                  <h2 className="text-balance text-3xl font-extrabold tracking-[-0.03em] text-slate-950 sm:text-4xl lg:text-[46px] lg:leading-[1.08] dark:text-white">
                    {isBn
                      ? "স্বাস্থ্য, পুষ্টি ও ফিটনেস শিখুন যাচাইযোগ্য সার্টিফিকেটসহ"
                      : "Learn Practical Health, Nutrition & Fitness with Verifiable Certificates"}
                  </h2>

                  <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15.5px] dark:text-slate-300">
                    {isBn
                      ? "বিশেষজ্ঞদের তৈরি ভিডিও মডিউল, কুইজ, অ্যাসাইনমেন্ট এবং পাবলিকলি যাচাইযোগ্য ডিজিটাল সনদ এক পোর্টালেই।"
                      : "Structured video modules, interactive MCQ quizzes, free preview lessons, and publicly verifiable A4 certificates."}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4F46E5] px-6 py-3.5 text-sm font-bold !text-white shadow-lg shadow-indigo-950/15 transition hover:bg-[#4338CA]"
                      href="/courses"
                      style={{ color: "#ffffff", backgroundColor: "#4F46E5" }}
                    >
                      <span>{isBn ? "কোর্সসমূহ দেখুন" : "Explore Courses"}</span>
                      <ArrowRight className="size-4" />
                    </Link>
                    <Link
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white px-5 py-3.5 text-sm font-semibold !text-slate-800 shadow-2xs transition hover:border-indigo-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:!text-slate-100"
                      href="/verify-certificate"
                    >
                      <Award className="size-4 text-indigo-600" />
                      <span>{isBn ? "সার্টিফিকেট যাচাই" : "Verify Certificate"}</span>
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-indigo-900/10 pt-4 text-xs font-medium text-slate-600 dark:border-indigo-400/15 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-indigo-600" />
                      {isBn ? "ফ্রি প্রিভিউ ভিডিও" : "Free preview videos"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-indigo-600" />
                      {isBn ? "মডিউলভিত্তিক কুইজ" : "MCQ quizzes & tracking"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-indigo-600" />
                      {isBn ? "যাচাইযোগ্য A4 সনদ" : "Verifiable A4 certificate"}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative mx-auto max-w-md lg:max-w-none">
                    <div className="relative aspect-[4/3.25] w-full overflow-hidden rounded-[22px] bg-indigo-50 shadow-xl shadow-indigo-950/15 ring-1 ring-slate-900/5">
                      <img
                        alt={isBn ? "হলি লাইফ একাডেমি কোর্স" : "Holy Life Academy instructor"}
                        className="absolute inset-0 h-full w-full object-cover object-top"
                        decoding="async"
                        loading="lazy"
                        src="/home/service-courses.jpg"
                        style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 15%" }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/50 via-slate-950/15 to-transparent"
                      />
                      <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-3 rounded-2xl border border-white/75 bg-white/92 px-3.5 py-2.5 shadow-lg backdrop-blur-md">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <GraduationCap className="size-4.5" />
                          </span>
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-bold text-slate-950">
                              {isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy"}
                            </strong>
                            <span className="block truncate text-[10.5px] text-slate-600">
                              {isBn ? "ধাপে ধাপে শেখার ও সনদের ব্যবস্থা" : "Guided modules & instant certificates"}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          {isBn ? "ফ্রি + পেইড" : "Free + Paid"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slide 3: Calm Sage-Emerald HealthStore Hero */}
          <div
            aria-hidden={activeIndex !== 2}
            className={cn(
              "transition-opacity duration-500",
              activeIndex === 2
                ? "relative opacity-100"
                : "pointer-events-none absolute inset-0 opacity-0",
            )}
          >
            <div className="relative overflow-hidden rounded-[28px] border border-emerald-900/10 bg-gradient-to-br from-[#F1FAF4] via-[#FFFFFF] to-[#EAF6EE] px-6 py-7 shadow-[0_18px_48px_-24px_rgba(6,95,70,0.16)] sm:px-10 sm:py-9 lg:px-14 lg:py-11 dark:border-emerald-500/20 dark:from-[#0C1E17] dark:via-[#0F261D] dark:to-[#122D22]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-300/20 blur-3xl dark:bg-emerald-500/10"
              />

              <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="space-y-5 lg:col-span-7">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 py-1 text-[11.5px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                    <ShieldCheck className="size-3.5 text-emerald-700" />
                    {isBn ? "স্টক ভেরিফায়েড · ১-পৃষ্ঠার ইনভয়েস" : "Stock Verified · 1-Page Invoices"}
                  </span>

                  <h2 className="text-balance text-3xl font-extrabold tracking-[-0.03em] text-slate-950 sm:text-4xl lg:text-[46px] lg:leading-[1.08] dark:text-white">
                    {isBn
                      ? "বিশ্বস্ত দৈনন্দিন সাপ্লিমেন্ট ও সুস্থতার প্রয়োজনীয় পণ্য"
                      : "Trusted Daily Supplements & Wellness Essentials"}
                  </h2>

                  <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15.5px] dark:text-slate-300">
                    {isBn
                      ? "সহজ চেকআউট, বিকাশ ও কার্ড পেমেন্ট এবং সরাসরি মেম্বার ড্যাশবোর্ডে ছবিসহ অর্ডার ও ইনভয়েস ট্র্যাকিং।"
                      : "Fast checkout with bKash & SSLCommerz plus photo-backed order tracking and printable 1-page A4 invoices."}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#047857] px-6 py-3.5 text-sm font-bold !text-white shadow-lg shadow-emerald-950/15 transition hover:bg-[#065F46]"
                      href="/shop"
                      style={{ color: "#ffffff", backgroundColor: "#047857" }}
                    >
                      <span>{isBn ? "শপ ব্রাউজ করুন" : "Browse Shop"}</span>
                      <ArrowRight className="size-4" />
                    </Link>
                    <Link
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white px-5 py-3.5 text-sm font-semibold !text-slate-800 shadow-2xs transition hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:!text-slate-100"
                      href="/appointment"
                    >
                      <Stethoscope className="size-4 text-emerald-700" />
                      <span>{isBn ? "ডাক্তারের পরামর্শ নিন" : "Consult a Doctor"}</span>
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-emerald-900/10 pt-4 text-xs font-medium text-slate-600 dark:border-emerald-400/15 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-emerald-700" />
                      {isBn ? "স্টক ভেরিফায়েড পণ্য" : "Stock verified products"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-emerald-700" />
                      {isBn ? "বিকাশ, নগদ ও কার্ড" : "Instant bKash & card"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-emerald-700" />
                      {isBn ? "১-পৃষ্ঠার A4 ইনভয়েস" : "1-page A4 invoice"}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative mx-auto max-w-md lg:max-w-none">
                    <div className="relative aspect-[4/3.25] w-full overflow-hidden rounded-[22px] bg-emerald-50 shadow-xl shadow-emerald-950/15 ring-1 ring-slate-900/5">
                      <img
                        alt={isBn ? "হলি লাইফ হেলথস্টোর পণ্য" : "Holy Life HealthStore supplements"}
                        className="absolute inset-0 h-full w-full object-cover object-center"
                        decoding="async"
                        loading="lazy"
                        src="/home/service-shop.jpg"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/50 via-slate-950/15 to-transparent"
                      />
                      <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-3 rounded-2xl border border-white/75 bg-white/92 px-3.5 py-2.5 shadow-lg backdrop-blur-md">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                            <ShoppingBag className="size-4.5" />
                          </span>
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-bold text-slate-950">
                              {isBn ? "হলি লাইফ হেলথস্টোর" : "Holy Life HealthStore"}
                            </strong>
                            <span className="block truncate text-[10.5px] text-slate-600">
                              {isBn ? "ছবিসহ লাইভ অর্ডার ও ইনভয়েস ট্র্যাকিং" : "Photo-backed tracking & A4 receipts"}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {isBn ? "মান যাচাইকৃত" : "Quality"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Integrated Pillar Switcher & Navigation Bar */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-1">
          <div
            aria-label={isBn ? "হিরো সেকশন পিলার" : "Hero pillars"}
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
          >
            {pillarTabs.map((tab) => {
              const active = activeIndex === tab.index;
              return (
                <button
                  aria-selected={active}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? tab.activeClass
                      : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800",
                  )}
                  key={tab.num}
                  onClick={() => setActiveIndex(tab.index)}
                  role="tab"
                  type="button"
                >
                  <span
                    className={cn(
                      "size-2 rounded-full transition-opacity",
                      tab.dotClass,
                      active ? "opacity-100" : "opacity-35",
                    )}
                  />
                  <span className="font-mono text-[10.5px] opacity-70">{tab.num}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              aria-label={isBn ? "আগের ব্যানার" : "Previous banner"}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:border-teal-300 hover:text-[#0D9488] dark:border-slate-700 dark:bg-card dark:text-slate-300"
              onClick={goPrev}
              type="button"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              aria-label={isBn ? "পরের ব্যানার" : "Next banner"}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:border-teal-300 hover:text-[#0D9488] dark:border-slate-700 dark:bg-card dark:text-slate-300"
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
