import type { Metadata } from "next";
import Link from "next/link";
import { Radio, Sparkles, Users, Video } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { PublicProgramsShowcase } from "@/components/programs/public-programs-showcase";
import { Badge } from "@/components/ui/badge";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { parseProgramDescription } from "@/lib/programs/program-content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Health Programs",
  description:
    "Join free and paid doctor-led live health programs with interactive group video calls, practical medical advice, and replay recordings.",
};

export default async function PublicProgramsPage() {
  const [{ locale }, session, programs] = await Promise.all([
    getUiPreferences(),
    getCurrentSession().catch(() => null),
    db.wellnessProgram
      .findMany({
        where: { status: "ACTIVE" },
        include: {
          coach: { select: { name: true } },
          liveSessions: {
            where: { status: { not: "CANCELLED" } },
            select: { id: true, status: true },
          },
          _count: { select: { enrollments: true } },
        },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
      })
      .catch(() => []),
  ]);

  const enrollments = session
    ? await db.wellnessEnrollment
        .findMany({
          where: { userId: session.user.id, status: { not: "CANCELLED" } },
          select: { id: true, programId: true },
        })
        .catch(() => [])
    : [];
  const enrollmentByProgramId = new Map(enrollments.map((item) => [item.programId, item.id]));
  const isBn = locale === "bn";

  const cards = programs.map((p) => {
    const parsed = parseProgramDescription(p.description);
    return {
      id: p.id,
      slug: p.slug,
      name: isBn ? p.nameBn || p.name : p.name,
      summary: isBn ? p.summaryBn || p.summary : p.summary,
      coverImageUrl: parsed.meta.coverImageUrl,
      whyJoin: parsed.meta.whyJoin,
      whoBenefits: parsed.meta.whoBenefits,
      outcomes: parsed.meta.outcomes,
      coachName: p.coach?.name ?? "Holy Life Team",
      price: Number(p.price),
      currency: p.currency,
      durationDays: p.durationDays,
      enrollmentCount: p._count.enrollments,
      liveSessionCount: p.liveSessions.length,
      hasLiveNow: p.liveSessions.some((s) => s.status === "LIVE"),
      enrolledId: enrollmentByProgramId.get(p.id) ?? null,
    };
  });

  const liveCount = cards.filter((c) => c.hasLiveNow).length;

  return (
    <PublicShell>
      {/* Hero */}
      <section className="border-b border-border bg-gradient-to-br from-emerald-50 via-background to-teal-50/40 dark:from-emerald-950/30 dark:via-background dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                <Video className="mr-1 size-3.5" />
                {isBn ? "ডাক্তার-নেতৃত্বাধীন লাইভ গ্রুপ প্রোগ্রাম" : "Doctor-Led Live Group Programs"}
              </Badge>
              {liveCount > 0 ? (
                <Badge className="border-0 bg-rose-600 text-white">
                  <Radio className="mr-1 size-3 animate-pulse" />
                  {liveCount} Live Now
                </Badge>
              ) : null}
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              {isBn
                ? "সবাই একসাথে গ্রুপ কলে কথা বলুন, ডাক্তারের কাছে সরাসরি স্বাস্থ্য পরামর্শ নিন"
                : "Join live group health sessions and get practical advice directly from doctors"}
            </h1>

            <p className="text-base leading-relaxed text-muted-foreground">
              {isBn
                ? "ফ্রি অথবা পেইড সাবস্ক্রিপশনের মাধ্যমে যুক্ত হোন। প্রতিটি প্রোগ্রামে স্পষ্টভাবে লেখা আছে কাদের জন্য এটি উপকারী, কেন করবেন, এবং লাইভ গ্রুপ কলে ডাক্তারের কাছ থেকে কী কী পরামর্শ পাবেন।"
                : "Choose from free or paid programs tailored to your goal. Every program clearly explains why to join, who benefits most, and hosts interactive multi-participant video calls with real-time doctor suggestions."}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4 text-emerald-700" />
                {isBn ? "একসাথে ৫০ জন পর্যন্ত গ্রুপ কল" : "Up to 50 participants per group call"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-4 text-emerald-700" />
                {isBn ? "লাইভ ডাক্তার সাজেশন ও রিপ্লে" : "Live pinned doctor tips & replays"}
              </span>
              <Link className="font-semibold text-emerald-700 hover:underline" href="/appointment">
                {isBn ? "১-অন-১ ডাক্তার দেখাবেন?" : "Need a 1-on-1 doctor visit?"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <PublicProgramsShowcase isBn={isBn} programs={cards} />
        </div>
      </section>
    </PublicShell>
  );
}
