import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { parseProgramDescription } from "@/lib/programs/program-content";
import { getCurrentSession } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const program = await db.wellnessProgram
    .findFirst({
      where: { slug, status: "ACTIVE" },
      select: { name: true, summary: true },
    })
    .catch(() => null);
  if (!program) return {};
  return {
    title: program.name,
    description: program.summary ?? undefined,
  };
}

const INCLUDED_ITEMS = [
  {
    en: "Doctor-led initial health & lifestyle risk assessment",
    bn: "ডাক্তার-নেতৃত্বাধীন প্রাথমিক স্বাস্থ্য ও জীবনধারা ঝুঁকি মূল্যায়ন",
  },
  {
    en: "Personalized diet, nutrition & daily exercise guidelines",
    bn: "ব্যক্তিগত পুষ্টি, খাদ্যতালিকা ও নিরাপদ ব্যায়াম নির্দেশনা",
  },
  {
    en: "Scheduled coach/doctor check-ins & direct feedback",
    bn: "নিয়মিত কোচ/ডাক্তার চেক-ইন ও সরাসরি ফিডব্যাক",
  },
  {
    en: "Weight, BMI, BP & blood sugar charts with transformation report",
    bn: "ওজন, BMI, রক্তচাপ ও সুগার চার্টসহ রূপান্তর রিপোর্ট",
  },
];

