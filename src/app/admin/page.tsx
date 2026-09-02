import Link from "next/link";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { appointmentAccessWhere, doctorAccessWhere } from "@/lib/appointments/access";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { commerceOrderAccessWhere } from "@/lib/commerce/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function attentionTone(value: number): "warning" | "success" {
  return value > 0 ? "warning" : "success";
}

export default async function AdminPage() {
  const session = await requireAdminSession("/admin");

  const canViewAppointments = hasPermission(
    session.user,
    "healthcare.appointments.appointment.view",
  );
  const canViewDoctors = hasPermission(session.user, "healthcare.doctors.doctor.view");
  const canViewOrders = hasPermission(session.user, "commerce.orders.order.view");
  const canViewEnrollments = hasPermission(
    session.user,
    "learning.enrollments.enrollment.view",
  );
  const canViewWebsite = hasPermission(session.user, "website.cms.content.view");
  const canViewSupport = hasPermission(session.user, "system.messaging.campaign.view");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");

  const [
    pendingAppointments,
    activeDoctors,
    ordersNeedingAction,
    activeEnrollments,
    draftPages,
    draftPosts,
    openSupportTickets,
    pendingFinanceReviews,
    recentActivity,
  ] = await Promise.all([
    canViewAppointments
      ? db.appointment.count({
          where: {
            AND: [appointmentAccessWhere(session.user), { status: "PENDING" }],
          },
        })
      : Promise.resolve(0),
    canViewDoctors
      ? db.doctorProfile.count({
          where: {
            AND: [doctorAccessWhere(session.user), { status: "ACTIVE" }],
          },
        })
      : Promise.resolve(0),
    canViewOrders
      ? db.commerceOrder.count({
          where: {
            AND: [
              commerceOrderAccessWhere(session.user),
              { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
            ],
          },
        })
      : Promise.resolve(0),
    canViewEnrollments
      ? db.courseEnrollment.count({ where: { status: "ACTIVE" } })
      : Promise.resolve(0),
    canViewWebsite
      ? db.websitePage.count({ where: { status: "DRAFT" } })
      : Promise.resolve(0),
    canViewWebsite
      ? db.blogPost.count({ where: { status: { in: ["DRAFT", "SCHEDULED"] } } })
      : Promise.resolve(0),
    canViewSupport
      ? db.supportTicket.count({
          where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] } },
        })
      : Promise.resolve(0),
    canViewFinance
      ? db.paymentTransaction.count({ where: { status: "PENDING" } })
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

  const contentAwaitingPublish = draftPages + draftPosts;
  const accessibleWorkspaces = [
    canViewAppointments || canViewDoctors,
    canViewOrders,
    canViewEnrollments,
    canViewWebsite,
    canViewSupport,
    canViewFinance,
  ].filter(Boolean).length;

  const hasAttentionQueue =
    (canViewAppointments && pendingAppointments > 0) ||
    (canViewOrders && ordersNeedingAction > 0) ||
    (canViewWebsite && contentAwaitingPublish > 0) ||
    (canViewSupport && openSupportTickets > 0) ||
    (canViewFinance && pendingFinanceReviews > 0);

  return (
    <div className="admin-page information-dashboard admin-information-dashboard">
      <PageHeader
        breadcrumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
        description="Permission-aware queues, activity, and workspace shortcuts."
        title="Operations dashboard"
        actions={<ButtonLink href="/dashboard" icon="profile" variant="secondary">Member account</ButtonLink>}
      />

      <section className="metric-grid information-dashboard-metrics" aria-label="Operational summary">
        {canViewAppointments ? (
          <MetricCard
            helper={pendingAppointments ? "Needs review" : "Queue clear"}
            icon="appointment"
            label="Pending appointments"
            tone={pendingAppointments ? "warning" : "health"}
            value={String(pendingAppointments)}
          />
        ) : null}
        {canViewDoctors ? (
          <MetricCard
            helper="Available profiles"
            icon="doctor"
            label="Active doctors"
            tone="health"
            value={String(activeDoctors)}
          />
        ) : null}
        {canViewOrders ? (
          <MetricCard
            helper={ordersNeedingAction ? "Needs processing" : "Queue clear"}
            icon="package"
            label="Orders to process"
            tone={ordersNeedingAction ? "warning" : "commerce"}
            value={String(ordersNeedingAction)}
          />
        ) : null}
        {canViewEnrollments ? (
          <MetricCard
            helper="Current learners"
            icon="learning"
            label="Active enrollments"
            tone="learning"
            value={String(activeEnrollments)}
          />
        ) : null}
        {canViewWebsite ? (
          <MetricCard
            helper="Pages + articles"
            icon="globe"
            label="Awaiting publish"
            tone={contentAwaitingPublish ? "warning" : "success"}
            value={String(contentAwaitingPublish)}
          />
        ) : null}
        {canViewSupport ? (
          <MetricCard
            helper="Open support queue"
            icon="message"
            label="Support tickets"
            tone={openSupportTickets ? "warning" : "success"}
            value={String(openSupportTickets)}
          />
        ) : null}
        {canViewFinance ? (
          <MetricCard
            helper="Verification queue"
            icon="file"
            label="Payment reviews"
            tone={pendingFinanceReviews ? "warning" : "success"}
            value={String(pendingFinanceReviews)}
          />
        ) : null}
        {!accessibleWorkspaces ? (
          <MetricCard
            helper="Contact the owner for access"
            icon="shield"
            label="Operational workspaces"
            value="0"
          />
        ) : null}
      </section>

      <div className="content-grid content-grid-main information-dashboard-grid">
        <div className="content-stack">
          <SectionCard
            className="information-attention-card"
            title="Needs attention"
            description={hasAttentionQueue ? "Only queues that may require action are shown." : "Your assigned operational queues are clear."}
          >
            <div className="task-list information-task-list">
              {canViewAppointments ? (
                <article className="task-item">
                  <div>
                    <strong>{pendingAppointments} pending appointment request{pendingAppointments === 1 ? "" : "s"}</strong>
                    <span>Healthcare</span>
                  </div>
                  <div className="information-task-action">
                    <StatusBadge tone={attentionTone(pendingAppointments)}>
                      {pendingAppointments ? "Review" : "Clear"}
                    </StatusBadge>
                    <Link className="table-action-link" href="/admin/healthcare/appointments/pending">Open</Link>
                  </div>
                </article>
              ) : null}

              {canViewOrders ? (
                <article className="task-item">
                  <div>
                    <strong>{ordersNeedingAction} order{ordersNeedingAction === 1 ? "" : "s"} awaiting processing</strong>
                    <span>E-commerce</span>
                  </div>
                  <div className="information-task-action">
                    <StatusBadge tone={attentionTone(ordersNeedingAction)}>
                      {ordersNeedingAction ? "Process" : "Clear"}
                    </StatusBadge>
                    <Link className="table-action-link" href="/admin/commerce/orders/pending">Open</Link>
                  </div>
                </article>
              ) : null}

              {canViewWebsite ? (
                <article className="task-item">
                  <div>
                    <strong>{contentAwaitingPublish} content item{contentAwaitingPublish === 1 ? "" : "s"} not yet public</strong>
                    <span>Website</span>
                  </div>
                  <div className="information-task-action">
                    <StatusBadge tone={attentionTone(contentAwaitingPublish)}>
                      {contentAwaitingPublish ? "Review" : "Clear"}
                    </StatusBadge>
                    <Link className="table-action-link" href="/admin/website">Open</Link>
                  </div>
                </article>
              ) : null}

              {canViewSupport ? (
                <article className="task-item">
                  <div>
                    <strong>{openSupportTickets} open support ticket{openSupportTickets === 1 ? "" : "s"}</strong>
                    <span>Communications</span>
                  </div>
                  <div className="information-task-action">
                    <StatusBadge tone={attentionTone(openSupportTickets)}>
                      {openSupportTickets ? "Respond" : "Clear"}
                    </StatusBadge>
                    <Link className="table-action-link" href="/admin/messages/support">Open</Link>
                  </div>
                </article>
              ) : null}

              {canViewFinance ? (
                <article className="task-item">
                  <div>
                    <strong>{pendingFinanceReviews} payment reference{pendingFinanceReviews === 1 ? "" : "s"} awaiting verification</strong>
                    <span>Finance</span>
                  </div>
                  <div className="information-task-action">
                    <StatusBadge tone={attentionTone(pendingFinanceReviews)}>
                      {pendingFinanceReviews ? "Verify" : "Clear"}
                    </StatusBadge>
                    <Link className="table-action-link" href="/admin/finance/transactions">Open</Link>
                  </div>
                </article>
              ) : null}

              {!canViewAppointments && !canViewOrders && !canViewWebsite && !canViewSupport && !canViewFinance ? (
                <article className="task-item">
                  <div>
                    <strong>No action queue is assigned to this account.</strong>
                    <span>Your role may still include read-only or specialist workspaces.</span>
                  </div>
                  <StatusBadge tone="success">Ready</StatusBadge>
                </article>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            className="information-activity-card"
            title="My recent admin activity"
            description="Your latest audited actions in this workspace."
            action={hasPermission(session.user, "system.audit.audit-log.view") ? <ButtonLink href="/admin/audit" variant="quiet">Audit trail</ButtonLink> : undefined}
          >
            <div className="information-activity-list">
              {recentActivity.map((event) => (
                <article className="information-activity-row" key={event.id}>
                  <div>
                    <strong>{event.action.replaceAll("_", " ")}</strong>
                    <span>{event.targetType}{event.department ? ` · ${event.department}` : ""}</span>
                  </div>
                  <time>{event.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</time>
                </article>
              ))}
              {!recentActivity.length ? <p className="muted-copy information-empty-copy">No audited admin activity yet.</p> : null}
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard
            className="information-quick-card"
            title="Workspace access"
            description={`${accessibleWorkspaces} operational area${accessibleWorkspaces === 1 ? "" : "s"} available to your assigned roles.`}
          >
            <div className="quick-action-grid information-quick-grid">
              {canViewAppointments ? <ButtonLink href="/admin/healthcare/appointments" icon="appointment" variant="secondary">Appointments</ButtonLink> : null}
              {canViewDoctors ? <ButtonLink href="/admin/healthcare/doctors" icon="doctor" variant="secondary">Doctors</ButtonLink> : null}
              {canViewOrders ? <ButtonLink href="/admin/commerce/orders" icon="shop" variant="secondary">Orders</ButtonLink> : null}
              {canViewEnrollments ? <ButtonLink href="/admin/learning/enrollments" icon="learning" variant="secondary">Enrollments</ButtonLink> : null}
              {canViewWebsite ? <ButtonLink href="/admin/website" icon="globe" variant="secondary">Website CMS</ButtonLink> : null}
              {canViewSupport ? <ButtonLink href="/admin/messages/support" icon="message" variant="secondary">Support</ButtonLink> : null}
              {canViewFinance ? <ButtonLink href="/admin/finance/transactions" icon="file" variant="secondary">Finance</ButtonLink> : null}
            </div>
          </SectionCard>

          <SectionCard className="member-workspace-card" title="Member account" description="Use your own Holy Life account without leaving this signed-in identity.">
            <div className="member-workspace-callout">
              <div>
                <strong>Personal workspace</strong>
                <p>Appointments, prescriptions, courses, orders, payments, saved items, profile, and support stay limited to your own member data.</p>
              </div>
              <ButtonLink href="/dashboard" icon="profile">Open member account</ButtonLink>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
