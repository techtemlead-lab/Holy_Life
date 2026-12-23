/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, MessageCircle, Minus } from "lucide-react";
import {
  DEFAULT_SITE_CONTENT,
  pickLocalized,
  type SiteContentConfig,
} from "@/lib/cms/site-content";
import type { Locale } from "@/lib/i18n/config";

export function HomeFloatingConsult({
  locale,
  content,
}: {
  locale: Locale;
  content?: SiteContentConfig["floatingConsult"];
}) {
  const isBn = locale === "bn";
  const cfg = content ?? DEFAULT_SITE_CONTENT.floatingConsult;
  const [minimized, setMinimized] = useState(true);

  if (!cfg.enabled) return null;

  const pillLabel = pickLocalized(locale, cfg.pillLabel, isBn ? "ডাক্তার লাইভ" : "Consult Now");
  const headerLabel = pickLocalized(locale, cfg.headerLabel, isBn ? "লাইভ ডাক্তার" : "Live Doctors");
  const title = pickLocalized(locale, cfg.title, isBn ? "অনলাইন ও চেম্বার সেবা" : "Online & Chamber");
  const subtitle = pickLocalized(locale, cfg.subtitle, isBn ? "সাইন করা A4 প্রেসক্রিপশন" : "Instant booking & Rx");
  const ctaLabel = pickLocalized(locale, cfg.ctaLabel, isBn ? "বুক করুন" : "Book Now");
  const ctaHref = cfg.ctaHref || "/appointment";
  const imageSrc = cfg.image || "/home/service-doctor.jpg";

  if (minimized) {
    return (
      <div className="fixed bottom-5 left-5 z-40 hidden sm:block">
        <button
          aria-label={isBn ? "দ্রুত পরামর্শ উইজেট খুলুন" : "Open quick doctor consultation widget"}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-[#0EA5A4] bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-xl transition hover:scale-105"
          onClick={() => setMinimized(false)}
          type="button"
        >
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
          </span>
          <MessageCircle className="size-4 text-[#0D9488]" />
          <span>{pillLabel}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={isBn ? "দ্রুত ডাক্তার পরামর্শ" : "Quick doctor consultation"}
      className="fixed bottom-3 left-3 z-40 hidden w-[206px] overflow-hidden rounded-2xl border-2 border-[#12B8CC] bg-white shadow-xl shadow-cyan-950/15 sm:block dark:bg-card"
    >
      <div
        className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold text-white"
        style={{ background: "linear-gradient(90deg, #079BB1 0%, #12B8CC 100%)" }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-90" />
            <span className="relative inline-flex size-1.5 rounded-full bg-emerald-300" />
          </span>
          {headerLabel}
        </span>
        <button
          aria-label={isBn ? "ছোট করুন" : "Minimize"}
          className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/35"
          onClick={() => setMinimized(true)}
          type="button"
        >
          <Minus className="size-2.5" />
        </button>
      </div>

      <div className="flex items-center gap-2 p-2.5">
        <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-teal-100 bg-[#EDF9F4]">
          <img
            alt={title}
            className="absolute inset-0 h-full w-full object-cover object-top"
            src={imageSrc}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "62% 18%" }}
          />
        </div>
        <div className="min-w-0">
          <strong className="block truncate text-[11px] font-extrabold text-slate-900 dark:text-white">
            {title}
          </strong>
          <span className="block text-[10px] leading-tight text-slate-500">
            {subtitle}
          </span>
        </div>
      </div>

      <div className="px-2.5 pb-2.5">
        <Link
          className="inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg text-[11px] font-bold text-white! shadow-xs transition hover:opacity-95"
          href={ctaHref}
          style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="size-3" />
        </Link>
      </div>
    </aside>
  );
}
