import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  ListChecks,
  Lock,
  Plus,
  Radio,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import type { WellnessProgramStatus } from "@/generated/prisma/client";
import { ProgramCoverImagePicker } from "@/components/programs/program-cover-image-picker";
import { ProgramDetailTabs, type ProgramDetailTabKey } from "@/components/programs/program-detail-tabs";
import { ProgramHealthAnalyticsStudio } from "@/components/programs/program-health-analytics-studio";
import { ProgramLiveSessionsManager } from "@/components/programs/program-live-sessions-manager";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { getAllGroupRoomCounts } from "@/lib/programs/group-call-realtime";
import { loadProgramHealthLogs } from "@/lib/programs/health-logs-server";
import { parseProgramDescription } from "@/lib/programs/program-content";
import { cn } from "@/lib/utils";
import {
  hasBroadWellnessScope,
  wellnessDateInput,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

function statusBadgeVariant(status: WellnessProgramStatus): "success" | "warning" | "secondary" {
  if (status === "ACTIVE") return "success";
  if (status === "DRAFT") return "warning";
  return "secondary";
}

function participantBadgeVariant(status: string): "success" | "warning" | "info" | "secondary" {
  if (status === "ACTIVE") return "success";
  if (status === "PAUSED") return "warning";
  if (status === "COMPLETED") return "info";
  return "secondary";
}

function participantState(status: string, pausedAt: Date | null): string {
  return status === "ACTIVE" && pausedAt ? "PAUSED" : status;
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "M"
  );
}

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground";

const TEXTAREA_CLASS =
  "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

