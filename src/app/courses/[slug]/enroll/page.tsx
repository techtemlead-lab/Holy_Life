import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import { GatewayPayModal } from "@/components/appointments/appointment-pay-modal";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { listUserPaymentAccounts } from "@/lib/finance/queries";
import { isUncompletedExternalGatewayTx } from "@/lib/finance/status";
import { intlLocale } from "@/lib/i18n/config";
import {
  courseLevelLabel,
  languageLabel,
  localizedOptionalText,
  localizedText,
} from "@/lib/i18n/content";
import { getUiPreferences } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { getPublishedCourse } from "@/lib/learning/queries";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function CourseEnrollPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const { slug } = await params;
  const session = await requireAuthenticatedSession(`/courses/${slug}/enroll`);
  const [query, preferences, course, activeGateways, defaultAddress] = await Promise.all([
    searchParams,
    getUiPreferences(),
    getPublishedCourse(slug),
    listActiveRuntimeGateways(),
    db.commerceAddress.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { addressLine1: true, city: true, district: true, postalCode: true },
    }),
  ]);

  if (!course) notFound();

  const { locale } = preferences;
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const isFreeCourse = Number(course.price) === 0;

  const enrollment = await db.courseEnrollment.findUnique({
    where: { courseId_userId: { courseId: course.id, userId: session.user.id } },
    select: { id: true, status: true, progressPercent: true },
  });
  const enrollmentOperational = enrollment?.status === "ACTIVE" || enrollment?.status === "COMPLETED";

  const paymentAccess =
    enrollment && enrollmentOperational
      ? await getCourseEnrollmentPaymentAccess({
          enrollmentId: enrollment.id,
          coursePrice: course.price,
        })
      : null;

  const userAccounts =
    enrollment && enrollmentOperational && paymentAccess?.requiresPayment
      ? await listUserPaymentAccounts(session.user.id)
      : [];
  const paymentAccount =
    enrollment && userAccounts.length
      ? userAccounts.find(
          (account) =>
            account.domain === "LEARNING" &&
            account.referenceType === "CourseEnrollment" &&
            account.referenceId === enrollment.id,
        ) ?? null
      : null;

  const genuinePending = paymentAccount
    ? paymentAccount.transactions
        .filter((tx) => tx.type === "PAYMENT" && tx.status === "PENDING" && !isUncompletedExternalGatewayTx(tx))
        .reduce((sum, tx) => sum + Number(tx.amount), 0)
    : 0;

  const onlineProviders = !isFreeCourse ? availablePaymentGatewayProviders() : [];
  const defaultBilling = {
    addressLine1: defaultAddress?.addressLine1 ?? "Holy Life Clinic Reception",
    city: defaultAddress?.city ?? "Dhaka",
    district: defaultAddress?.district ?? "Dhaka",
    postalCode: defaultAddress?.postalCode ?? "1000",
  };
  const onlineIdentityReady = Boolean(
    session.user.email &&
      session.user.emailVerifiedAt &&
      session.user.phone &&
      session.user.phoneVerifiedAt,
  );
  const requestKeyNonce = randomUUID().slice(0, 8);

  const flatLessons = course.modules.flatMap((module) => module.lessons);
  const firstLesson = flatLessons[0];
  const totalMinutes = flatLessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0);
  const courseTitle = localizedText(locale, course.title, course.titleBn);
  const courseShortDesc = localizedOptionalText(
    locale,
    course.shortDescription,
    course.shortDescriptionBn,
  );
  const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
  const instructorName = course.instructor
    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
    : isBn
      ? "হলি লাইফ একাডেমি"
      : "Holy Life Academy";

  const discountPercent =
    course.compareAtPrice && Number(course.compareAtPrice) > Number(course.price)
      ? Math.round((1 - Number(course.price) / Number(course.compareAtPrice)) * 100)
      : 0;

  return (
    <PublicShell>
      <main className="public-container py-8 sm:py-10">
        <Link
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          href={`/courses/${course.slug}`}
        >
          <ArrowLeft className="size-3.5" />
          <span>{isBn ? "কোর্সের বিস্তারিত পেজে ফিরুন" : "Back to course details"}</span>
        </Link>

        <div className="mb-6 space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
            {isBn ? "কোর্স এনরোলমেন্ট" : "Course enrollment"}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {isBn ? "আপনার এনরোলমেন্ট সম্পন্ন করুন" : "Complete your enrollment"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isFreeCourse
              ? isBn
                ? "বিনামূল্যে এই কোর্সে যোগ দিয়ে সব পাঠ ও ভিডিও চালু করুন।"
                : "Confirm your free enrollment to unlock all lessons and resources."
              : isBn
                ? "এনরোলমেন্ট নিশ্চিত করে নিরাপদ অনলাইন পেমেন্টের মাধ্যমে কোর্সটি আনলক করুন।"
                : "Confirm your enrollment and complete secure online payment to unlock full access."}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT 7 Columns: Course Poster & Summary */}
          <Card className="overflow-hidden border-border bg-card shadow-2xs lg:col-span-7">
            <div className="relative aspect-video w-full overflow-hidden border-b border-border bg-secondary">
              {course.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={courseTitle}
                  className="h-full w-full object-cover"
                  src={course.thumbnailUrl}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-950 to-slate-900 text-teal-100">
                  <BookOpen className="size-12 opacity-60" />
                </div>
              )}
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{categoryName}</Badge>
                <Badge variant={isFreeCourse ? "success" : "secondary"}>
                  {isFreeCourse
                    ? isBn ? "ফ্রি কোর্স" : "Free course"
                    : isBn ? "পেইড কোর্স" : "Paid course"}
                </Badge>
                <Badge variant="outline">{courseLevelLabel(locale, course.level)}</Badge>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-foreground">{courseTitle}</h2>
                <p className="text-xs text-muted-foreground">
                  {isBn ? "প্রশিক্ষক:" : "Instructor:"}{" "}
                  <strong className="text-foreground">{instructorName}</strong>
                  {" · "}
                  {languageLabel(locale, course.language)}
                </p>
                {courseShortDesc ? (
                  <p className="pt-1 text-sm leading-relaxed text-muted-foreground">
                    {courseShortDesc}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-secondary/25 p-3.5 text-center">
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    {isBn ? "মডিউল" : "Modules"}
                  </span>
                  <strong className="mt-0.5 block text-lg font-bold tabular-nums text-foreground">
                    {new Intl.NumberFormat(numberLocale).format(course.modules.length)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    {isBn ? "পাঠ" : "Lessons"}
                  </span>
                  <strong className="mt-0.5 block text-lg font-bold tabular-nums text-foreground">
                    {new Intl.NumberFormat(numberLocale).format(flatLessons.length)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    {isBn ? "মোট সময়" : "Duration"}
                  </span>
                  <strong className="mt-0.5 block text-lg font-bold tabular-nums text-foreground">
                    {totalMinutes > 0 ? `${totalMinutes}${isBn ? " মি." : "m"}` : "—"}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-sm font-medium text-muted-foreground">
                  {isBn ? "কোর্স ফি" : "Course fee"}
                </span>
                <div className="flex flex-wrap items-baseline gap-2">
                  <strong className="text-xl font-bold tabular-nums text-foreground">
                    {isFreeCourse
                      ? isBn ? "ফ্রি" : "Free"
                      : formatMoney(course.price, course.currency)}
                  </strong>
                  {course.compareAtPrice && Number(course.compareAtPrice) > Number(course.price) ? (
                    <>
                      <del className="text-xs text-muted-foreground tabular-nums">
                        {formatMoney(course.compareAtPrice, course.currency)}
                      </del>
                      {discountPercent > 0 ? (
                        <Badge variant="success">
                          {isBn ? `${discountPercent}% ছাড়` : `${discountPercent}% off`}
                        </Badge>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          {/* RIGHT 5 Columns: Enrollment & Payment Action Panel */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
            <Card className="border-border bg-card p-5 shadow-sm sm:p-6">
              {query.error ? <div className="form-alert error mb-4">{query.error}</div> : null}
              {query.success ? <div className="form-alert success mb-4">{query.success}</div> : null}

              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3 text-xs">
                <span className="text-muted-foreground">
                  {isBn ? "সাইন ইন অ্যাকাউন্ট" : "Signed in as"}
                </span>
                <strong className="truncate font-semibold text-foreground">
                  {session.user.name || session.user.email || session.user.phone}
                </strong>
              </div>

              {/* STATE 3: Enrolled & Unlocked */}
              {enrollment && enrollmentOperational && paymentAccess?.allowed ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="size-5 shrink-0" />
                      <strong className="text-sm font-semibold">
                        {isBn ? "আপনি সফলভাবে এনরোল হয়েছেন!" : "You are enrolled!"}
                      </strong>
                    </div>
                    <p className="mt-1.5 text-xs text-emerald-800/90 dark:text-emerald-200/90">
                      {isBn
                        ? "এই কোর্সের সব পাঠ, ভিডিও, কুইজ ও রিসোর্স এখন আপনার জন্য উন্মুক্ত।"
                        : "All lessons, videos, quizzes, and resources for this course are unlocked."}
                    </p>
                  </div>

                  {firstLesson ? (
                    <Link
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                      href={`/courses/${course.slug}/learn/${firstLesson.id}`}
                      style={TEAL_BUTTON_STYLE}
                    >
                      <PlayCircle className="size-4" />
                      <span>
                        {enrollment.progressPercent > 0
                          ? isBn ? "শেখা চালিয়ে যান" : "Continue learning"
                          : isBn ? "শেখা শুরু করুন" : "Start learning"}
                      </span>
                    </Link>
                  ) : null}

                  <Link
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                    href="/dashboard/learning/courses"
                  >
                    {isBn ? "আমার কোর্সসমূহে যান" : "Go to My courses"}
                  </Link>
                </div>
              ) : enrollment && enrollmentOperational && paymentAccess?.requiresPayment ? (
                /* STATE 2: Enrolled & Awaiting Payment */
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                    <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                      <CreditCard className="size-5 shrink-0" />
                      <strong className="text-sm font-semibold">
                        {isBn ? "পেমেন্ট সম্পন্ন করা বাকি" : "Enrollment ready · Payment required"}
                      </strong>
                    </div>
                    <p className="mt-1.5 text-xs text-amber-800/90 dark:text-amber-200/90">
                      {isBn
                        ? "যাচাইকৃত অনলাইন পেমেন্ট সম্পন্ন হলেই সব পাঠ ও ভিডিও আনলক হবে।"
                        : "Complete online payment below to immediately unlock all lessons, quizzes, and resources."}
                    </p>
                  </div>

                  {paymentAccount ? (
                    <>
                      <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-secondary/25 p-3 text-center text-xs">
                        <div>
                          <span className="block text-[10.5px] text-muted-foreground">
                            {isBn ? "মোট ফি" : "Amount due"}
                          </span>
                          <strong className="mt-0.5 block font-bold tabular-nums text-foreground">
                            {formatMoney(paymentAccount.balance.amountDue, paymentAccount.currency)}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10.5px] text-muted-foreground">
                            {isBn ? "পরিশোধিত" : "Paid"}
                          </span>
                          <strong className="mt-0.5 block font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {formatMoney(paymentAccount.balance.netPaid, paymentAccount.currency)}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10.5px] text-muted-foreground">
                            {isBn ? "বকেয়া" : "Outstanding"}
                          </span>
                          <strong className="mt-0.5 block font-bold tabular-nums text-amber-700 dark:text-amber-300">
                            {formatMoney(paymentAccount.balance.outstanding, paymentAccount.currency)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <GatewayPayModal
                          accountId={paymentAccount.id}
                          activeGateways={activeGateways}
                          amountDue={paymentAccount.balance.amountDue}
                          currency={paymentAccount.currency}
                          defaultBilling={defaultBilling}
                          modalTitle={isBn ? "কোর্স ফি পরিশোধ করুন" : "Pay course fee"}
                          netPaid={paymentAccount.balance.netPaid}
                          onlineIdentityReady={onlineIdentityReady}
                          onlineProviders={onlineProviders}
                          outstanding={paymentAccount.balance.outstanding}
                          pendingTotal={genuinePending}
                          referenceCode={course.slug}
                          requestKeyPrefix={`course-enroll-${enrollment.id}-${requestKeyNonce}`}
                          returnTo={`/courses/${course.slug}/enroll`}
                          subtitle={courseTitle}
                          triggerLabel={isBn ? "অনলাইনে পেমেন্ট করুন" : "Pay online now"}
                        />
                        <Link
                          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                          href={`/dashboard/payments?pay=${paymentAccount.id}`}
                        >
                          {isBn ? "পেমেন্ট পেজ খুলুন" : "Open Payments"}
                        </Link>
                      </div>
                    </>
                  ) : (
                    <form action="/api/learning/payments/prepare" method="post">
                      <input name="enrollmentId" type="hidden" value={enrollment.id} />
                      <input name="returnTo" type="hidden" value={`/courses/${course.slug}/enroll`} />
                      <button
                        className="inline-flex h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                        style={TEAL_BUTTON_STYLE}
                        type="submit"
                      >
                        {isBn ? "পেমেন্ট প্রস্তুত করুন" : "Set up payment"}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                /* STATE 1: Not yet enrolled */
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-foreground">
                      {isFreeCourse
                        ? isBn ? "বিনামূল্যে ভর্তি নিশ্চিত করুন" : "Confirm free enrollment"
                        : isBn ? "কোর্স এনরোলমেন্ট নিশ্চিত করুন" : "Confirm & proceed to payment"}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {isFreeCourse
                        ? isBn
                          ? "নিচের বাটনে ক্লিক করলেই সাথে সাথে কোর্সে এক্সেস পাবেন।"
                          : "Click below to activate instant access to all modules and lessons."
                        : isBn
                          ? "এনরোলমেন্ট তৈরি হওয়ার সাথে সাথেই অনলাইন পেমেন্ট গেটওয়ে চালু হবে।"
                          : "We will create your enrollment record and open secure online gateway payment right here."}
                    </p>
                  </div>

                  <form action="/api/learning/enroll" method="post">
                    <input name="courseId" type="hidden" value={course.id} />
                    <input name="returnTo" type="hidden" value={`/courses/${course.slug}/enroll`} />
                    <button
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                      style={TEAL_BUTTON_STYLE}
                      type="submit"
                    >
                      <CheckCircle2 className="size-4" />
                      <span>
                        {isFreeCourse
                          ? isBn ? "ফ্রি এনরোলমেন্ট নিশ্চিত করুন" : "Confirm free enrollment"
                          : isBn ? "নিশ্চিত করুন ও পেমেন্টে যান" : "Confirm & pay"}
                      </span>
                    </button>
                  </form>
                </div>
              )}

              <ul className="mt-5 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Clock className="size-3.5 text-teal-600" />
                  <span>
                    {isBn ? "নিজের সুবিধামতো সময়ে শিখুন" : "Self-paced member portal access"}
                  </span>
                </li>
                {course.certificateEnabled ? (
                  <li className="flex items-center gap-2">
                    <Award className="size-3.5 text-teal-600" />
                    <span>
                      {isBn ? "সম্পন্ন করলে সার্টিফিকেট" : "Certificate upon completion"}
                    </span>
                  </li>
                ) : null}
                <li className="flex items-center gap-2">
                  <ShieldCheck className="size-3.5 text-teal-600" />
                  <span>
                    {isBn ? "সুরক্ষিত ও যাচাইকৃত এনরোলমেন্ট" : "Protected & audited enrollment"}
                  </span>
                </li>
              </ul>
            </Card>
          </aside>
        </div>
      </main>
    </PublicShell>
  );
}
