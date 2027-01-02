import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { ClinicalStatStrip, DoctorHeroBanner, DoctorTodayQueueCard } from "@/components/clinical/doctor-ui";
import { DoctorVisitingFeeCard } from "@/components/clinical/doctor-visiting-fee-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  DashboardBarChart,
  DashboardDonutChart,
  DashboardFlowChart,
} from "@/components/ui/dashboard-charts";
import {
  appointmentAccessWhere,
  doctorAccessWhere,
  patientAccessWhere,
} from "@/lib/appointments/access";
import {
  addDaysToDateInput,
  dateInputToUtc,
  formatDisplayDate,
  formatDisplayTime,
  todayInDhaka,
  utcDateToInput,
} from "@/lib/appointments/time";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission, hidesMemberWorkspace, isDoctorUser } from "@/lib/auth/session";
import { blogPostAccessWhere } from "@/lib/blog/admin-access";
import { prescriptionAccessWhere } from "@/lib/clinical/access";
import { commerceOrderAccessWhere } from "@/lib/commerce/access";
import { formatMoney } from "@/lib/commerce/money";
import {
  auditBadgeVariant,
  formatAuditTimeDhaka,
} from "@/lib/dashboard/activity-audit-utils";
import { getDoctorEarningsSummary } from "@/lib/dashboard/earnings";
import { humanizeAuditTarget } from "@/lib/clinical/vitals-classification";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [session, query] = await Promise.all([
    requireAdminSession("/admin"),
    searchParams,
  ]);
  const hideMember = hidesMemberWorkspace(session.user);
  const isDoctor = isDoctorUser(session.user);
  const today = todayInDhaka();
  const todayUtc = dateInputToUtc(today);
  const windowDates = Array.from({ length: 7 }, (_, i) => addDaysToDateInput(today, i - 2));
  const windowStartUtc = dateInputToUtc(windowDates[0]);
  const windowEndUtc = dateInputToUtc(windowDates[windowDates.length - 1]);

  const canViewAppointments = hasPermission(
    session.user,
    "healthcare.appointments.appointment.view",
  );
  const canViewDoctors = hasPermission(
    session.user,
    "healthcare.doctors.doctor.view",
  );
  const canViewPatients = hasPermission(
    session.user,
    "healthcare.patients.patient.view",
  );
  const canViewProducts = hasPermission(
    session.user,
    "commerce.catalog.product.view",
  );
  const canViewOrders = hasPermission(
    session.user,
    "commerce.orders.order.view",
  );
  const canViewCourses = hasPermission(
    session.user,
    "learning.courses.course.view",
  );
  const canViewEnrollments = hasPermission(
    session.user,
    "learning.enrollments.enrollment.view",
  );
  const canViewBlog = hasPermission(
    session.user,
    "blog.content.article.view",
  );
  const canViewWebsite = hasPermission(
    session.user,
    "website.cms.content.view",
  );
  const canViewCommunications = hasPermission(
    session.user,
    "system.messaging.campaign.view",
  );
  const canViewFinance = hasPermission(
    session.user,
    "system.finance.payment.view",
  );
  const canManageNotifications = hasPermission(
    session.user,
    "system.notifications.notification.manage",
  );
  const canViewAnalytics = hasPermission(
    session.user,
    "system.analytics.platform.view",
  );
  const canViewAudit = hasPermission(
    session.user,
    "system.audit.audit-log.view",
  );
  const canViewBackup = hasPermission(
    session.user,
    "system.operations.backup.view",
  );
  const canViewLaunchReadiness = hasPermission(
    session.user,
    "system.operations.launch-readiness.view",
  );

  const blogAccessWhere = blogPostAccessWhere(session.user);
  const hasInsights =
    canViewAnalytics || canViewAudit || canViewBackup || canViewLaunchReadiness;
  const insightsHref = canViewAnalytics
    ? "/admin/analytics"
    : canViewAudit
      ? "/admin/audit"
      : canViewBackup
        ? "/admin/operations/backups"
        : "/admin/launch-readiness";
  const [
    activeDoctors,
    activePatients,
    pendingAppointments,
    activeProducts,
    activeOrders,
    openRefunds,
    publishedCourses,
    activeEnrollments,
    certificates,
    publishedPages,
    draftPages,
    publishedArticles,
    reviewArticles,
    draftAndScheduledArticles,
    openSupportTickets,
    campaigns,
    deliveries,
    pendingPayments,
    paymentTransactions,
    unreadNotifications,
    actionNotifications,
    totalNotifications,
    recentActivity,
    doctorTodayQueueCount,
    doctorUpcomingAppointments,
    doctorSignedPrescriptions,
    doctorDraftPrescriptions,
    appointmentsByStatus,
    appointmentsByMode,
    windowAppointments,
    doctorEarnings,
    doctorOwnProfile,
  ] = await Promise.all([
    canViewDoctors
      ? db.doctorProfile.count({
          where: {
            AND: [
              doctorAccessWhere(session.user),
              { status: "ACTIVE" },
            ],
          },
        })
      : Promise.resolve(0),
    canViewPatients
      ? db.patientProfile.count({
          where: {
            AND: [
              patientAccessWhere(session.user),
              { status: "ACTIVE" },
            ],
          },
        })
      : Promise.resolve(0),
    canViewAppointments
      ? db.appointment.count({
          where: {
            AND: [
              appointmentAccessWhere(session.user),
              { status: "PENDING" },
            ],
          },
        })
      : Promise.resolve(0),
    canViewProducts
      ? db.product.count({ where: { status: "ACTIVE" } })
      : Promise.resolve(0),
    canViewOrders
      ? db.commerceOrder.count({
          where: {
            AND: [
              commerceOrderAccessWhere(session.user),
              {
                status: {
                  in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"],
                },
              },
            ],
          },
        })
      : Promise.resolve(0),
    canViewOrders
      ? db.refundRequest.count({
          where: {
            status: { in: ["REQUESTED", "APPROVED"] },
            order: commerceOrderAccessWhere(session.user),
          },
        })
      : Promise.resolve(0),
    canViewCourses
      ? db.course.count({ where: { status: "PUBLISHED" } })
      : Promise.resolve(0),
    canViewEnrollments
      ? db.courseEnrollment.count({ where: { status: "ACTIVE" } })
      : Promise.resolve(0),
    canViewCourses
      ? db.courseCertificate.count()
      : Promise.resolve(0),
    canViewWebsite
      ? db.websitePage.count({ where: { status: "PUBLISHED" } })
      : Promise.resolve(0),
    canViewWebsite
      ? db.websitePage.count({ where: { status: "DRAFT" } })
      : Promise.resolve(0),
    canViewBlog
      ? db.blogPost.count({ where: { AND: [blogAccessWhere, { status: "PUBLISHED" }] } })
      : Promise.resolve(0),
    canViewBlog
      ? db.blogPost.count({ where: { AND: [blogAccessWhere, { status: "REVIEW" }] } })
      : Promise.resolve(0),
    canViewBlog
      ? db.blogPost.count({ where: { AND: [blogAccessWhere, { status: { in: ["DRAFT", "SCHEDULED"] } }] } })
      : Promise.resolve(0),
    canViewCommunications
      ? db.supportTicket.count({
          where: {
            status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] },
          },
        })
      : Promise.resolve(0),
    canViewCommunications
      ? db.messagingCampaign.count()
      : Promise.resolve(0),
    canViewCommunications
      ? db.messagingDelivery.count()
      : Promise.resolve(0),
    canViewFinance
      ? db.paymentTransaction.count({ where: { status: "PENDING" } })
      : Promise.resolve(0),
    canViewFinance
      ? db.paymentTransaction.count()
      : Promise.resolve(0),
    canManageNotifications
      ? db.dashboardNotification.count({
          where: { userId: session.user.id, isRead: false },
        })
      : Promise.resolve(0),
    canManageNotifications
      ? db.dashboardNotification.count({
          where: { userId: session.user.id, isRead: false, kind: "ACTION" },
        })
      : Promise.resolve(0),
    canManageNotifications
      ? db.dashboardNotification.count({
          where: { userId: session.user.id },
        })
      : Promise.resolve(0),
    db.auditLog.findMany({
      where: {
        actorId: session.user.id,
        ...(isDoctor ? { action: { not: "PAGE_VIEW" } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        action: true,
        department: true,
        targetType: true,
        createdAt: true,
      },
    }),
    isDoctor && canViewAppointments
      ? db.appointment.count({
          where: {
            AND: [
              appointmentAccessWhere(session.user),
              {
                appointmentDate: todayUtc,
                status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
              },
            ],
          },
        })
      : Promise.resolve(0),
    isDoctor && canViewAppointments
      ? db.appointment.findMany({
          where: {
            AND: [
              appointmentAccessWhere(session.user),
              {
                appointmentDate: { gte: todayUtc },
                status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
              },
            ],
          },
          orderBy: [{ appointmentDate: "asc" }, { startTime: "asc" }],
          take: 6,
          select: {
            id: true,
            code: true,
            patientName: true,
            patientPhone: true,
            serviceType: true,
            appointmentDate: true,
            startTime: true,
            endTime: true,
            serialNumber: true,
            status: true,
          },
        })
      : Promise.resolve([]),
    isDoctor
      ? db.prescription.count({
          where: { AND: [prescriptionAccessWhere(session.user), { status: "SIGNED" }] },
        })
      : Promise.resolve(0),
    isDoctor
      ? db.prescription.count({
          where: { AND: [prescriptionAccessWhere(session.user), { status: "DRAFT" }] },
        })
      : Promise.resolve(0),
    canViewAppointments
      ? db.appointment.groupBy({
          by: ["status"],
          where: appointmentAccessWhere(session.user),
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canViewAppointments
      ? db.appointment.groupBy({
          by: ["consultationMode"],
          where: appointmentAccessWhere(session.user),
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canViewAppointments
      ? db.appointment.findMany({
          where: {
            AND: [
              appointmentAccessWhere(session.user),
              { appointmentDate: { gte: windowStartUtc, lte: windowEndUtc } },
            ],
          },
          select: { appointmentDate: true, consultationMode: true, status: true },
        })
      : Promise.resolve([]),
    canViewAppointments
      ? getDoctorEarningsSummary(appointmentAccessWhere(session.user), today)
      : Promise.resolve(null),
    isDoctor
      ? db.doctorProfile.findFirst({
          where: { userId: session.user.id, status: { not: "ARCHIVED" } },
          select: {
            id: true,
            name: true,
            consultationFee: true,
            followUpFee: true,
            department: { select: { name: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  const statusCountMap = new Map(appointmentsByStatus.map((row) => [row.status, row._count._all]));
  const totalScopedAppointments = [...statusCountMap.values()].reduce((sum, n) => sum + n, 0);
  const pendingCountVal = statusCountMap.get("PENDING") ?? 0;
  const confirmedCountVal = statusCountMap.get("CONFIRMED") ?? 0;
  const inVisitCountVal = (statusCountMap.get("CHECKED_IN") ?? 0) + (statusCountMap.get("IN_CONSULTATION") ?? 0);
  const completedCountVal = statusCountMap.get("COMPLETED") ?? 0;
  const modeCountMap = new Map(appointmentsByMode.map((row) => [row.consultationMode, row._count._all]));
  const offlineTotal = modeCountMap.get("OFFLINE") ?? 0;
  const onlineTotal = modeCountMap.get("ONLINE") ?? 0;

  const barData = windowDates.map((dateStr) => {
    const dayRows = windowAppointments.filter(
      (item) => utcDateToInput(item.appointmentDate) === dateStr && item.status !== "CANCELLED",
    );
    const shortWeekday = new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    const dayNum = dateStr.slice(8);
    return {
      label: dateStr === today ? "Today" : shortWeekday,
      sublabel: dayNum,
      values: {
        offline: dayRows.filter((r) => r.consultationMode === "OFFLINE").length,
        online: dayRows.filter((r) => r.consultationMode === "ONLINE").length,
      },
    };
  });

  const maxFlowDenominator = Math.max(1, totalScopedAppointments);

  const hasHealthcare =
    canViewAppointments || canViewDoctors || canViewPatients;
  const hasCommerce = canViewProducts || canViewOrders;
  const hasLearning = canViewCourses || canViewEnrollments;

  const healthcareHref = canViewAppointments
    ? "/admin/healthcare/appointments"
    : canViewDoctors
      ? "/admin/healthcare/doctors"
      : "/admin/healthcare/patients";
  const commerceHref = canViewOrders
    ? "/admin/commerce/orders"
    : "/admin/commerce/products";
  const learningHref = canViewCourses
    ? "/admin/learning/courses"
    : "/admin/learning/enrollments";

  const visibleAreas = [
    hasHealthcare,
    hasCommerce,
    hasLearning,
    canViewBlog,
    canViewWebsite,
    canViewCommunications,
    canViewFinance,
    canManageNotifications,
    hasInsights,
  ].filter(Boolean).length;

  return (
    <div
      className={
        isDoctor
          ? "admin-page summary-dashboard admin-summary-dashboard doctor-workspace-page"
          : "admin-page summary-dashboard admin-summary-dashboard"
      }
    >
      <PageHeader
        breadcrumbs={[{ label: isDoctor ? "Doctor" : "Admin" }, { label: "Dashboard" }]}
        description="Live system summary for the workspaces available to your assigned roles."
        title={isDoctor ? "Doctor dashboard" : "Admin dashboard"}
        actions={
          hideMember ? undefined : (
            <ButtonLink href="/dashboard" icon="profile" variant="secondary">
              Member account
            </ButtonLink>
          )
        }
      />

      {query.error ? (
        <div
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          role="alert"
        >
          <strong>Access restricted: </strong>
          {query.error === "permission-denied"
            ? "Your assigned role does not have permission to open that section."
            : query.error === "owner-access-required"
              ? "That area is restricted to the platform Super Admin."
              : query.error}
        </div>
      ) : null}
      {query.success ? (
        <div
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          {query.success}
        </div>
      ) : null}

      {isDoctor ? (
        <DoctorHeroBanner
          activePatientsCount={activePatients}
          doctorName={session.user.name}
          draftPrescriptionsCount={doctorDraftPrescriptions}
          pendingCount={pendingAppointments}
          quickLinks={[
            {
              label: "Today's schedule",
              helper: `${doctorTodayQueueCount} scheduled`,
              href: "/admin/healthcare/appointments/schedule",
              icon: "calendar",
              tone: "health",
            },
            {
              label: "My availability",
              helper: "Schedule, slots & visiting fee",
              href: "/admin/healthcare/schedules",
              icon: "doctor",
              tone: "info",
            },
            {
              label: "Finance & wallet",
              helper: "Income, fees & payouts",
              href: "/admin/healthcare/finance",
              icon: "reports",
              tone: "health",
            },
            {
              label: "Pending requests",
              helper: `${pendingAppointments} awaiting action`,
              href: "/admin/healthcare/appointments/pending",
              icon: "appointment",
              tone: "warning",
            },
            {
              label: "Patients",
              helper: `${activePatients} assigned ${activePatients === 1 ? "record" : "records"}`,
              href: "/admin/healthcare/patients",
              icon: "users",
              tone: "info",
            },
            {
              label: "New prescription",
              helper: `${doctorDraftPrescriptions} drafts open`,
              href: "/admin/healthcare/prescriptions/create",
              icon: "clipboard",
              tone: "success",
            },
            {
              label: "Write article",
              helper: `${publishedArticles} published`,
              href: "/admin/blog/create",
              icon: "file",
              tone: "neutral",
            },
            ...(canViewCourses
              ? [
                  {
                    label: "My courses",
                    helper: `${publishedCourses} published`,
                    href: "/admin/learning/courses",
                    icon: "learning" as const,
                    tone: "info" as const,
                  },
                  {
                    label: "Create course",
                    helper: "Add modules & videos",
                    href: "/admin/learning/courses/create",
                    icon: "book" as const,
                    tone: "success" as const,
                  },
                ]
              : []),
          ]}
          signedPrescriptionsCount={doctorSignedPrescriptions}
          todayLabel={formatDisplayDate(todayUtc)}
          todayQueueCount={doctorTodayQueueCount}
        />
      ) : null}

      {isDoctor ? (
        <DoctorTodayQueueCard
          appointments={doctorUpcomingAppointments.map((item) => ({
            id: item.id,
            code: item.code,
            patientName: item.patientName,
            patientPhone: item.patientPhone,
            serviceType: item.serviceType,
            dateLabel: formatDisplayDate(item.appointmentDate),
            timeLabel: `${formatDisplayTime(item.startTime)}–${formatDisplayTime(item.endTime)}`,
            serialNumber: item.serialNumber,
            status: item.status,
            isToday: item.appointmentDate.getTime() === todayUtc.getTime(),
          }))}
        />
      ) : null}

      {isDoctor && doctorOwnProfile ? (
        <DoctorVisitingFeeCard
          departmentName={doctorOwnProfile.department.name}
          doctorId={doctorOwnProfile.id}
          doctorName={doctorOwnProfile.name}
          initialConsultationFee={Number(doctorOwnProfile.consultationFee)}
          initialFollowUpFee={Number(doctorOwnProfile.followUpFee)}
          returnTo="/admin"
        />
      ) : null}

      {canViewAppointments && doctorEarnings ? (
        <section aria-label="Doctor earnings and consultation revenue" className="space-y-4">
          <ClinicalStatStrip
            ariaLabel="Doctor earnings summary"
            items={[
              {
                label: "Total earned (verified)",
                value: formatMoney(doctorEarnings.totalCollected, "BDT"),
                helper: `${doctorEarnings.paidVisitsCount} paid visit${doctorEarnings.paidVisitsCount === 1 ? "" : "s"}`,
                icon: "activity",
                tone: "success",
              },
              {
                label: "This month's earnings",
                value: formatMoney(doctorEarnings.thisMonthCollected, "BDT"),
                helper: `Scheduled ${formatMoney(doctorEarnings.thisMonthBilled, "BDT")}`,
                icon: "calendar",
                tone: "health",
              },
              {
                label: "Today's fee value",
                value: formatMoney(doctorEarnings.todayBilled, "BDT"),
                helper: `Collected ${formatMoney(doctorEarnings.todayCollected, "BDT")}`,
                icon: "appointment",
                tone: "info",
              },
              {
                label: "Pending / receivable",
                value: formatMoney(doctorEarnings.pendingReceivable, "BDT"),
                helper: `${doctorEarnings.unpaidVisitsCount} unpaid or pending`,
                icon: "file",
                tone: "warning",
              },
            ]}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <DashboardBarChart
                badge="7-day revenue (BDT)"
                data={doctorEarnings.dailyEarnings.map((day) => ({
                  label: day.label,
                  sublabel: day.sublabel,
                  values: { collected: day.collected, billed: day.billed },
                }))}
                description="Daily verified consultation fees collected compared with total scheduled appointment fees."
                series={[
                  { key: "collected", label: "Verified earned", fillHex: "#0f766e" },
                  { key: "billed", label: "Scheduled fees", fillHex: "#94a3b8" },
                ]}
                title="Earnings & fee schedule"
                valueSuffix=" BDT"
              />
            </div>
            <div className="xl:col-span-5">
              <Card className="flex h-full flex-col justify-between border-border bg-card p-4 sm:p-5">
                <div className="space-y-0.5">
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    Earnings by consultation mode
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Verified BDT earned vs scheduled fee volume across Offline Chamber and Online Video.
                  </p>
                </div>

                <div className="my-4 space-y-4">
                  <div className="space-y-1.5 rounded-lg border border-border/80 bg-secondary/35 p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">Offline Chamber</span>
                      <strong className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatMoney(doctorEarnings.offlineCollected, "BDT")}
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{
                          width: `${Math.min(100, doctorEarnings.offlineBilled > 0 ? Math.max(4, Math.round((doctorEarnings.offlineCollected / doctorEarnings.offlineBilled) * 100)) : 4)}%`,
                        }}
                      />
                    </div>
                    <span className="block text-[11px] text-muted-foreground">
                      Scheduled fees: {formatMoney(doctorEarnings.offlineBilled, "BDT")}
                    </span>
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-border/80 bg-secondary/35 p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">Online Video (Zoom / Meet)</span>
                      <strong className="font-bold tabular-nums text-sky-700 dark:text-sky-300">
                        {formatMoney(doctorEarnings.onlineCollected, "BDT")}
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full bg-sky-600"
                        style={{
                          width: `${Math.min(100, doctorEarnings.onlineBilled > 0 ? Math.max(4, Math.round((doctorEarnings.onlineCollected / doctorEarnings.onlineBilled) * 100)) : 4)}%`,
                        }}
                      />
                    </div>
                    <span className="block text-[11px] text-muted-foreground">
                      Scheduled fees: {formatMoney(doctorEarnings.onlineBilled, "BDT")}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
                  <span>Total scheduled fee value</span>
                  <strong className="font-semibold tabular-nums text-foreground">
                    {formatMoney(doctorEarnings.totalBilled, "BDT")}
                  </strong>
                </div>
              </Card>
            </div>
          </div>
        </section>
      ) : null}

      {canViewAppointments ? (
        <section aria-label="Clinical workflow and schedule analytics" className="space-y-4">
          <DashboardFlowChart
            badge={`${totalScopedAppointments} total`}
            description="End-to-end patient progression from booking request to completed visit and signed prescription."
            steps={[
              {
                id: "pending",
                label: "Pending",
                value: pendingCountVal,
                helper: "Awaiting confirmation",
                tone: "amber",
                icon: "appointment",
                href: "/admin/healthcare/appointments/pending",
                percent: Math.round((pendingCountVal / maxFlowDenominator) * 100),
              },
              {
                id: "confirmed",
                label: "Confirmed",
                value: confirmedCountVal,
                helper: "Queued for consultation",
                tone: "sky",
                icon: "calendar",
                href: "/admin/healthcare/appointments?status=CONFIRMED",
                percent: Math.round((confirmedCountVal / maxFlowDenominator) * 100),
              },
              {
                id: "active-visit",
                label: "In visit",
                value: inVisitCountVal,
                helper: "Checked in / consulting",
                tone: "violet",
                icon: "users",
                href: "/admin/healthcare/appointments?status=CHECKED_IN",
                percent: Math.round((inVisitCountVal / maxFlowDenominator) * 100),
              },
              {
                id: "completed",
                label: "Done",
                value: completedCountVal,
                helper: "Cleared from active queue",
                tone: "emerald",
                icon: "check",
                href: "/admin/healthcare/appointments?status=COMPLETED",
                percent: Math.round((completedCountVal / maxFlowDenominator) * 100),
              },
              {
                id: "signed-rx",
                label: "Signed Rx",
                value: isDoctor ? doctorSignedPrescriptions : activePatients,
                helper: isDoctor ? `${doctorDraftPrescriptions} draft open` : "Active patient profiles",
                tone: "slate",
                icon: "clipboard",
                href: isDoctor ? "/admin/healthcare/prescriptions" : "/admin/healthcare/patients",
                percent: Math.min(100, Math.round(((isDoctor ? doctorSignedPrescriptions : activePatients) / maxFlowDenominator) * 100)),
              },
            ]}
            title={isDoctor ? "Clinical care flow" : "Appointment pipeline flow"}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <DashboardBarChart
                badge="7-day schedule"
                data={barData}
                description="Daily Offline chamber vs Online video consultations centered around today."
                series={[
                  { key: "offline", label: "Offline Chamber", fillHex: "#0f766e" },
                  { key: "online", label: "Online Video", fillHex: "#0284c7" },
                ]}
                title="Consultations by mode"
              />
            </div>
            <div className="xl:col-span-5">
              <DashboardDonutChart
                centerLabel="Visits"
                centerValue={String(offlineTotal + onlineTotal)}
                description="Distribution across in-person chamber serials and video consultations."
                segments={[
                  {
                    label: "Offline Chamber",
                    value: offlineTotal,
                    colorHex: "#0f766e",
                    helper: "Queue serial visits",
                  },
                  {
                    label: "Online Video",
                    value: onlineTotal,
                    colorHex: "#0284c7",
                    helper: "Zoom / Google Meet",
                  },
                ]}
                title="Consultation mode mix"
              />
            </div>
          </div>
        </section>
      ) : null}

      <div className="dashboard-summary-grid">
        {hasHealthcare ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-health"
            title="Healthcare"
            action={
              <ButtonLink href={healthcareHref} variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              {canViewDoctors ? (
                <div>
                  <span>Active doctors</span>
                  <strong>{activeDoctors}</strong>
                </div>
              ) : null}
              {canViewPatients ? (
                <div>
                  <span>Active patients</span>
                  <strong>{activePatients}</strong>
                </div>
              ) : null}
              {canViewAppointments ? (
                <div>
                  <span>Pending appointments</span>
                  <strong>{pendingAppointments}</strong>
                </div>
              ) : null}
            </div>
          </SectionCard>
        ) : null}

        {hasCommerce ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-commerce"
            title="E-commerce"
            action={
              <ButtonLink href={commerceHref} variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              {canViewProducts ? (
                <div>
                  <span>Active products</span>
                  <strong>{activeProducts}</strong>
                </div>
              ) : null}
              {canViewOrders ? (
                <div>
                  <span>Open orders</span>
                  <strong>{activeOrders}</strong>
                </div>
              ) : null}
              {canViewOrders ? (
                <div>
                  <span>Open refunds</span>
                  <strong>{openRefunds}</strong>
                </div>
              ) : null}
            </div>
          </SectionCard>
        ) : null}

        {hasLearning ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-learning"
            title="Course & learning"
            action={
              <ButtonLink href={learningHref} variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              {canViewCourses ? (
                <div>
                  <span>Published courses</span>
                  <strong>{publishedCourses}</strong>
                </div>
              ) : null}
              {canViewEnrollments ? (
                <div>
                  <span>Active enrollments</span>
                  <strong>{activeEnrollments}</strong>
                </div>
              ) : null}
              {canViewCourses ? (
                <div>
                  <span>Certificates</span>
                  <strong>{certificates}</strong>
                </div>
              ) : null}
            </div>
          </SectionCard>
        ) : null}

        {canViewBlog ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-blog"
            title="Blog"
            action={
              <ButtonLink href="/admin/blog" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Published articles</span>
                <strong>{publishedArticles}</strong>
              </div>
              <div>
                <span>In review</span>
                <strong>{reviewArticles}</strong>
              </div>
              <div>
                <span>Draft / scheduled</span>
                <strong>{draftAndScheduledArticles}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {canViewWebsite ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-website"
            title="Website & content"
            action={
              <ButtonLink href="/admin/website" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Published pages</span>
                <strong>{publishedPages}</strong>
              </div>
              <div>
                <span>Draft pages</span>
                <strong>{draftPages}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {canViewCommunications ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-communications"
            title="Communications"
            action={
              <ButtonLink href="/admin/messages" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Open support</span>
                <strong>{openSupportTickets}</strong>
              </div>
              <div>
                <span>Campaigns</span>
                <strong>{campaigns}</strong>
              </div>
              <div>
                <span>Deliveries</span>
                <strong>{deliveries}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {canViewFinance ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-finance"
            title="Finance"
            action={
              <ButtonLink href="/admin/finance/transactions" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Payment reviews</span>
                <strong>{pendingPayments}</strong>
              </div>
              <div>
                <span>Transactions</span>
                <strong>{paymentTransactions}</strong>
              </div>
              <div>
                <span>Verified / completed</span>
                <strong>{Math.max(0, paymentTransactions - pendingPayments)}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {canManageNotifications ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-notifications"
            title="Notifications"
            action={
              <ButtonLink href="/admin/notifications" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Unread</span>
                <strong>{unreadNotifications}</strong>
              </div>
              <div>
                <span>Action required</span>
                <strong>{actionNotifications}</strong>
              </div>
              <div>
                <span>Total received</span>
                <strong>{totalNotifications}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {hasInsights ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-operations"
            title="Insights & operations"
            action={
              <ButtonLink href={insightsHref} variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              {canViewAudit ? (
                <div>
                  <span>Audit trail</span>
                  <strong>Ready</strong>
                </div>
              ) : null}
              {canViewAnalytics ? (
                <div>
                  <span>Analytics</span>
                  <strong>Ready</strong>
                </div>
              ) : null}
              {canViewBackup || canViewLaunchReadiness ? (
                <div>
                  <span>Assurance tools</span>
                  <strong>{Number(canViewBackup) + Number(canViewLaunchReadiness)}</strong>
                </div>
              ) : null}
            </div>
          </SectionCard>
        ) : null}
      </div>

      {!visibleAreas ? (
        <SectionCard
          className="dashboard-summary-empty"
          title="No operational workspace assigned"
          action={
            hideMember ? undefined : (
              <ButtonLink href="/dashboard" variant="secondary">
                Open member account
              </ButtonLink>
            )
          }
        >
          <p className="muted-copy">
            This admin identity currently has no operational summary permission.
          </p>
        </SectionCard>
      ) : null}

      <SectionCard
        className="dashboard-recent-card"
        title={isDoctor ? "Recent clinical activity" : "Recent admin activity"}
        action={
          hasPermission(session.user, "system.audit.audit-log.view") ? (
            <ButtonLink href="/admin/audit" variant="quiet">
              Open audit trail
            </ButtonLink>
          ) : undefined
        }
      >
        <div className="dashboard-activity-list dashboard-activity-grid">
          {recentActivity.map((event) => (
            <article className="dashboard-activity-row" key={event.id}>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={auditBadgeVariant(event.action)}>
                    {event.action.replaceAll("_", " ")}
                  </Badge>
                  {event.department ? <Badge variant="outline">{event.department}</Badge> : null}
                </div>
                <strong className="block truncate text-sm font-semibold text-foreground">
                  {humanizeAuditTarget(event.targetType)}
                </strong>
              </div>
              <time className="shrink-0 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
                {formatAuditTimeDhaka(event.createdAt)}
              </time>
            </article>
          ))}
          {!recentActivity.length ? (
            <p className="muted-copy dashboard-empty-copy">
              No audited admin activity yet.
            </p>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
