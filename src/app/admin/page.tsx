import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  appointmentAccessWhere,
  doctorAccessWhere,
  patientAccessWhere,
} from "@/lib/appointments/access";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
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
    publishedArticles,
    draftContent,
    openSupportTickets,
    campaigns,
    deliveries,
    pendingPayments,
    paymentTransactions,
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
      ? db.blogPost.count({ where: { status: "PUBLISHED" } })
      : Promise.resolve(0),
    canViewWebsite
      ? Promise.all([
          db.websitePage.count({ where: { status: "DRAFT" } }),
          db.blogPost.count({
            where: { status: { in: ["DRAFT", "SCHEDULED"] } },
          }),
        ]).then(([pages, posts]) => pages + posts)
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
    db.auditLog.findMany({
      where: { actorId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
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
    canViewWebsite,
    canViewCommunications,
    canViewFinance,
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

      <div className="dashboard-summary-intro">
        <strong>{visibleAreas} workspace{visibleAreas === 1 ? "" : "s"} available</strong>
        <span>Live database totals only. Open a workspace for detailed management.</span>
      </div>

      <div className="dashboard-summary-grid">
        {hasHealthcare ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-health"
            title="Healthcare"
            action={
              <ButtonLink href={healthcareHref} variant="quiet">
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
              <ButtonLink href={commerceHref} variant="quiet">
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
              <ButtonLink href={learningHref} variant="quiet">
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

        {canViewWebsite ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-website"
            title="Website & content"
            action={
              <ButtonLink href="/admin/website" variant="quiet">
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
                <span>Published articles</span>
                <strong>{publishedArticles}</strong>
              </div>
              <div>
                <span>Draft / scheduled</span>
                <strong>{draftContent}</strong>
              </div>
            </div>
          </SectionCard>
        ) : null}

        {canViewCommunications ? (
          <SectionCard
            className="dashboard-summary-card dashboard-summary-communications"
            title="Communications"
            action={
              <ButtonLink href="/admin/messages" variant="quiet">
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
              <ButtonLink href="/admin/finance/transactions" variant="quiet">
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
        <div className="dashboard-activity-list">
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
