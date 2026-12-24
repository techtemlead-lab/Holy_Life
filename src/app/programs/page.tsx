import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon, type IconName } from "@/components/ui/icon";
import { getCurrentSession } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wellness Programs",
  description:
    "Explore doctor-led wellness programs for holistic health assessment, weight management, diabetes control, hypertension control, and fitness transformation.",
};

function programIcon(slug: string): IconName {
  if (slug.includes("weight")) return "activity";
  if (slug.includes("diabetes")) return "heart";
  if (slug.includes("hypertension")) return "shield";
  if (slug.includes("fitness")) return "users";
  return "clipboard";
}

export default async function PublicProgramsPage() {
  const [{ locale }, session, programs] = await Promise.all([
    getUiPreferences(),
    getCurrentSession().catch(() => null),
    db.wellnessProgram
      .findMany({
        where: { status: "ACTIVE" },
        include: {
          coach: { select: { name: true } },
          _count: { select: { milestones: true, enrollments: true } },
        },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      })
      .catch(() => []),
  ]);

  const enrollments = session
    ? await db.wellnessEnrollment
        .findMany({
          where: { userId: session.user.id, status: { not: "CANCELLED" } },
          select: { id: true, programId: true, status: true },
        })
        .catch(() => [])
    : [];
  const enrollmentByProgramId = new Map(enrollments.map((item) => [item.programId, item]));
  const isBn = locale === "bn";

  return (
    <PublicShell>
      {/* Hero */}
      <section className="border-b border-border bg-gradient-to-br from-emerald-50 via-background to-teal-50/40 dark:from-emerald-950/30 dark:via-background dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/80 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              <Icon name="heart" size={14} />
              {isBn ? "ডাক্তার-নেতৃত্বাধীন ওয়েলনেস প্রোগ্রাম" : "Doctor-Led Wellness Programs"}
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              {isBn
                ? "টেকসই জীবনধারা পরিবর্তনের জন্য কাঠামোবদ্ধ স্বাস্থ্য প্রোগ্রাম"
                : "Structured programs for lasting health and lifestyle transformation"}
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              {isBn
                ? "প্রতিটি প্রোগ্রামে থাকছে প্রাথমিক স্বাস্থ্য মূল্যায়ন, ব্যক্তিগত খাদ্য ও ব্যায়াম পরিকল্পনা, সাপ্তাহিক ডাক্তার/কোচ চেক-ইন, এবং বিফোর/আফটার অগ্রগতি রিপোর্ট।"
                : "Every program pairs clinical guidance, personalized nutrition and movement plans, weekly coach check-ins, progress charts, and downloadable transformation reports."}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
                href="/appointment"
              >
                <Icon name="calendar" size={16} />
                {isBn ? "ডাক্তারের পরামর্শ নিন" : "Book a Consultation"}
              </Link>
              <Link
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
                href="/about-dr-kawsar-ahmed"
              >
                {isBn ? "আমাদের ফাউন্ডার সম্পর্কে" : "Meet Dr. Kawsar Ahmed"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Programs Grid */}
      <section className="py-14 sm:py-20">
        <div className="mx-auto w-full max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {isBn ? "আমাদের সক্রিয় প্রোগ্রামসমূহ" : "Available programs"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isBn
                  ? "আপনার স্বাস্থ্য লক্ষ্য অনুযায়ী উপযুক্ত প্রোগ্রাম নির্বাচন করুন এবং অনলাইনে যুক্ত হোন।"
                  : "Choose a guided plan tailored to your health goal and enroll directly online."}
              </p>
            </div>
            <span className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              {programs.length} {isBn ? "টি প্রোগ্রাম" : programs.length === 1 ? "program" : "programs"}
            </span>
          </div>

          {programs.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {programs.map((program) => {
                const enrolled = enrollmentByProgramId.get(program.id);
                const priceNum = Number(program.price);
                const name = isBn ? program.nameBn || program.name : program.name;
                const summary = isBn ? program.summaryBn || program.summary : program.summary;

                return (
                  <article
                    className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-800"
                    key={program.id}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <Icon name={programIcon(program.slug)} size={21} />
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            priceNum > 0
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                              : "border border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-200"
                          }`}
                        >
                          {priceNum > 0 ? formatMoney(priceNum, program.currency) : isBn ? "ফ্রি" : "Free"}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold tracking-tight text-foreground group-hover:text-emerald-800 dark:group-hover:text-emerald-300">
                          {name}
                        </h3>
                        {summary ? (
                          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                            {summary}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2.5 py-1">
                          <Icon name="calendar" size={13} />
                          {program.durationDays} {isBn ? "দিন" : "days"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2.5 py-1">
                          <Icon name="activity" size={13} />
                          {isBn ? `প্রতি ${program.checkInCadenceDays} দিনে চেক-ইন` : `Every ${program.checkInCadenceDays}d check-in`}
                        </span>
                        {program._count.milestones > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2.5 py-1">
                            <Icon name="clipboard" size={13} />
                            {program._count.milestones} {isBn ? "মাইলস্টোন" : "milestones"}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                      <span className="truncate text-xs text-muted-foreground">
                        {program.coach?.name
                          ? `${isBn ? "কোচ:" : "Coach:"} ${program.coach.name}`
                          : isBn
                            ? "Holy Life ক্লিনিক্যাল টিম"
                            : "Holy Life Clinical Team"}
                      </span>
                      {enrolled ? (
                        <Link
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200"
                          href={`/dashboard/healthcare/programs/${enrolled.id}`}
                        >
                          {isBn ? "আমার প্ল্যান খুলুন" : "Open My Plan"}
                          <Icon name="arrow-right" size={14} />
                        </Link>
                      ) : (
                        <Link
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold !text-white transition hover:bg-emerald-800"
                          href={`/programs/${encodeURIComponent(program.slug)}`}
                        >
                          {isBn ? "বিস্তারিত দেখুন" : "View Details"}
                          <Icon name="arrow-right" size={14} />
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
              <p className="text-sm text-muted-foreground">
                {isBn
                  ? "এই মুহূর্তে কোনো সক্রিয় ওয়েলনেস প্রোগ্রাম প্রকাশিত নেই। অনুগ্রহ করে পরে আবার দেখুন।"
                  : "No wellness programs are published right now. Please check back shortly."}
              </p>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
