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
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    num: "01",
    Icon: Stethoscope,
    enTitle: "Find Your Specialty & Doctor",
    bnTitle: "বিভাগ ও বিশেষজ্ঞ ডাক্তার খুঁজুন",
    enBody: "Browse verified specialists by department, experience, fee, and consultation availability.",
    bnBody: "বিভাগ, অভিজ্ঞতা, ফি এবং উপলব্ধ সময় দেখে পছন্দের ডাক্তার নির্বাচন করুন।",
    previewTitleEn: "Choose a Specialist",
    previewTitleBn: "ডাক্তার নির্বাচন করুন",
    previewHref: "/our-expertise",
    previewCtaEn: "Browse specialists",
    previewCtaBn: "ডাক্তার দেখুন",
    itemsEn: ["Cardiology & Preventive Heart Care", "Lifestyle & Metabolic Medicine", "Nutrition & Clinical Dietetics"],
    itemsBn: ["কার্ডিওলজি ও হৃদরোগ", "লাইফস্টাইল ও মেটাবলিক মেডিসিন", "পুষ্টি ও ডায়েট পরামর্শ"],
  },
  {
    num: "02",
    Icon: CalendarCheck,
    enTitle: "Pick Video Slot or Chamber Serial",
    bnTitle: "ভিডিও স্লট বা চেম্বার সিরিয়াল নিন",
    enBody: "Select an online video consultation time or reserve an in-clinic chamber serial number.",
    bnBody: "অনলাইন ভিডিও কলের সময় বেছে নিন অথবা সরাসরি চেম্বারের সিরিয়াল বুক করুন।",
    previewTitleEn: "Consultation Mode",
    previewTitleBn: "অ্যাপয়েন্টমেন্ট মাধ্যম",
    previewHref: "/appointment",
    previewCtaEn: "Book a slot",
    previewCtaBn: "স্লট বুক করুন",
    itemsEn: ["Online Video Consultation · Live slots", "In-Clinic Chamber · Auto serial #1, #2", "Instant doctor confirmation & link"],
    itemsBn: ["অনলাইন ভিডিও কল · লাইভ স্লট", "চেম্বার ভিজিট · অটো সিরিয়াল #১, #২", "ডাক্তার কনফার্মেশন ও মিটিং লিংক"],
  },
  {
    num: "03",
    Icon: CreditCard,
    enTitle: "Pay Securely Online",
    bnTitle: "নিরাপদ অনলাইন পেমেন্ট করুন",
    enBody: "Pay consultation fees, courses, or shop orders smoothly via bKash, SSLCommerz, or cards.",
    bnBody: "বিকাশ, এসএসএলকমার্জ বা কার্ডের মাধ্যমে নিরাপদে পেমেন্ট সম্পন্ন করুন।",
    previewTitleEn: "Unified Checkout",
    previewTitleBn: "নিরাপদ চেকআউট",
    previewHref: "/dashboard/payments",
    previewCtaEn: "Open payments hub",
    previewCtaBn: "পেমেন্ট হাব দেখুন",
    itemsEn: ["bKash Tokenized PGW", "SSLCommerz Cards, Nagad & Rocket", "Official 1-Page Printable Receipt"],
    itemsBn: ["বিকাশ অনলাইন পেমেন্ট", "এসএসএলকমার্জ কার্ড ও MFS", "১-পৃষ্ঠার অফিসিয়াল রিসিট"],
  },
  {
    num: "04",
    Icon: FileCheck2,
    enTitle: "Attend Call & Receive Signed Rx",
    bnTitle: "পরামর্শ নিন ও A4 প্রেসক্রিপশন পান",
    enBody: "Join your telemedicine link directly from the portal and download signed A4 prescriptions.",
    bnBody: "ড্যাশবোর্ড থেকে ভিডিও কলে যুক্ত হোন এবং সাইন করা A4 প্রেসক্রিপশন ডাউনলোড করুন।",
    previewTitleEn: "Signed A4 Prescription",
    previewTitleBn: "ডিজিটাল প্রেসক্রিপশন",
    previewHref: "/dashboard/healthcare/prescriptions",
    previewCtaEn: "View prescriptions",
    previewCtaBn: "প্রেসক্রিপশন দেখুন",
    itemsEn: ["Direct Zoom / Google Meet join link", "2-column signed A4 digital Rx PDF", "Dosage schedule & follow-up dates"],
    itemsBn: ["সরাসরি জুম / গুগল মিট লিংক", "২-কলাম সাইন করা A4 প্রেসক্রিপশন PDF", "ওষুধের নিয়ম ও ফলো-আপ তারিখ"],
  },
  {
    num: "05",
    Icon: LayoutDashboard,
    enTitle: "Track Health, Courses & Orders",
    bnTitle: "কোর্স, অর্ডার ও স্বাস্থ্য ট্র্যাক করুন",
    enBody: "Keep vitals history, verified course certificates, wellness plans, and shop orders together.",
    bnBody: "ভাইটালস রেকর্ড, কোর্স সার্টিফিকেট, ওয়েলনেস প্ল্যান ও শপ অর্ডার সবই এক পোর্টালে।",
    previewTitleEn: "One Unified Member Portal",
    previewTitleBn: "একীভূত মেম্বার পোর্টাল",
    previewHref: "/dashboard",
    previewCtaEn: "Open member portal",
    previewCtaBn: "ড্যাশবোর্ড খুলুন",
    itemsEn: ["Longitudinal vitals & visit history", "Course progress & HLC certificates", "Photo-backed orders & A4 invoices"],
    itemsBn: ["ভাইটালস ও ভিজিট হিস্ট্রি", "কোর্স ও যাচাইযোগ্য সনদ", "ছবিসহ অর্ডার ও A4 ইনভয়েস"],
  },
];

