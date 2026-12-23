import Link from "next/link";
import { Award, BookOpen, ExternalLink, PlayCircle } from "lucide-react";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { getEnrollmentCertificateEligibility } from "@/lib/learning/certificate";
import { listStudentEnrollments } from "@/lib/learning/queries";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export async function StudentCourseList({
  userId,
  mode,
}: {
  userId: string;
  mode: "all" | "active" | "completed";
}) {
  const [enrollments, locale] = await Promise.all([
    listStudentEnrollments(userId, mode),
    getLocale(),
  ]);
  const certificateEligibilityMap = new Map<string, boolean>();
  await Promise.all(
    enrollments.map(async (enrollment) => {
      if (enrollment.course.isFinished && enrollment.course.certificateEnabled) {
        const res = await getEnrollmentCertificateEligibility(enrollment.id);
        certificateEligibilityMap.set(enrollment.id, Boolean(res?.eligibility.eligible));
      } else {
        certificateEligibilityMap.set(enrollment.id, false);
      }
    }),
  );
  const isBn = locale === "bn";
  const completedCount = enrollments.filter((item) => item.status === "COMPLETED").length;
  const averageProgress = enrollments.length
    ? Math.round(
        enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length,
      )
    : 0;

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        actions={
          <Link
            className="inline-flex h-9 items-center justify-center rounded-lg border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
            href="/courses"
            style={TEAL_BUTTON_STYLE}
          >
            {isBn ? "কোর্স দেখুন" : "Browse courses"}
          </Link>
        }
        breadcrumbs={[
          { label: isBn ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" },
          { label: isBn ? "লার্নিং" : "Learning" },
          { label: isBn ? "আমার কোর্সসমূহ" : "My courses" },
        ]}
        description={
          isBn
            ? "ভর্তি হওয়ার পর (পেইড কোর্সের ক্ষেত্রে যাচাইকৃত পেমেন্ট সম্পন্ন হলে) পাঠ ও ভিডিও চালু করুন।"
            : "Continue lessons after enrollment and, for paid courses, verified payment."
        }
        eyebrow={isBn ? "লার্নিং" : "Learning"}
        title={
          mode === "active"
            ? isBn ? "চলমান কোর্সসমূহ" : "Courses in progress"
            : mode === "completed"
              ? isBn ? "সম্পন্ন কোর্সসমূহ" : "Completed courses"
              : isBn ? "আমার কোর্সসমূহ" : "My courses"
        }
      />

      <MemberStatStrip
        ariaLabel={isBn ? "কোর্স সারাংশ" : "Courses summary"}
        items={[
          {
            label: isBn ? "মোট কোর্স" : "Courses in view",
            value: String(enrollments.length),
            helper:
              mode === "all"
                ? isBn ? "মোট এনরোলমেন্ট" : "Total enrollments"
                : isBn
                  ? `${mode} ভিউ`
                  : `${mode} view`,
            icon: "learning",
            tone: "learning",
          },
          {
            label: isBn ? "সম্পন্ন" : "Completed",
            value: String(completedCount),
            helper: isBn ? "সার্টিফিকেটের জন্য প্রস্তুত" : "Ready for certificate",
            icon: "check",
            tone: "success",
          },
          {
            label: isBn ? "গড় অগ্রগতি" : "Average progress",
            value: `${averageProgress}%`,
            helper: isBn ? "সব এনরোলকৃত কোর্সে" : "Across enrolled courses",
            icon: "activity",
            tone: "neutral",
          },
        ]}
      />

      <SectionCard
        description={
          isBn
            ? `${enrollments.length} টি কোর্স`
            : `${enrollments.length} course${enrollments.length === 1 ? "" : "s"}`
        }
        title={isBn ? "এনরোলমেন্ট তালিকা" : "Enrollments"}
      >
        {enrollments.length === 0 ? (
          <EmptyState
            action={
              <ButtonLink href="/courses">
                {isBn ? "কোর্স ব্রাউজ করুন" : "Browse courses"}
              </ButtonLink>
            }
            description={
              isBn
                ? "আপনার এনরোল করা কোর্সগুলো এখানে দেখা যাবে।"
                : "Your matching enrollments will appear here."
            }
            icon="learning"
            title={isBn ? "কোনো কোর্স নেই" : "No courses here"}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {enrollments.map((item) => {
              const firstLesson = item.course.modules.flatMap((module) => module.lessons)[0];
              const operational = item.status === "ACTIVE" || item.status === "COMPLETED";
              const title = localizedText(locale, item.course.title, item.course.titleBn);
              const categoryName = localizedText(
                locale,
                item.course.category.name,
                item.course.category.nameBn,
              );
              const instructorName = item.course.instructor
                ? localizedText(locale, item.course.instructor.name, item.course.instructor.nameBn)
                : isBn
                  ? "হলি লাইফ একাডেমি"
                  : "Holy Life Academy";

              return (
                <Card
                  className="group flex flex-col overflow-hidden border-border bg-card shadow-2xs transition-all hover:border-teal-500/50 hover:shadow-sm"
                  key={item.id}
                >
                  {/* 16:9 Course Poster */}
                  <div className="relative aspect-video w-full overflow-hidden border-b border-border bg-secondary">
                    {item.course.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt={title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        src={item.course.thumbnailUrl}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-950/90 to-slate-900 text-teal-100">
                        <BookOpen className="size-10 opacity-70" />
                      </div>
                    )}
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                      {item.course.isFinished ? (
                        <Badge variant="success">{isBn ? "সমাপ্ত" : "Finished"}</Badge>
                      ) : null}
                      <StatusBadge
                        tone={
                          item.status === "COMPLETED"
                            ? "success"
                            : item.status === "ACTIVE"
                              ? "info"
                              : "neutral"
                        }
                      >
                        {item.status === "COMPLETED"
                          ? isBn ? "সম্পন্ন" : "COMPLETED"
                          : item.status === "ACTIVE"
                            ? isBn ? "সক্রিয়" : "ACTIVE"
                            : item.status}
                      </StatusBadge>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="space-y-1">
                      <Badge className="text-[10.5px]" variant="secondary">
                        {categoryName}
                      </Badge>
                      <h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground">
                        {title}
                      </h2>
                      <p className="text-xs text-muted-foreground">{instructorName}</p>
                    </div>

                    <div className="mt-auto space-y-3 pt-1">
                      {item.paymentAccess.approvedBySuperAdmin ? (
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                            <span>{isBn ? "সুপার অ্যাডমিন কর্তৃক অনুমোদিত" : "Approved by Super Admin"}</span>
                          </div>
                          <ProgressBar
                            label={isBn ? "কোর্সের অগ্রগতি" : "Course progress"}
                            value={item.progressPercent}
                          />
                        </div>
                      ) : item.paymentAccess.allowed ? (
                        <ProgressBar
                          label={isBn ? "কোর্সের অগ্রগতি" : "Course progress"}
                          value={item.progressPercent}
                        />
                      ) : (
                        <p className="rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                          Verified payment is required before paid course lessons, quizzes and resources unlock.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {operational && firstLesson && item.paymentAccess.allowed ? (
                          <Link
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                            href={`/courses/${item.course.slug}/learn/${firstLesson.id}`}
                            style={TEAL_BUTTON_STYLE}
                          >
                            <PlayCircle className="size-3.5" />
                            <span>
                              {item.status === "COMPLETED"
                                ? isBn ? "পুনরায় দেখুন" : "Review course"
                                : isBn ? "শেখা চালিয়ে যান" : "Continue learning"}
                            </span>
                          </Link>
                        ) : operational && item.paymentAccess.requiresPayment ? (
                          item.paymentAccess.accountId ? (
                            <Link
                              className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                              href="/dashboard/payments"
                              style={TEAL_BUTTON_STYLE}
                            >
                              Complete payment
                            </Link>
                          ) : (
                            <form
                              action="/api/learning/payments/prepare"
                              className="flex-1"
                              method="post"
                            >
                              <input name="enrollmentId" type="hidden" value={item.id} />
                              <input name="returnTo" type="hidden" value="/dashboard/learning/courses" />
                              <button
                                className="inline-flex h-9 w-full items-center justify-center rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                                style={TEAL_BUTTON_STYLE}
                                type="submit"
                              >
                                Set up payment
                              </button>
                            </form>
                          )
                        ) : null}

                        <Link
                          className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                          href={`/courses/${item.course.slug}`}
                          title={isBn ? "কোর্সের বিস্তারিত ও প্রিভিউ" : "Course details & previews"}
                        >
                          <ExternalLink className="size-3.5" />
                          <span>{isBn ? "বিস্তারিত" : "Details"}</span>
                        </Link>

                        {certificateEligibilityMap.get(item.id) ? (
                          <a
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                            href={`/api/learning/certificates/${item.id}/download`}
                          >
                            <Award className="size-3.5 text-emerald-600" />
                            <span>{isBn ? "সার্টিফিকেট ডাউনলোড" : "Download certificate"}</span>
                          </a>
                        ) : item.certificate ? (
                          <Link
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                            href="/dashboard/learning/certificates"
                          >
                            <Award className="size-3.5 text-teal-600" />
                            <span>{isBn ? "সার্টিফিকেট" : "Certificate"}</span>
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
