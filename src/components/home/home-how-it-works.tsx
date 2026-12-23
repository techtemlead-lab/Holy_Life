"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import {
  DEFAULT_SITE_CONTENT,
  pickLocalized,
  type HowItWorksIconKey,
  type SiteContentConfig,
} from "@/lib/cms/site-content";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<HowItWorksIconKey, typeof Stethoscope> = {
  stethoscope: Stethoscope,
  calendar: CalendarCheck,
  "credit-card": CreditCard,
  "file-check": FileCheck2,
  dashboard: LayoutDashboard,
  shield: ShieldCheck,
};

export function HomeHowItWorks({
  locale,
  content,
  brandName,
}: {
  locale: Locale;
  content?: SiteContentConfig["howItWorksSection"];
  brandName?: string;
}) {
  const isBn = locale === "bn";
  const cfg = content ?? DEFAULT_SITE_CONTENT.howItWorksSection;
  const steps = cfg.steps.length > 0 ? cfg.steps : DEFAULT_SITE_CONTENT.howItWorksSection.steps;
  const [active, setActive] = useState(0);
  const current = steps[active % steps.length] ?? steps[0]!;
  const ActiveIcon = ICON_MAP[current.icon] ?? Stethoscope;
  const totalLabel = String(steps.length).padStart(2, "0");

  return (
    <section
      aria-labelledby="home-how-title"
      className="border-b border-[#E3DFD4] bg-white py-16 sm:py-24 dark:border-slate-800 dark:bg-background"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="mb-12 grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
              {pickLocalized(locale, cfg.kicker, isBn ? "ব্যবহারবিধি" : "Patient Journey")}
            </span>
            <h2
              className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[42px] sm:leading-[1.08] dark:text-[#F5F3EE]"
              id="home-how-title"
            >
              {pickLocalized(locale, cfg.title, isBn ? "হলি লাইফ কীভাবে কাজ করে" : "How Holy Life Works")}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#4F5E59] lg:col-span-5 dark:text-slate-300">
            {pickLocalized(locale, cfg.description)}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Hairline-Divided Numbered Steps */}
          <div className="divide-y divide-[#E3DFD4] border-y border-[#E3DFD4] lg:col-span-5 dark:divide-slate-800 dark:border-slate-800">
            {steps.map((step, idx) => {
              const isActive = idx === active % steps.length;
              return (
                <button
                  className={cn(
                    "group flex w-full cursor-pointer items-start gap-4 border-l-2 py-5 pl-4 pr-2 text-left transition-colors",
                    isActive
                      ? "border-l-[#0C2E28] bg-[#F7F5EF]/70 dark:border-l-teal-400 dark:bg-slate-900/50"
                      : "border-l-transparent hover:bg-[#F7F5EF]/40 dark:hover:bg-slate-900/30",
                  )}
                  key={step.num}
                  onClick={() => setActive(idx)}
                  type="button"
                >
                  <span
                    className={cn(
                      "pt-0.5 font-mono text-xs font-semibold tabular-nums",
                      isActive ? "text-[#0C2E28] dark:text-teal-300" : "text-[#8A948F]",
                    )}
                  >
                    {step.num}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3
                      className={cn(
                        "text-[15px] font-semibold transition-colors",
                        isActive
                          ? "text-[#0C2E28] dark:text-white"
                          : "text-[#3B4A45] group-hover:text-[#111A18] dark:text-slate-300",
                      )}
                    >
                      {pickLocalized(locale, step.title)}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5E6D68] dark:text-slate-400">
                      {pickLocalized(locale, step.body)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Architectural Clinical Workspace Preview */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E3DFD4] bg-[#F7F5EF] p-6 sm:p-9 dark:border-slate-800 dark:bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DED9CD] pb-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-[#111A18] dark:text-white">
                  <ActiveIcon className="size-4 text-[#0D9488]" />
                  <span>
                    {brandName
                      ? `${brandName} Portal`
                      : pickLocalized(locale, cfg.portalBadgeLabel, "Holy Life Portal")}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-medium text-[#5A6964] dark:text-slate-400">
                  {steps.length === 5 ? <>Step {current.num}/05</> : <>Step {current.num}/{totalLabel}</>}
                </span>
              </div>

              <div className="mt-7 space-y-6">
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                    {isBn ? "ধাপ বিবরণ" : "What happens here"}
                  </span>
                  <h3 className="home-editorial-serif font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                    {pickLocalized(locale, current.previewTitle)}
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-[#4F5E59] dark:text-slate-300">
                    {pickLocalized(locale, current.body)}
                  </p>
                </div>

                <ul className="divide-y divide-[#DED9CD] border-y border-[#DED9CD] dark:divide-slate-800 dark:border-slate-800">
                  {current.items.map((item, idx) => {
                    const label = pickLocalized(locale, item);
                    return (
                      <li
                        className="flex items-center gap-3 py-3.5 text-sm font-medium text-[#1C2A26] dark:text-slate-100"
                        key={`${current.num}-${idx}`}
                      >
                        <Check className="size-4 shrink-0 text-[#0D9488]" />
                        <span>{label}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#53625D] dark:text-slate-400">
                    <ShieldCheck className="size-4 text-[#0D9488]" />
                    {pickLocalized(locale, cfg.securityNote)}
                  </span>
                  <Link
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 text-xs font-semibold !text-white transition hover:bg-[#0B7E74]"
                    href={current.previewHref || "/appointment"}
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <span>{pickLocalized(locale, current.previewCta)}</span>
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
