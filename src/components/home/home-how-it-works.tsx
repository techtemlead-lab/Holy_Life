"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
  Video,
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
    itemsEn: ["Cardiology & Heart Care", "Lifestyle & Metabolic Medicine", "Nutrition & Dietetics"],
    itemsBn: ["কার্ডিওলজি ও হৃদরোগ", "লাইফস্টাইল ও মেটাবলিক মেডিসিন", "পুষ্টি ও ডায়েট পরামর্শ"],
    accent: "bg-teal-50 border-teal-200 text-[#0D9488] dark:bg-teal-950/60 dark:border-teal-800 dark:text-teal-300",
  },
  {
    num: "02",
    Icon: CalendarCheck,
    enTitle: "Pick Video Slot or Chamber Serial",
    bnTitle: "ভিডিও স্লট বা চেম্বার সিরিয়াল নিন",
    enBody: "Select Online Video consultation time or book an In-Clinic chamber serial number instantly.",
    bnBody: "অনলাইন ভিডিও কলের সময় বেছে নিন অথবা সরাসরি চেম্বারের সিরিয়াল বুক করুন।",
    previewTitleEn: "Appointment Mode",
    previewTitleBn: "অ্যাপয়েন্টমেন্ট মাধ্যম",
    previewHref: "/appointment",
    previewCtaEn: "Book a slot",
    previewCtaBn: "স্লট বুক করুন",
    itemsEn: ["Online Video · 11:30 AM", "Online Video · 04:00 PM", "In-Clinic Chamber · Serial #1"],
    itemsBn: ["অনলাইন ভিডিও · ১১:৩০ AM", "অনলাইন ভিডিও · ০৪:০০ PM", "চেম্বার ভিজিট · সিরিয়াল #১"],
    accent: "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300",
  },
  {
    num: "03",
    Icon: CreditCard,
    enTitle: "Pay Securely Online",
    bnTitle: "নিরাপদ অনলাইন পেমেন্ট করুন",
    enBody: "Pay consultation fees, courses, or shop orders smoothly via bKash, SSLCommerz, or cards.",
    bnBody: "বিকাশ, এসএসএলকমার্জ বা কার্ডের মাধ্যমে নিরাপদে পেমেন্ট সম্পন্ন করুন।",
    previewTitleEn: "Instant Checkout",
    previewTitleBn: "নিরাপদ চেকআউট",
    previewHref: "/dashboard/payments",
    previewCtaEn: "View payments hub",
    previewCtaBn: "পেমেন্ট হাব দেখুন",
    itemsEn: ["bKash Tokenized PGW", "SSLCommerz Cards & MFS", "Official 1-Page Invoice"],
    itemsBn: ["বিকাশ অনলাইন পেমেন্ট", "এসএসএলকমার্জ কার্ড ও MFS", "১-পৃষ্ঠার অফিসিয়াল ইনভয়েস"],
    accent: "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300",
  },
  {
    num: "04",
    Icon: FileCheck2,
    enTitle: "Join Call & Download Signed Rx",
    bnTitle: "পরামর্শ নিন ও A4 প্রেসক্রিপশন পান",
    enBody: "Attend your telemedicine link from the dashboard and download signed A4 prescriptions.",
    bnBody: "ড্যাশবোর্ড থেকে ভিডিও কলে যুক্ত হোন এবং সাইন করা A4 প্রেসক্রিপশন ডাউনলোড করুন।",
    previewTitleEn: "Digital Prescription",
    previewTitleBn: "ডিজিটাল প্রেসক্রিপশন",
    previewHref: "/dashboard/healthcare/prescriptions",
    previewCtaEn: "Member prescriptions",
    previewCtaBn: "প্রেসক্রিপশন দেখুন",
    itemsEn: ["Live Zoom / Meet Join Link", "Signed A4 Prescription PDF", "Dosage & Follow-Up Notes"],
    itemsBn: ["লাইভ জুম / মিট জয়েন লিংক", "সাইন করা A4 প্রেসক্রিপশন PDF", "ওষুধের নিয়ম ও ফলো-আপ নোট"],
    accent: "bg-sky-50 border-sky-200 text-sky-700 dark:bg-sky-950/60 dark:border-sky-800 dark:text-sky-300",
  },
  {
    num: "05",
    Icon: LayoutDashboard,
    enTitle: "Track Courses, Orders & Health",
    bnTitle: "কোর্স, অর্ডার ও স্বাস্থ্য ট্র্যাক করুন",
    enBody: "Keep vitals logs, course certificates, wellness programs, and shop orders in one portal.",
    bnBody: "ভাইটালস রেকর্ড, কোর্স সার্টিফিকেট, ওয়েলনেস প্ল্যান ও শপ অর্ডার সবই এক পোর্টালে।",
    previewTitleEn: "All-in-One Member Portal",
    previewTitleBn: "একীভূত মেম্বার পোর্টাল",
    previewHref: "/dashboard",
    previewCtaEn: "Open dashboard",
    previewCtaBn: "ড্যাশবোর্ড খুলুন",
    itemsEn: ["Vitals & Visit Timeline", "Courses & Verified Certificates", "Shop Orders & Refunds"],
    itemsBn: ["ভাইটালস ও ভিজিট হিস্ট্রি", "কোর্স ও যাচাইযোগ্য সনদ", "শপ অর্ডার ও ইনভয়েস"],
    accent: "bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-950/60 dark:border-teal-800 dark:text-teal-300",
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
      className="border-y border-teal-900/10 bg-[#F3F8F7] py-14 sm:py-20 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-teal-200/90 bg-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0F766E] shadow-2xs dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300">
            {isBn ? "ব্যবহারবিধি" : "Step-by-Step Guide"}
          </span>
          <h2
            className="mt-3 text-2xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-[32px] dark:text-white"
            id="home-how-title"
          >
            {isBn ? "হলি লাইফ কীভাবে কাজ করে" : "How Holy Life Works"}
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-300">
            {isBn
              ? "ডাক্তার বুকিং, নিরাপদ পেমেন্ট, কোর্স ও হেলথ শপ—সবকিছু সহজ ৫ ধাপে।"
              : "Guidelines for booking care, downloading prescriptions, learning, and ordering effortlessly."}
          </p>
        </div>

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Interactive Device / Portal Preview */}
          <div className="flex justify-center lg:col-span-5">
            <div className="w-full max-w-[368px] overflow-hidden rounded-[28px] border-[5px] border-slate-900 bg-white shadow-2xl shadow-teal-950/15 dark:border-slate-700 dark:bg-slate-950">
              {/* Simulated Top Status Bar */}
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Holy Life Portal
                  </span>
                </div>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0F766E] dark:bg-teal-950/70 dark:text-teal-300">
                  Step {current.num}/05
                </span>
              </div>

              {/* Dynamic Screen Body */}
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border",
                      current.accent,
                    )}
                  >
                    <ActiveIcon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#0D9488]">
                      {isBn ? "ধাপ প্রিভিউ" : "Live preview"}
                    </span>
                    <h3 className="truncate text-base font-bold text-slate-950 dark:text-white">
                      {isBn ? current.previewTitleBn : current.previewTitleEn}
                    </h3>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(isBn ? current.itemsBn : current.itemsEn).map((label) => (
                    <div
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-xs font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                      key={label}
                    >
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 shrink-0 text-[#0D9488]" />
                        {label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3 py-2 text-[11px] font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
                  <span>
                    {isBn
                      ? "নিরাপদ ও যাচাইকৃত স্বাস্থ্য সেবা"
                      : "Audited, secure & mobile friendly"}
                  </span>
                </div>

                <Link
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold !text-white shadow-sm transition hover:opacity-95"
                  href={current.previewHref}
                  style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                >
                  <span>{isBn ? current.previewCtaBn : current.previewCtaEn}</span>
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Interactive Vertical Stepper */}
          <div className="lg:col-span-7">
            <div className="relative space-y-3 border-l-2 border-teal-200 pl-5 sm:pl-6 dark:border-teal-800/60">
              {STEPS.map((step, idx) => {
                const StepIcon = step.Icon;
                const isActive = idx === active;
                return (
                  <button
                    className={cn(
                      "group relative flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-200 sm:p-5",
                      isActive
                        ? "border-teal-300 bg-white shadow-md shadow-teal-950/5 dark:border-teal-700 dark:bg-card"
                        : "border-transparent bg-white/60 hover:border-teal-200 hover:bg-white dark:bg-slate-800/40 dark:hover:bg-slate-800",
                    )}
                    key={step.num}
                    onClick={() => setActive(idx)}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -left-[29px] top-6 size-3.5 rounded-full border-2 border-[#F3F8F7] transition sm:-left-[33px] dark:border-slate-900",
                        isActive ? "bg-[#0D9488] ring-4 ring-teal-100 dark:ring-teal-900/60" : "bg-teal-300/80 dark:bg-teal-700",
                      )}
                    />
                    <span
                      className={cn(
                        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border transition",
                        isActive
                          ? "border-teal-200 bg-teal-50 text-[#0D9488] dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                          : "border-slate-200 bg-white text-slate-500 group-hover:text-[#0D9488] dark:border-slate-700 dark:bg-slate-900",
                      )}
                    >
                      <StepIcon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className={cn(
                            "text-sm font-bold sm:text-base",
                            isActive
                              ? "text-[#0F766E] dark:text-teal-300"
                              : "text-slate-900 dark:text-slate-100",
                          )}
                        >
                          {isBn ? step.bnTitle : step.enTitle}
                        </h3>
                        <span className="shrink-0 font-mono text-xs font-bold text-slate-400">
                          {step.num}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                        {isBn ? step.bnBody : step.enBody}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center gap-2 pl-6 text-xs text-slate-600 dark:text-slate-400">
              <Video className="size-4 text-[#0D9488]" />
              <span>
                {isBn
                  ? "টিপস: প্রিভিউ দেখতে যেকোনো ধাপে ক্লিক করুন।"
                  : "Tip: Click any step to preview that part of the Holy Life experience."}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