export default async function WellnessProgramDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ error?: string; success?: string; participantPage?: string; tab?: string }>;
}) {
  const [{ programId }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;
  const isBn = locale === "bn";
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const canManageAll = canManage && hasBroadWellnessScope(session.user, "healthcare.wellness.program.manage");
  const accessWhere = wellnessProgramAccessWhere(session.user);

  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, accessWhere] },
    include: {
      coach: { select: { id: true, name: true, email: true } },
      milestones: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }], take: 100 },
      liveSessions: {
        include: { host: { select: { name: true } } },
        orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
        take: 100,
      },
    },
  });
  if (!program) notFound();
  const roomCounts = getAllGroupRoomCounts();

  const pageSize = 25;
  const requestedPage = Number.parseInt(query.participantPage ?? "1", 10);
  const participantPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const skip = (participantPage - 1) * pageSize;

  const coachesPromise = canManage
    ? canManageAll
      ? db.user.findMany({
          where: {
            status: "ACTIVE",
            isSuperAdmin: false,
            roles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      allowed: true,
                      permission: { key: "healthcare.wellness.program.manage" },
                    },
                  },
                },
              },
            },
          },
          select: { id: true, name: true, email: true },
          orderBy: { name: "asc" },
          take: 100,
        })
      : Promise.resolve([{ id: session.user.id, name: session.user.name, email: session.user.email }])
    : Promise.resolve([]);

  const [
    coaches,
    activeCount,
    pausedCount,
    completedCount,
    participantCount,
    progressAggregate,
    checkInCount,
    participants,
    programHealthLogs,
    allEnrollmentsForHealth,
  ] = await Promise.all([
    coachesPromise,
    db.wellnessEnrollment.count({ where: { programId, status: "ACTIVE", pausedAt: null } }),
    db.wellnessEnrollment.count({ where: { programId, status: "ACTIVE", pausedAt: { not: null } } }),
    db.wellnessEnrollment.count({ where: { programId, status: "COMPLETED" } }),
    db.wellnessEnrollment.count({ where: { programId } }),
    db.wellnessEnrollment.aggregate({ where: { programId }, _avg: { progressPercent: true } }),
    db.wellnessCheckIn.count({ where: { enrollment: { is: { programId } } } }),
    db.wellnessEnrollment.findMany({
      where: { programId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
        currentMilestone: { select: { id: true, title: true, titleBn: true } },
        _count: { select: { checkIns: true } },
      },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      skip,
      take: pageSize,
    }),
    loadProgramHealthLogs(programId),
    db.wellnessEnrollment.findMany({
      where: { programId, status: { not: "CANCELLED" } },
      select: {
        id: true,
        userId: true,
        status: true,
        user: { select: { name: true, email: true, phone: true } },
      },
      orderBy: { enrolledAt: "asc" },
      take: 250,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(participantCount / pageSize));
  const averageProgress = Math.round(progressAggregate._avg.progressPercent ?? 0);
  const activeMilestones = program.milestones.filter((item) => item.isActive).length;
  const coachOptions =
    program.coach && !coaches.some((coach) => coach.id === program.coach?.id)
      ? [program.coach, ...coaches]
      : coaches;

  const isFree = Number(program.price) <= 0;
  const displayTitle = isBn ? program.nameBn || program.name : program.name;
  const displaySummary = isBn ? program.summaryBn || program.summary : program.summary;
  const parsedContent = parseProgramDescription(program.description);
  const liveNowSessions = program.liveSessions.filter((s) => s.status === "LIVE");
  const scheduledSessions = program.liveSessions.filter((s) => s.status === "SCHEDULED");
  const primaryLiveRoom = liveNowSessions[0] ?? scheduledSessions[0] ?? null;

  const requestedTab = query.tab;
  const defaultTab: ProgramDetailTabKey =
    requestedTab === "live" ||
    requestedTab === "health" ||
    requestedTab === "subscribers" ||
    requestedTab === "milestones" ||
    (requestedTab === "settings" && canManage)
      ? requestedTab
      : query.participantPage
        ? "subscribers"
        : "live";

  const healthContent = (
    <ProgramHealthAnalyticsStudio
      canManage={canManage}
      enrollments={allEnrollmentsForHealth}
      initialLogs={programHealthLogs}
      liveSessions={program.liveSessions.map((s) => ({
        id: s.id,
        title: s.title,
        scheduledAt: s.scheduledAt.toISOString(),
      }))}
      programId={program.id}
      programName={program.name}
    />
  );

  const liveContent = (
    <ProgramLiveSessionsManager
      canManage={canManage}
      initialSessions={program.liveSessions.map((item) => ({
        id: item.id,
        programId: item.programId,
        title: item.title,
        titleBn: item.titleBn,
        description: item.description,
        scheduledAt: item.scheduledAt.toISOString(),
        durationMinutes: item.durationMinutes,
        provider: item.provider,
        roomCode: item.roomCode,
        meetingUrl: item.meetingUrl,
        recordingUrl: item.recordingUrl,
        status: item.status,
        maxParticipants: item.maxParticipants,
        hostName: item.host?.name ?? program.coach?.name ?? "Host",
        activeCount: roomCounts[item.roomCode] ?? 0,
      }))}
      programId={program.id}
      programName={program.name}
    />
  );

  const subscribersContent = (
    <div className="space-y-5">
      {canManage ? (
        <Card className="border-emerald-200/80 shadow-2xs dark:border-emerald-900/70">
          <CardHeader className="border-b border-border/70 bg-emerald-50/35 pb-4 dark:bg-emerald-950/15">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <UserPlus className="size-4" />
              </span>
              <div>
                <CardTitle className="text-base">{isBn ? "সদস্য অ্যাসাইন করুন" : "Assign member"}</CardTitle>
                <CardDescription className="text-xs">
                  {isBn
                    ? "সক্রিয় সদস্যের email বা phone দিয়ে লক্ষ্য ও target date সহ যুক্ত করুন।"
                    : "Enroll an active member by email or phone with a goal and optional target date."}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <form
              action={`/api/admin/healthcare/programs/${program.id}/enrollments`}
              className="grid gap-3.5 md:grid-cols-12 md:items-end"
              method="post"
            >
              <label className="space-y-1.5 text-xs font-semibold text-foreground md:col-span-4">
                <span>{isBn ? "Email অথবা Phone *" : "Email or phone *"}</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={254}
                  name="identifier"
                  placeholder="member@example.com or 017..."
                  required
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-foreground md:col-span-4">
                <span>{isBn ? "লক্ষ্য" : "Goal"}</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={300}
                  name="goal"
                  placeholder="e.g. Reduce HbA1c, improve daily sleep"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-foreground md:col-span-2">
                <span>{isBn ? "টার্গেট তারিখ" : "Target date"}</span>
                <input className={INPUT_CLASS} name="targetDate" type="date" />
              </label>
              <div className="md:col-span-2">
                <button
                  className="ui-button ui-button-primary h-10 w-full cursor-pointer justify-center"
                  type="submit"
                >
                  {isBn ? "অ্যাসাইন করুন" : "Assign member"}
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="overflow-hidden border-border shadow-2xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 pb-4">
          <div>
            <CardTitle className="text-base">{isBn ? "অংশগ্রহণকারী অপারেশন" : "Participant operations"}</CardTitle>
            <CardDescription className="text-xs">
              {isBn
                ? "প্রতিটি সদস্য খুলে লক্ষ্য, মাইলস্টোন, status এবং check-in history পরিচালনা করুন।"
                : "Open a participant to manage goals, milestones, lifecycle state, and check-in history."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="success">{activeCount} active</Badge>
            {pausedCount > 0 ? <Badge variant="warning">{pausedCount} paused</Badge> : null}
            {completedCount > 0 ? <Badge variant="info">{completedCount} completed</Badge> : null}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {participants.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Users className="size-6" />
              </span>
              <p className="text-sm font-semibold text-foreground">
                {isBn ? "এখনো কোনো সদস্য যুক্ত হয়নি" : "No subscribers enrolled yet"}
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {isBn
                  ? "উপরের ফর্ম দিয়ে সদস্য অ্যাসাইন করুন অথবা পাবলিক লিংক শেয়ার করুন।"
                  : "Assign a member above or share the public program link so patients can subscribe."}
              </p>
            </div>
          ) : (
            <Table className="rounded-none border-0">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{isBn ? "সদস্য" : "Member"}</TableHead>
                  <TableHead>{isBn ? "লক্ষ্য" : "Goal"}</TableHead>
                  <TableHead>{isBn ? "মাইলস্টোন" : "Milestone"}</TableHead>
                  <TableHead className="w-[160px]">{isBn ? "অগ্রগতি" : "Progress"}</TableHead>
                  <TableHead>{isBn ? "পরবর্তী চেক-ইন" : "Next check-in"}</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">{isBn ? "অ্যাকশন" : "Action"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {participants.map((enrollment) => {
                  const state = participantState(enrollment.status, enrollment.pausedAt);
                  return (
                    <TableRow key={enrollment.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                            {initials(enrollment.user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {enrollment.user.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {enrollment.user.email ?? enrollment.user.phone ?? "—"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                        {enrollment.goal ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {enrollment.currentMilestone
                          ? isBn
                            ? enrollment.currentMilestone.titleBn || enrollment.currentMilestone.title
                            : enrollment.currentMilestone.title
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                            <span>{enrollment.progressPercent}%</span>
                          </div>
                          <Progress className="h-2" value={enrollment.progressPercent} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium text-foreground">
                          {wellnessDateInput(enrollment.nextCheckInAt) || "—"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {enrollment._count.checkIns} {isBn ? "চেক-ইন" : "check-ins"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={participantBadgeVariant(state)}>{state}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          className="ui-button ui-button-secondary inline-flex h-8 items-center px-3 text-xs"
                          href={`/admin/healthcare/programs/${program.id}/participants/${enrollment.id}`}
                        >
                          {isBn ? "খুলুন" : "Open"}
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/15 px-5 py-3 text-xs">
              <span className="font-medium text-muted-foreground">
                {isBn
                  ? `পৃষ্ঠা ${participantPage} / ${totalPages} (মোট ${participantCount})`
                  : `Page ${participantPage} of ${totalPages} (${participantCount} total)`}
              </span>
              <div className="flex items-center gap-2">
                {participantPage > 1 ? (
                  <Link
                    className="ui-button ui-button-secondary h-8 px-3 text-xs"
                    href={`/admin/healthcare/programs/${program.id}?tab=subscribers&participantPage=${participantPage - 1}`}
                  >
                    {isBn ? "আগের" : "Previous"}
                  </Link>
                ) : null}
                {participantPage < totalPages ? (
                  <Link
                    className="ui-button ui-button-secondary h-8 px-3 text-xs"
                    href={`/admin/healthcare/programs/${program.id}?tab=subscribers&participantPage=${participantPage + 1}`}
                  >
                    {isBn ? "পরের" : "Next"}
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );

  const milestonesContent = (
    <div className="space-y-5">
      {/* Program Highlights / Audience Preview */}
      {parsedContent.meta.whyJoin ||
      parsedContent.meta.whoBenefits.length > 0 ||
      parsedContent.meta.outcomes.length > 0 ? (
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-card to-card shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/20">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-emerald-700 dark:text-emerald-400" />
              <CardTitle className="text-base">
                {isBn ? "কেন যুক্ত হবেন ও কারা উপকৃত হবেন" : "Why Join & Who Will Benefit"}
              </CardTitle>
            </div>
            {parsedContent.meta.whyJoin ? (
              <CardDescription className="text-sm leading-relaxed text-foreground/85">
                {parsedContent.meta.whyJoin}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {parsedContent.meta.whoBenefits.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {isBn ? "কাদের জন্য উপকারী" : "Who Benefits Most"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {parsedContent.meta.whoBenefits.map((tag) => (
                    <Badge
                      className="border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                      key={tag}
                      variant="outline"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
            {parsedContent.meta.outcomes.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {isBn ? "যা পাবেন" : "What Subscribers Get"}
                </p>
                <ul className="space-y-1.5 text-xs text-foreground">
                  {parsedContent.meta.outcomes.map((item) => (
                    <li className="flex items-start gap-2" key={item}>
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Milestones Card */}
      <Card className="overflow-hidden border-border shadow-2xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 pb-4">
          <div>
            <CardTitle className="text-base">{isBn ? "প্রোগ্রাম মাইলস্টোন" : "Program milestones"}</CardTitle>
            <CardDescription className="text-xs">
              {isBn
                ? "সদস্যের জন্য ধাপে ধাপে অর্জনযোগ্য ফলাফল নির্ধারণ করুন।"
                : "Define clear outcomes members can work through step by step."}
            </CardDescription>
          </div>
          <Badge variant="outline">
            {activeMilestones} / {program.milestones.length} active
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4 p-5">
          {program.milestones.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
              <ListChecks className="mx-auto size-7 text-muted-foreground" />
              <p className="mt-2 text-sm font-semibold text-foreground">
                {isBn ? "এখনো কোনো মাইলস্টোন যোগ করা হয়নি" : "No milestones yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {isBn
                  ? "নিচের ফর্ম থেকে প্রথম ধাপটি যোগ করুন।"
                  : "Add the first measurable step below to guide subscribers."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {program.milestones.map((milestone, index) => (
                <div
                  className={cn(
                    "rounded-2xl border border-border bg-card p-4 transition",
                    milestone.isActive ? "hover:border-emerald-300 dark:hover:border-emerald-800" : "opacity-65",
                  )}
                  key={milestone.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xs font-extrabold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-foreground">
                            {isBn ? milestone.titleBn || milestone.title : milestone.title}
                          </h4>
                          <Badge variant={milestone.isActive ? "success" : "secondary"}>
                            {milestone.isActive ? "ACTIVE" : "INACTIVE"}
                          </Badge>
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {milestone.targetDay == null
                              ? isBn
                                ? "নির্দিষ্ট দিন নেই"
                                : "No target day"
                              : isBn
                                ? `${milestone.targetDay} দিনের মধ্যে`
                                : `Day ${milestone.targetDay}`}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {milestone.description ||
                            (isBn ? "কোনো নির্দেশনা যোগ করা হয়নি।" : "No milestone guidance added.")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {canManage ? (
                    <details className="group mt-3 border-t border-border/70 pt-3">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400">
                        <span>{isBn ? "সম্পাদনা করুন" : "Edit milestone"}</span>
                        <ChevronDown className="size-3.5 transition group-open:rotate-180" />
                      </summary>
                      <form
                        action={`/api/admin/healthcare/programs/${program.id}/milestones/${milestone.id}`}
                        className="mt-3 grid gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2"
                        method="post"
                      >
                        <label className="space-y-1 text-xs font-semibold text-foreground">
                          <span>Title (English)</span>
                          <input className={INPUT_CLASS} defaultValue={milestone.title} maxLength={160} name="title" required />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-foreground">
                          <span>শিরোনাম (বাংলা)</span>
                          <input className={INPUT_CLASS} defaultValue={milestone.titleBn ?? ""} maxLength={160} name="titleBn" />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-foreground">
                          <span>{isBn ? "টার্গেট দিন" : "Target day"}</span>
                          <input className={INPUT_CLASS} defaultValue={milestone.targetDay ?? ""} max={3650} min={0} name="targetDay" type="number" />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-foreground">
                          <span>{isBn ? "অর্ডার" : "Order"}</span>
                          <input className={INPUT_CLASS} defaultValue={milestone.displayOrder} max={100000} min={0} name="displayOrder" type="number" />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
                          <span>{isBn ? "নির্দেশনা" : "Guidance"}</span>
                          <textarea className={TEXTAREA_CLASS} defaultValue={milestone.description ?? ""} maxLength={1000} name="description" rows={2} />
                        </label>
                        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                            <input defaultChecked={milestone.isActive} name="isActive" type="checkbox" value="true" />
                            <span>{isBn ? "সক্রিয় মাইলস্টোন" : "Active milestone"}</span>
                          </label>
                          <button className="ui-button ui-button-primary h-9 cursor-pointer px-4 text-xs" type="submit">
                            {isBn ? "মাইলস্টোন সেভ" : "Save milestone"}
                          </button>
                        </div>
                      </form>
                    </details>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          {canManage ? (
            <details
              className="group rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/30 p-4 dark:border-emerald-800 dark:bg-emerald-950/15"
              open={!program.milestones.length}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                    <Plus className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {isBn ? "নতুন মাইলস্টোন যোগ করুন" : "Add milestone"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isBn
                        ? "প্রোগ্রাম প্ল্যানে একটি পরিমাপযোগ্য ধাপ যোগ করুন"
                        : "Add a measurable step to the program plan"}
                    </p>
                  </div>
                </div>
                <ChevronDown className="size-4 text-muted-foreground transition group-open:rotate-180" />
              </summary>

              <form
                action={`/api/admin/healthcare/programs/${program.id}/milestones`}
                className="mt-4 grid gap-3.5 border-t border-emerald-200/70 pt-4 sm:grid-cols-2 dark:border-emerald-900"
                method="post"
              >
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>Title (English) *</span>
                  <input className={INPUT_CLASS} maxLength={160} name="title" placeholder="e.g. Week 1 Habit Audit" required />
                </label>
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>শিরোনাম (বাংলা)</span>
                  <input className={INPUT_CLASS} maxLength={160} name="titleBn" placeholder="ঐচ্ছিক বাংলা শিরোনাম" />
                </label>
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{isBn ? "টার্গেট দিন" : "Target day"}</span>
                  <input className={INPUT_CLASS} max={3650} min={0} name="targetDay" placeholder="e.g. 7" type="number" />
                </label>
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{isBn ? "অর্ডার" : "Order"}</span>
                  <input className={INPUT_CLASS} defaultValue={program.milestones.length} max={100000} min={0} name="displayOrder" type="number" />
                </label>
                <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>{isBn ? "নির্দেশনা" : "Guidance"}</span>
                  <textarea
                    className={TEXTAREA_CLASS}
                    maxLength={1000}
                    name="description"
                    placeholder="What should the member complete in this milestone?"
                    rows={3}
                  />
                </label>
                <div className="flex justify-end sm:col-span-2">
                  <button className="ui-button ui-button-primary h-10 cursor-pointer px-5 text-xs" type="submit">
                    <Plus className="mr-1.5 size-4" />
                    {isBn ? "মাইলস্টোন যোগ করুন" : "Add milestone"}
                  </button>
                </div>
              </form>
            </details>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );

  const settingsContent = canManage ? (
    <form action={`/api/admin/healthcare/programs/${program.id}`} className="space-y-5" method="post">
      <Card className="border-border shadow-2xs">
        <CardHeader className="border-b border-border/70 bg-muted/20 pb-4">
          <CardTitle className="text-base">{isBn ? "মৌলিক তথ্য ও দায়িত্ব" : "Basic info & ownership"}</CardTitle>
          <CardDescription className="text-xs">
            {isBn ? "প্রোগ্রামের নাম, URL slug, স্ট্যাটাস এবং লিড ডাক্তার/কোচ।" : "Program title, public URL slug, publishing status, and lead doctor or coach."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Name (English) *</span>
            <input className={INPUT_CLASS} defaultValue={program.name} maxLength={140} name="name" required />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>নাম (বাংলা)</span>
            <input className={INPUT_CLASS} defaultValue={program.nameBn ?? ""} maxLength={140} name="nameBn" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Slug *</span>
            <input className={INPUT_CLASS} defaultValue={program.slug} maxLength={100} name="slug" required />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Status</span>
            <select className={INPUT_CLASS} defaultValue={program.status} name="status">
              <option value="DRAFT">DRAFT</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
            <span>{isBn ? "লিড ডাক্তার / কোচ" : "Lead doctor / coach"}</span>
            <select className={INPUT_CLASS} defaultValue={program.coachUserId ?? ""} name="coachUserId">
              <option value="">—</option>
              {coachOptions.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {coach.name}
                  {coach.email ? ` · ${coach.email}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-3 border-t border-border/70 pt-4">
            <ProgramCoverImagePicker
              defaultValue={parsedContent.meta.coverImageUrl}
              name="coverImageUrl"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-2xs">
        <CardHeader className="border-b border-border/70 bg-muted/20 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">{isBn ? "সময়সূচি ও সাবস্ক্রিপশন ফি" : "Schedule & subscription pricing"}</CardTitle>
              <CardDescription className="text-xs">
                {isBn
                  ? "সময়কাল, চেক-ইন ব্যবধান এবং প্রোগ্রামের ফি নির্ধারণ করুন।"
                  : "Set program duration, check-in cadence, schedule dates, and subscription price."}
              </CardDescription>
            </div>
            {participantCount > 0 ? (
              <Badge variant="warning">
                <Lock className="mr-1 size-3" />
                Price locked ({participantCount} enrolled)
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "সময়কাল (দিন)" : "Duration (days)"}</span>
            <input className={INPUT_CLASS} defaultValue={program.durationDays} max={3650} min={1} name="durationDays" type="number" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "চেক-ইন ব্যবধান (দিন)" : "Check-in cadence (days)"}</span>
            <input className={INPUT_CLASS} defaultValue={program.checkInCadenceDays} max={365} min={1} name="checkInCadenceDays" type="number" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "প্রদর্শন অর্ডার" : "Display order"}</span>
            <input className={INPUT_CLASS} defaultValue={program.displayOrder} max={100000} min={0} name="displayOrder" type="number" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "প্রোগ্রাম ফি" : "Program fee"}</span>
            <input
              className={INPUT_CLASS}
              defaultValue={Number(program.price).toFixed(2)}
              disabled={participantCount > 0}
              min="0"
              name="price"
              step="0.01"
              type="number"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "মুদ্রা" : "Currency"}</span>
            <input
              className={INPUT_CLASS}
              defaultValue={program.currency}
              disabled={participantCount > 0}
              maxLength={3}
              name="currency"
              pattern="[A-Za-z]{3}"
            />
          </label>
          {participantCount > 0 ? <input name="price" type="hidden" value={Number(program.price).toFixed(2)} /> : null}
          {participantCount > 0 ? <input name="currency" type="hidden" value={program.currency} /> : null}
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "শুরুর তারিখ" : "Start date"}</span>
            <input className={INPUT_CLASS} defaultValue={wellnessDateInput(program.startDate)} name="startDate" type="date" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>{isBn ? "শেষ তারিখ" : "End date"}</span>
            <input className={INPUT_CLASS} defaultValue={wellnessDateInput(program.endDate)} name="endDate" type="date" />
          </label>
        </CardContent>
      </Card>

      <Card className="border-border shadow-2xs">
        <CardHeader className="border-b border-border/70 bg-muted/20 pb-4">
          <CardTitle className="text-base">{isBn ? "বিস্তারিত বিবরণ ও সদস্য নির্দেশনা" : "Summary & member guidance"}</CardTitle>
          <CardDescription className="text-xs">
            {isBn
              ? "পাবলিক পেজ এবং সদস্য ড্যাশবোর্ডে এই তথ্য দেখানো হবে।"
              : "Shown on the public program landing page and inside the subscriber dashboard."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 p-5 lg:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Summary (English)</span>
            <textarea className={TEXTAREA_CLASS} defaultValue={program.summary ?? ""} maxLength={500} name="summary" rows={3} />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>সারাংশ (বাংলা)</span>
            <textarea className={TEXTAREA_CLASS} defaultValue={program.summaryBn ?? ""} maxLength={500} name="summaryBn" rows={3} />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Description / member guidance (English)</span>
            <textarea className={TEXTAREA_CLASS} defaultValue={parsedContent.body} maxLength={5000} name="description" rows={5} />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>বিস্তারিত / সদস্য নির্দেশনা (বাংলা)</span>
            <textarea className={TEXTAREA_CLASS} defaultValue={program.descriptionBn ?? ""} maxLength={5000} name="descriptionBn" rows={5} />
          </label>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-2xs">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
          <input defaultChecked={program.allowSelfEnrollment} name="allowSelfEnrollment" type="checkbox" value="true" />
          <span>{isBn ? "সদস্য নিজে প্রোগ্রামে সাবস্ক্রাইব করতে পারবে" : "Allow member self-enrollment"}</span>
        </label>
        <button className="ui-button ui-button-primary h-10 cursor-pointer px-6" type="submit">
          {isBn ? "পরিবর্তন সেভ করুন" : "Save changes"}
        </button>
      </div>
    </form>
  ) : undefined;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            className="inline-flex items-center gap-1.5 font-semibold text-foreground transition hover:text-emerald-700"
            href="/admin/healthcare/programs"
          >
            <ArrowLeft className="size-3.5" />
            {isBn ? "সব প্রোগ্রাম" : "All programs"}
          </Link>
          <span>/</span>
          <Link className="hover:text-foreground" href="/admin">
            Admin
          </Link>
          <span>/</span>
          <span className="truncate font-medium text-foreground">{displayTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="ui-button ui-button-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            href="/admin/healthcare/programs/live"
          >
            <Radio className="size-3.5 text-rose-500" />
            Live Classes Hub
          </Link>
          <Link
            className="ui-button ui-button-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            href={`/programs/${program.slug}`}
            target="_blank"
          >
            <ExternalLink className="size-3.5" />
            {isBn ? "পাবলিক পেজ" : "View Public Page"}
          </Link>
        </div>
      </div>

      {/* Hero Masthead Card */}
      <section className="overflow-hidden rounded-3xl border border-emerald-900/20 bg-gradient-to-br from-[#0C2E28] via-emerald-900 to-teal-800 p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                className={cn(
                  "border-0 text-[11px] font-bold uppercase tracking-wide",
                  program.status === "ACTIVE"
                    ? "bg-emerald-400/25 text-emerald-100"
                    : program.status === "DRAFT"
                      ? "bg-amber-400/25 text-amber-100"
                      : "bg-white/15 text-white",
                )}
                variant={statusBadgeVariant(program.status)}
              >
                {program.status === "ACTIVE" ? (isBn ? "প্রকাশিত" : "PUBLISHED") : program.status}
              </Badge>

              <span className="rounded-full bg-white px-3 py-0.5 text-xs font-extrabold text-emerald-950">
                {isFree ? (isBn ? "ফ্রি প্রোগ্রাম" : "FREE") : formatMoney(program.price, program.currency)}
              </span>

              {liveNowSessions.length > 0 ? (
                <Badge className="border-0 bg-rose-600 text-[11px] font-bold text-white">
                  <Radio className="mr-1 size-3 animate-pulse" />
                  {liveNowSessions.length} LIVE NOW
                </Badge>
              ) : null}
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{displayTitle}</h1>
              {displaySummary ? (
                <p className="text-sm leading-relaxed text-emerald-100/90">{displaySummary}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-emerald-100/85">
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5 text-emerald-300" />
                {isBn ? "ডাক্তার / কোচ:" : "Lead:"} <strong className="text-white">{program.coach?.name ?? "—"}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-emerald-300" />
                {program.durationDays} {isBn ? "দিন" : "days"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-emerald-300" />
                {isBn ? `চেক-ইন: প্রতি ${program.checkInCadenceDays} দিন` : `Check-in: every ${program.checkInCadenceDays}d`}
              </span>
              {wellnessDateInput(program.startDate) ? (
                <span className="inline-flex items-center gap-1.5">
                  {wellnessDateInput(program.startDate)}
                  {wellnessDateInput(program.endDate) ? ` → ${wellnessDateInput(program.endDate)}` : ""}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-300" />
                {program.allowSelfEnrollment
                  ? isBn
                    ? "স্ব-নিবন্ধন চালু"
                    : "Self-enrollment open"
                  : isBn
                    ? "শুধু ইনভাইট"
                    : "Invite only"}
              </span>
            </div>

            {primaryLiveRoom ? (
              <div className="pt-2">
                <Link
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold shadow-sm transition sm:text-sm",
                    primaryLiveRoom.status === "LIVE"
                      ? "bg-rose-600 text-white hover:bg-rose-500"
                      : "bg-white text-emerald-950 hover:bg-emerald-50",
                  )}
                  href={`/programs/live/${primaryLiveRoom.roomCode}`}
                >
                  <Video className="size-4" />
                  {primaryLiveRoom.status === "LIVE"
                    ? isBn
                      ? "লাইভে জয়েন করুন"
                      : "Join Live Room"
                    : isBn
                      ? "পরবর্তী লাইভ রুম"
                      : "Open Live Room"}
                </Link>
              </div>
            ) : null}
          </div>

          {parsedContent.meta.coverImageUrl ? (
            <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-black/20 shadow-xl lg:w-[320px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt={displayTitle}
                className="aspect-[16/9] w-full object-cover"
                src={parsedContent.meta.coverImageUrl}
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* 4-Card KPI Strip */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/90 shadow-2xs">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                {isBn ? "মোট সাবস্ক্রাইবার" : "Active Subscribers"}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{activeCount}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {participantCount} total · {pausedCount} paused · {completedCount} done
              </p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Users className="size-5" />
            </span>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "border-border/90 shadow-2xs",
            liveNowSessions.length > 0 ? "border-rose-300 bg-rose-50/35 dark:border-rose-900 dark:bg-rose-950/15" : "",
          )}
        >
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                {isBn ? "লাইভ ক্লাস" : "Live Classes"}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{program.liveSessions.length}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {liveNowSessions.length} live now · {scheduledSessions.length} scheduled
              </p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              <Video className="size-5" />
            </span>
          </CardContent>
        </Card>

        <Card className="border-border/90 shadow-2xs">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {isBn ? "গড় অগ্রগতি" : "Avg. Progress"}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{averageProgress}%</p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                <TrendingUp className="size-5" />
              </span>
            </div>
            <Progress className="h-1.5" value={averageProgress} />
          </CardContent>
        </Card>

        <Card className="border-border/90 shadow-2xs">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                {isBn ? "চেক-ইন রেকর্ড" : "Check-ins Recorded"}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{checkInCount}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {activeMilestones} active milestone{activeMilestones === 1 ? "" : "s"}
              </p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <ListChecks className="size-5" />
            </span>
          </CardContent>
        </Card>
      </section>

      {/* Main Tabbed Workspace */}
      <ProgramDetailTabs
        canManage={canManage}
        defaultTab={defaultTab}
        healthContent={healthContent}
        healthLogCount={programHealthLogs.length}
        isBn={isBn}
        liveContent={liveContent}
        liveCount={program.liveSessions.length}
        liveNowCount={liveNowSessions.length}
        milestoneCount={program.milestones.length}
        milestonesContent={milestonesContent}
        settingsContent={settingsContent}
        subscriberCount={participantCount}
        subscribersContent={subscribersContent}
      />
    </div>
  );
}
