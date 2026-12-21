import Link from "next/link";
import { Award, CheckCircle2, Clock, Download, ExternalLink, PlayCircle } from "lucide-react";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  EmptyState,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getEnrollmentCertificateEligibility } from "@/lib/learning/certificate";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [session, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/learning/certificates"),
    searchParams,
  ]);

  const enrollments = await db.courseEnrollment.findMany({
    where: {
      userId: session.user.id,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    include: {
      certificate: true,
      course: {
        include: {
          modules: {
            where: { isPublished: true },
            include: {
              lessons: {
                where: { isPublished: true },
                select: { id: true },
                orderBy: { position: "asc" },
                take: 1,
              },
            },
            orderBy: { position: "asc" },
            take: 1,
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const evaluated = (
    await Promise.all(
      enrollments.map(async (enrollment) => {
        const res = await getEnrollmentCertificateEligibility(enrollment.id);
        return res ? { enrollment, eligibility: res.eligibility } : null;
      }),
    )
  ).filter((item): item is NonNullable<typeof item> => item !== null);

  const readyOrIssued = evaluated.filter(
    (item) => item.eligibility.eligible || item.enrollment.certificate?.status === "REVOKED",
  );
  const inProgress = evaluated.filter(
    (item) =>
      !item.eligibility.eligible &&
      item.eligibility.certificateEnabled &&
      item.enrollment.certificate?.status !== "REVOKED",
  );
  const readyCount = readyOrIssued.filter((item) => item.eligibility.eligible).length;
  const issuedCount = readyOrIssued.filter(
    (item) => item.enrollment.certificate?.status === "ISSUED",
  ).length;

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        actions={
          <ButtonLink href="/dashboard/learning/courses" icon="learning" variant="secondary">
            My courses
          </ButtonLink>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Learning" },
          { label: "Certificates" },
        ]}
        description="Download verified PDF certificates once an instructor marks the course finished and you complete all lessons, quizzes, and required tasks."
        eyebrow="Learning"
        title="Certificates"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <MemberStatStrip
        ariaLabel="Certificates summary"
        items={[
          {
            label: "Unlocked / ready",
            value: String(readyCount),
            helper: "Available for PDF download",
            icon: "shield",
            tone: "success",
          },
          {
            label: "Issued credentials",
            value: String(issuedCount),
            helper: "Verified certificate IDs",
            icon: "check",
            tone: "learning",
          },
          {
            label: "In progress",
            value: String(inProgress.length),
            helper: "Working toward unlock",
            icon: "activity",
            tone: "neutral",
          },
        ]}
      />

      <SectionCard
        description={`${readyOrIssued.length} certificate${readyOrIssued.length === 1 ? "" : "s"} available.`}
        title="Ready & issued certificates"
      >
        {readyOrIssued.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {readyOrIssued.map(({ enrollment, eligibility }) => {
              const cert = enrollment.certificate;
              const isRevoked = cert?.status === "REVOKED";
              return (
                <Card className="flex flex-col gap-3 p-5 shadow-2xs" key={enrollment.id}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Award className="size-5" />
                    </span>
                    <StatusBadge tone={isRevoked ? "danger" : "success"}>
                      {isRevoked ? "REVOKED" : cert?.status === "ISSUED" ? "ISSUED" : "READY"}
                    </StatusBadge>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Holy Life Certificate
                  </span>
                  <h2 className="text-base font-semibold leading-snug text-foreground">
                    {enrollment.course.title}
                  </h2>
                  {cert?.code ? (
                    <code className="w-fit rounded-md border border-border bg-secondary px-2.5 py-1 font-mono text-xs text-foreground">
                      {cert.code}
                    </code>
                  ) : (
                    <span className="w-fit rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                      Ready to generate on download
                    </span>
                  )}
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Lessons {eligibility.completedLessons}/{eligibility.totalLessons}
                    {eligibility.totalQuizzes > 0
                      ? ` · Quizzes ${eligibility.passedQuizzes}/${eligibility.totalQuizzes}`
                      : ""}
                    {eligibility.totalAssignments > 0
                      ? ` · Tasks ${eligibility.passedAssignments}/${eligibility.totalAssignments}`
                      : ""}
                  </p>
                  {!isRevoked ? (
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                      <a
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                        href={`/api/learning/certificates/${enrollment.id}/download`}
                        style={TEAL_BUTTON_STYLE}
                      >
                        <Download className="size-3.5" />
                        <span>Download PDF</span>
                      </a>
                      <a
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
                        href={`/api/learning/certificates/${enrollment.id}/download?preview=1`}
                        rel="noreferrer"
                        target="_blank"
                      >
                        <ExternalLink className="size-3.5" />
                        <span>Preview</span>
                      </a>
                      {cert?.code ? (
                        <Link
                          className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
                          href={`/verify-certificate/${encodeURIComponent(cert.code)}`}
                          target="_blank"
                        >
                          <span>Verify</span>
                        </Link>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      {cert.revokeReason ?? "This certificate has been revoked by an administrator."}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            action={
              <ButtonLink href="/dashboard/learning/courses" variant="secondary">
                My courses
              </ButtonLink>
            }
            description="Complete all videos, quizzes, and required tasks. Once an administrator marks the course finished, your downloadable PDF certificate unlocks here."
            icon="shield"
            title="No unlocked certificates yet"
          />
        )}
      </SectionCard>

      {inProgress.length > 0 ? (
        <SectionCard
          description="Track what remains before each course certificate unlocks."
          title="Requirements checklist"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {inProgress.map(({ enrollment, eligibility }) => {
              const firstLessonId = enrollment.course.modules[0]?.lessons[0]?.id ?? null;
              return (
                <Card className="flex flex-col gap-3 p-5 shadow-2xs" key={enrollment.id}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {enrollment.course.title}
                    </h3>
                    <StatusBadge tone="warning">LOCKED</StatusBadge>
                  </div>

                  <ul className="space-y-1.5 text-xs">
                    <li className="flex items-center gap-2">
                      {eligibility.paymentVerified ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Clock className="size-3.5 shrink-0 text-amber-500" />
                      )}
                      <span
                        className={cn(
                          eligibility.paymentVerified ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        Verified payment / access
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      {eligibility.courseFinished ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Clock className="size-3.5 shrink-0 text-amber-500" />
                      )}
                      <span
                        className={cn(
                          eligibility.courseFinished ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        Course marked finished by instructor
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      {eligibility.allLessonsCompleted ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Clock className="size-3.5 shrink-0 text-amber-500" />
                      )}
                      <span className="tabular-nums text-foreground/90">
                        Lessons completed: {eligibility.completedLessons}/{eligibility.totalLessons}
                      </span>
                    </li>
                    {eligibility.totalQuizzes > 0 ? (
                      <li className="flex items-center gap-2">
                        {eligibility.allQuizzesPassed ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <Clock className="size-3.5 shrink-0 text-amber-500" />
                        )}
                        <span className="tabular-nums text-foreground/90">
                          Quizzes passed: {eligibility.passedQuizzes}/{eligibility.totalQuizzes}
                        </span>
                      </li>
                    ) : null}
                    {eligibility.totalAssignments > 0 ? (
                      <li className="flex items-center gap-2">
                        {eligibility.allAssignmentsPassed ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <Clock className="size-3.5 shrink-0 text-amber-500" />
                        )}
                        <span className="tabular-nums text-foreground/90">
                          Required tasks passed: {eligibility.passedAssignments}/{eligibility.totalAssignments}
                        </span>
                      </li>
                    ) : null}
                  </ul>

                  {firstLessonId && eligibility.paymentVerified ? (
                    <Link
                      className="mt-auto inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-3 text-xs font-semibold text-foreground hover:bg-secondary"
                      href={`/courses/${enrollment.course.slug}/learn/${firstLessonId}`}
                    >
                      <PlayCircle className="size-3.5 text-teal-600" />
                      <span>Continue course</span>
                    </Link>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
