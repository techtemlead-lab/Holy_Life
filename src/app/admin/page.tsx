import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  appointmentAccessWhere,
  doctorAccessWhere,
  patientAccessWhere,
} from "@/lib/appointments/access";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { blogPostAccessWhere } from "@/lib/blog/admin-access";
import { commerceOrderAccessWhere } from "@/lib/commerce/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requireAdminSession("/admin");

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
  const auditSince = new Date(Date.now() - 24 * 60 * 60 * 1000);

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
    recentAuditEvents,
    recentActivity,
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
    canViewAudit
      ? db.auditLog.count({ where: { createdAt: { gte: auditSince } } })
      : Promise.resolve(0),
    db.auditLog.findMany({
      where: { actorId: session.user.id },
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
  ]);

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
    <div className="admin-page summary-dashboard admin-summary-dashboard">
      <PageHeader
        breadcrumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
        description="Live system summary for the workspaces available to your assigned roles."
        title="Admin dashboard"
        actions={
          <ButtonLink href="/dashboard" icon="profile" variant="secondary">
            Member account
          </ButtonLink>
        }
      />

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
                  <span>24h audit events</span>
                  <strong>{recentAuditEvents}</strong>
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
            <ButtonLink href="/dashboard" variant="secondary">
              Open member account
            </ButtonLink>
          }
        >
          <p className="muted-copy">
            This admin identity currently has no operational summary permission.
          </p>
        </SectionCard>
      ) : null}

      <SectionCard
        className="dashboard-recent-card"
        title="Recent admin activity"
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
              <div>
                <strong>{event.action.replaceAll("_", " ")}</strong>
                <span>
                  {event.targetType}
                  {event.department ? ` · ${event.department}` : ""}
                </span>
              </div>
              <time>
                {event.createdAt.toLocaleString("en-BD", {
                  timeZone: "Asia/Dhaka",
                })}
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