export function HomeHowItWorks({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const [active, setActive] = useState(0);
  const current = STEPS[active] ?? STEPS[0]!;
  const ActiveIcon = current.Icon;

  return (
    <section
      aria-labelledby="home-how-title"
      className="border-b border-[#E3DFD4] bg-white py-16 sm:py-24 dark:border-slate-800 dark:bg-background"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="mb-12 grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
              {isBn ? "ব্যবহারবিধি" : "Patient Journey"}
            </span>
            <h2
              className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[42px] sm:leading-[1.08] dark:text-[#F5F3EE]"
              id="home-how-title"
            >
              {isBn ? "হলি লাইফ কীভাবে কাজ করে" : "How Holy Life Works"}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#4F5E59] lg:col-span-5 dark:text-slate-300">
            {isBn
              ? "ডাক্তার বুকিং, নিরাপদ পেমেন্ট, সাইনড প্রেসক্রিপশন ও হেলথ শপ—সবকিছু সাজানো সহজ ৫টি ধাপে।"
              : "From finding the right specialist to receiving signed A4 prescriptions and tracking orders in five calm steps."}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Hairline-Divided Numbered Steps */}
          <div className="divide-y divide-[#E3DFD4] border-y border-[#E3DFD4] lg:col-span-5 dark:divide-slate-800 dark:border-slate-800">
            {STEPS.map((step, idx) => {
              const isActive = idx === active;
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
                      {isBn ? step.bnTitle : step.enTitle}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5E6D68] dark:text-slate-400">
                      {isBn ? step.bnBody : step.enBody}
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
                  <span>Holy Life Portal</span>
                </div>
                <span className="font-mono text-[11px] font-medium text-[#5A6964] dark:text-slate-400">
                  Step {current.num}/05
                </span>
              </div>

              <div className="mt-7 space-y-6">
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
                    {isBn ? "ধাপ বিবরণ" : "What happens here"}
                  </span>
                  <h3 className="home-editorial-serif font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                    {isBn ? current.previewTitleBn : current.previewTitleEn}
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-[#4F5E59] dark:text-slate-300">
                    {isBn ? current.bnBody : current.enBody}
                  </p>
                </div>

                <ul className="divide-y divide-[#DED9CD] border-y border-[#DED9CD] dark:divide-slate-800 dark:border-slate-800">
                  {(isBn ? current.itemsBn : current.itemsEn).map((label) => (
                    <li
                      className="flex items-center gap-3 py-3.5 text-sm font-medium text-[#1C2A26] dark:text-slate-100"
                      key={label}
                    >
                      <Check className="size-4 shrink-0 text-[#0D9488]" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#53625D] dark:text-slate-400">
                    <ShieldCheck className="size-4 text-[#0D9488]" />
                    {isBn ? "নিরাপদ ও অডিটকৃত ক্লিনিক্যাল সিস্টেম" : "Audited, private & mobile-ready workflow"}
                  </span>
                  <Link
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 text-xs font-semibold !text-white transition hover:bg-[#0B7E74]"
                    href={current.previewHref}
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <span>{isBn ? current.previewCtaBn : current.previewCtaEn}</span>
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