export default async function PublicProgramDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, { locale }, session] = await Promise.all([
    params,
    getUiPreferences(),
    getCurrentSession().catch(() => null),
  ]);

  const program = await db.wellnessProgram
    .findFirst({
      where: { slug, status: "ACTIVE" },
      include: {
        coach: { select: { name: true } },
        milestones: { where: { isActive: true }, orderBy: { displayOrder: "asc" } },
        liveSessions: {
          where: { status: { not: "CANCELLED" } },
          include: { host: { select: { name: true } } },
          orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
          take: 25,
        },
        _count: { select: { enrollments: true } },
      },
    })
    .catch(() => null);

  if (!program) notFound();

  const existingEnrollment = session
    ? await db.wellnessEnrollment
        .findFirst({
          where: { programId: program.id, userId: session.user.id, status: { not: "CANCELLED" } },
          select: { id: true, status: true, progressPercent: true },
        })
        .catch(() => null)
    : null;

  const isBn = locale === "bn";
  const name = isBn ? program.nameBn || program.name : program.name;
  const summary = isBn ? program.summaryBn || program.summary : program.summary;
  const parsedDesc = parseProgramDescription(program.description);
  const description = isBn ? program.descriptionBn || parsedDesc.body : parsedDesc.body;
  const programMeta = parsedDesc.meta;
  const priceNum = Number(program.price);
  const returnPath = `/programs/${program.slug}`;

  return (
    <PublicShell>
      {/* Top Breadcrumb + Hero */}
      <section className="border-b border-border bg-gradient-to-br from-emerald-50 via-background to-teal-50/40 dark:from-emerald-950/30 dark:via-background dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
            <Link className="hover:text-foreground" href="/">
              {isBn ? "হোম" : "Home"}
            </Link>
            <span>/</span>
            <Link className="hover:text-foreground" href="/programs">
              {isBn ? "প্রোগ্রামসমূহ" : "Programs"}
            </Link>
            <span>/</span>
            <span className="text-foreground">{name}</span>
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            {/* Left Copy */}
            <div className="space-y-7">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/80 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                  <Icon name="heart" size={14} />
                  {isBn ? "ওয়েলনেস প্রোগ্রাম" : "Guided Wellness Program"}
                </span>
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {name}
                </h1>
                {summary ? (
                  <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{summary}</p>
                ) : null}
              </div>

              {/* Meta Pills */}
              <div className="flex flex-wrap gap-2.5 text-xs font-medium text-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xs">
                  <Icon name="calendar" size={15} />
                  {program.durationDays} {isBn ? "দিনের প্রোগ্রাম" : "days duration"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xs">
                  <Icon name="activity" size={15} />
                  {isBn ? `প্রতি ${program.checkInCadenceDays} দিনে চেক-ইন` : `Check-in every ${program.checkInCadenceDays} days`}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xs">
                  <Icon name="doctor" size={15} />
                  {program.coach?.name ?? (isBn ? "Holy Life টিম" : "Holy Life Team")}
                </span>
              </div>

              {/* Cover Image Banner */}
              {programMeta.coverImageUrl ? (
                <div className="overflow-hidden rounded-2xl border border-border bg-muted shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={name}
                    className="aspect-[16/8] w-full object-cover"
                    src={programMeta.coverImageUrl}
                  />
                </div>
              ) : null}

              {/* Description Card */}
              {description ? (
                <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                  <h2 className="text-lg font-bold text-foreground">
                    {isBn ? "প্রোগ্রাম সম্পর্কে বিস্তারিত" : "Program overview"}
                  </h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              ) : null}

              {/* Included Features */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                <h2 className="text-lg font-bold text-foreground">
                  {isBn ? "এই প্রোগ্রামে যা থাকছে" : "What is included"}
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {INCLUDED_ITEMS.map((item) => (
                    <li
                      className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 text-sm text-foreground"
                      key={item.en}
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <Icon name="shield" size={12} />
                      </span>
                      <span>{isBn ? item.bn : item.en}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Milestones Timeline */}
              {program.milestones.length > 0 ? (
                <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                  <h2 className="text-lg font-bold text-foreground">
                    {isBn ? "প্রোগ্রামের ধাপ ও মাইলস্টোন" : "Program milestones"}
                  </h2>
                  <ol className="mt-4 space-y-3">
                    {program.milestones.map((milestone, index) => (
                      <li
                        className="flex items-start gap-3.5 rounded-xl border border-border bg-background p-4"
                        key={milestone.id}
                      >
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm font-semibold text-foreground">
                              {isBn ? milestone.titleBn || milestone.title : milestone.title}
                            </strong>
                            {milestone.targetDay ? (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                                {isBn ? `দিন ${milestone.targetDay}` : `Day ${milestone.targetDay}`}
                              </span>
                            ) : null}
                          </div>
                          {milestone.description ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {milestone.description}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}

              {programMeta.whyJoin ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                    {isBn ? "কেন এই প্রোগ্রামটি করবেন?" : "Why Join This Program?"}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-foreground">
                    {programMeta.whyJoin}
                  </p>
                </div>
              ) : null}

              {programMeta.whoBenefits.length > 0 ? (
                <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
                  <h2 className="text-base font-bold text-foreground">
                    {isBn ? "কারা সবচেয়ে বেশি উপকৃত হবেন?" : "Who Will Benefit Most?"}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {programMeta.whoBenefits.map((tag) => (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                        key={tag}
                      >
                        <Icon name="check" size={13} />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {programMeta.outcomes.length > 0 ? (
                <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
                  <h2 className="text-base font-bold text-foreground">
                    {isBn ? "লাইভ কলে ডাক্তারের কাছ থেকে যা পাবেন" : "What You Will Get in Live Sessions"}
                  </h2>
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {programMeta.outcomes.map((item) => (
                      <li className="flex items-start gap-2.5 text-sm text-foreground" key={item}>
                        <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          <Icon name="check" size={12} />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {program.liveSessions.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-bold tracking-tight text-foreground">
                      {isBn ? "লাইভ ক্লাস ও গ্রুপ সেশন" : "Live Classes & Group Sessions"}
                    </h2>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                      {program.liveSessions.length} {isBn ? "সেশন" : "sessions"}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {program.liveSessions.map((live) => {
                      const isLive = live.status === "LIVE";
                      const canJoin = Boolean(existingEnrollment) && live.status !== "ENDED";
                      return (
                        <div
                          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-background p-4"
                          key={live.id}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm font-bold text-foreground">
                                {isBn ? live.titleBn || live.title : live.title}
                              </strong>
                              {isLive ? (
                                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                  LIVE
                                </span>
                              ) : (
                                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase text-foreground">
                                  {live.status}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {new Date(live.scheduledAt).toLocaleString()} · {live.durationMinutes} min ·{" "}
                              {live.host?.name ?? program.coach?.name ?? "Holy Life Host"}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {canJoin ? (
                              <Link
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-bold !text-white transition hover:bg-emerald-800"
                                href={`/programs/live/${live.roomCode}`}
                              >
                                {isLive ? (isBn ? "লাইভে জয়েন করুন" : "Join Live Now") : isBn ? "ক্লাস রুম" : "Open Class Room"}
                              </Link>
                            ) : live.recordingUrl && existingEnrollment ? (
                              <a
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-secondary"
                                href={live.recordingUrl}
                                rel="noopener noreferrer"
                                target="_blank"
                              >
                                {isBn ? "রেকর্ডিং দেখুন" : "Watch Replay"}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Right Sticky Enrollment Panel */}
            <aside className="rounded-2xl border border-emerald-200/80 bg-card p-6 shadow-md lg:sticky lg:top-24 dark:border-emerald-900">
              <div className="space-y-5">
                <div className="flex items-baseline justify-between border-b border-border pb-4">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {isBn ? "প্রোগ্রাম ফি" : "Program fee"}
                  </span>
                  <strong className="text-2xl font-bold text-foreground">
                    {priceNum > 0 ? formatMoney(priceNum, program.currency) : isBn ? "ফ্রি" : "Free"}
                  </strong>
                </div>

                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">{isBn ? "মেয়াদ" : "Duration"}</dt>
                    <dd className="font-semibold text-foreground">
                      {program.durationDays} {isBn ? "দিন" : "days"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">{isBn ? "চেক-ইন" : "Check-ins"}</dt>
                    <dd className="font-semibold text-foreground">
                      {isBn ? `প্রতি ${program.checkInCadenceDays} দিনে` : `Every ${program.checkInCadenceDays} days`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">{isBn ? "কোচ / তত্ত্বাবধায়ক" : "Assigned coach"}</dt>
                    <dd className="font-semibold text-foreground">
                      {program.coach?.name ?? "Holy Life Team"}
                    </dd>
                  </div>
                </dl>

                {existingEnrollment ? (
                  <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/50">
                    <strong className="block text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                      {isBn ? "আপনি ইতিমধ্যে এই প্রোগ্রামে যুক্ত আছেন" : "You are already enrolled"}
                    </strong>
                    <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                      {isBn
                        ? `বর্তমান অগ্রগতি: ${existingEnrollment.progressPercent}%`
                        : `Current progress: ${existingEnrollment.progressPercent}%`}
                    </p>
                    <Link
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold !text-white transition hover:bg-emerald-800"
                      href={`/dashboard/healthcare/programs/${existingEnrollment.id}`}
                    >
                      {isBn ? "আমার প্রোগ্রাম ওপেন করুন" : "Open My Plan"}
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  </div>
                ) : program.allowSelfEnrollment ? (
                  session ? (
                    <form
                      action={`/api/dashboard/healthcare/programs/${program.id}/enroll`}
                      className="space-y-3.5"
                      method="post"
                    >
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-foreground">
                          {isBn ? "আপনার স্বাস্থ্য লক্ষ্য (ঐচ্ছিক)" : "Your personal health goal (optional)"}
                        </span>
                        <textarea
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                          maxLength={280}
                          name="goal"
                          placeholder={
                            isBn
                              ? "যেমন: ৩ মাসে ৫ কেজি ওজন কমানো বা সুগার নিয়ন্ত্রণে রাখা..."
                              : "e.g., Lose 5 kg steadily, improve HbA1c, build daily energy..."
                          }
                          rows={3}
                        />
                      </label>
                      <button
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-emerald-800"
                        type="submit"
                      >
                        {priceNum > 0
                          ? isBn ? "এনরোল করুন ও পেমেন্টে যান" : "Enroll Now"
                          : isBn ? "বিনামূল্যে যুক্ত হোন" : "Enroll Free"}
                        <Icon name="arrow-right" size={16} />
                      </button>
                      {priceNum > 0 ? (
                        <p className="text-center text-[11px] text-muted-foreground">
                          {isBn
                            ? "এনরোল করার পর পেমেন্ট পোর্টাল থেকে অনলাইনে ফি পরিশোধ করতে পারবেন।"
                            : "Complete payment securely online from your Payments portal after enrolling."}
                        </p>
                      ) : null}
                    </form>
                  ) : (
                    <div className="space-y-3">
                      <Link
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-emerald-800"
                        href={`/login?returnTo=${encodeURIComponent(returnPath)}`}
                      >
                        {isBn ? "প্রোগ্রামে যুক্ত হোন" : "Enroll in Program"}
                        <Icon name="arrow-right" size={16} />
                      </Link>
                      <p className="text-center text-[11px] text-muted-foreground">
                        {isBn
                          ? "যুক্ত হতে সাইন ইন করুন—লগইন শেষে এখানেই ফিরে আসবেন।"
                          : "Sign in to enroll—you will return directly to this program."}
                      </p>
                    </div>
                  )
                ) : (
                  <Link
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-muted px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-muted/80"
                    href="/appointment"
                  >
                    {isBn ? "ভর্তির জন্য পরামর্শ নিন" : "Book Assessment to Join"}
                  </Link>
                )}

                <div className="border-t border-border pt-3 text-center">
                  <Link className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400" href="/programs">
                    {isBn ? "← সব প্রোগ্রাম দেখুন" : "← Browse all programs"}
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
