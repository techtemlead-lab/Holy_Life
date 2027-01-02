"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Radio,
  Search,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type PublicProgramCardData = {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  coverImageUrl?: string;
  whyJoin: string;
  whoBenefits: string[];
  outcomes: string[];
  coachName: string;
  price: number;
  currency: string;
  durationDays: number;
  enrollmentCount: number;
  liveSessionCount: number;
  hasLiveNow: boolean;
  enrolledId: string | null;
};

export function PublicProgramsShowcase({
  programs,
  isBn,
}: {
  programs: PublicProgramCardData[];
  isBn: boolean;
}) {
  const [filter, setFilter] = useState<"ALL" | "FREE" | "PAID" | "LIVE">("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return programs.filter((p) => {
      if (filter === "FREE" && p.price > 0) return false;
      if (filter === "PAID" && p.price <= 0) return false;
      if (filter === "LIVE" && p.liveSessionCount <= 0 && !p.hasLiveNow) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.summary ?? "").toLowerCase().includes(q) ||
        p.coachName.toLowerCase().includes(q) ||
        p.whoBenefits.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [filter, programs, query]);

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL" as const, label: isBn ? "সব প্রোগ্রাম" : "All Programs" },
            { id: "FREE" as const, label: isBn ? "ফ্রি প্রোগ্রাম" : "Free" },
            { id: "PAID" as const, label: isBn ? "পেইড সাবস্ক্রিপশন" : "Paid" },
            { id: "LIVE" as const, label: isBn ? "লাইভ গ্রুপ কল আছে" : "Has Live Classes" },
          ].map((tab) => (
            <button
              className={cn(
                "cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm",
                filter === tab.id
                  ? "bg-emerald-700 text-white shadow-2xs"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isBn ? "প্রোগ্রাম বা সমস্যা খুঁজুন…" : "Search program or health goal…"}
            type="search"
            value={query}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed p-12 text-center">
          <Sparkles className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            {isBn ? "এই ফিল্টারে কোনো প্রোগ্রাম পাওয়া যায়নি" : "No programs match your filter"}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {isBn ? "অন্য ফিল্টার বা সার্চ শব্দ চেষ্টা করুন।" : "Try switching tabs or clearing your search."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((program) => {
            const isFree = program.price <= 0;
            return (
              <Card
                className="group flex flex-col overflow-hidden border-border/90 bg-card shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-lg dark:hover:border-emerald-800"
                key={program.id}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#0C2E28] via-emerald-900 to-teal-800">
                  {program.coverImageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      alt={program.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      src={program.coverImageUrl}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-5 text-center text-white/90">
                      <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
                        <Video className="size-6" />
                      </span>
                      <span className="text-xs font-medium text-emerald-100/85">
                        {isBn ? "লাইভ গ্রুপ হেলথ প্রোগ্রাম" : "Live Group Health Program"}
                      </span>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {program.hasLiveNow ? (
                        <Badge className="border-0 bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                          <Radio className="mr-1 size-3 animate-pulse" />
                          LIVE NOW
                        </Badge>
                      ) : (
                        <Badge className="border-0 bg-emerald-950/85 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm backdrop-blur-sm">
                          <Video className="mr-1 size-3" />
                          {isBn ? "গ্রুপ লাইভ কল" : "Live Group Call"}
                        </Badge>
                      )}
                    </div>
                    <span className="rounded-full bg-white/95 px-3 py-0.5 text-xs font-extrabold text-emerald-950 shadow-sm backdrop-blur-sm">
                      {isFree
                        ? isBn
                          ? "ফ্রি"
                          : "FREE"
                        : `${program.currency} ${program.price.toLocaleString()}`}
                    </span>
                  </div>
                </div>

                <CardContent className="flex flex-1 flex-col gap-3.5 p-5">
                  <div className="space-y-1">
                    <h3 className="line-clamp-2 text-lg font-bold leading-snug text-foreground">
                      {program.name}
                    </h3>
                    <p className="text-xs font-medium text-muted-foreground">
                      {program.coachName}
                    </p>
                  </div>

                  <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {program.summary ||
                      program.whyJoin ||
                      (isBn
                        ? "ডাক্তারের সাথে সরাসরি লাইভ গ্রুপ কলে স্বাস্থ্য পরামর্শ, প্রশ্নোত্তর ও গাইডলাইন।"
                        : "Join live group video sessions with a doctor for practical advice, Q&A, and daily habits.")}
                  </p>

                  {program.whoBenefits.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        {isBn ? "যারা উপকৃত হবেন" : "Who Will Benefit"}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {program.whoBenefits.slice(0, 3).map((tag) => (
                          <span
                            className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                            key={tag}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {program.outcomes.length > 0 ? (
                    <ul className="space-y-1.5 border-t border-border/70 pt-3">
                      {program.outcomes.slice(0, 3).map((item) => (
                        <li className="flex items-start gap-2 text-xs text-foreground" key={item}>
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                          <span className="line-clamp-1">{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {program.durationDays} {isBn ? "দিন" : "days"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5 text-emerald-600" />
                      {program.liveSessionCount} {isBn ? "লাইভ ক্লাস" : "live"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5 text-sky-600" />
                      {program.enrollmentCount}
                    </span>
                  </div>

                  {program.enrolledId ? (
                    <Link
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-xs font-bold !text-white transition hover:bg-emerald-600"
                      href={`/dashboard/healthcare/programs/${program.enrolledId}`}
                    >
                      {isBn ? "আমার প্রোগ্রাম ও লাইভ ক্লাস" : "Open My Program & Live Calls"}
                      <ArrowRight className="size-3.5" />
                    </Link>
                  ) : (
                    <Link
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0C2E28] text-xs font-bold !text-white transition hover:bg-emerald-900"
                      href={`/programs/${program.slug}`}
                    >
                      {isFree
                        ? isBn
                          ? "বিস্তারিত দেখুন ও ফ্রি জয়েন করুন"
                          : "View Details & Join Free"
                        : isBn
                          ? "বিস্তারিত দেখুন ও সাবস্ক্রাইব করুন"
                          : "View Details & Subscribe"}
                      <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
