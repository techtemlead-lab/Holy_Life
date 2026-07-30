import { ButtonLink, MetricCard, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";

const appointments = [
  { doctor: "Dr. Kawsar Ahmed", service: "Wellness consultation", date: "30 Jul, 10:30 AM", status: "Confirmed" },
  { doctor: "Dr. Nusrat Jahan", service: "Nutrition follow-up", date: "06 Aug, 4:00 PM", status: "Pending" },
];

const orders = [
  { id: "HL-2048", item: "Digital blood pressure monitor", date: "28 Jul 2026", status: "Processing" },
  { id: "HL-1983", item: "Wellness starter pack", date: "18 Jul 2026", status: "Delivered" },
];

export default async function DashboardPage() {
  const session = await requireAuthenticatedSession("/dashboard");
  const firstName = session.user.name.split(" ")[0] ?? session.user.name;
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Dashboard" }]}
        description="Healthcare, learning, and shopping activity in one simple workspace."
        eyebrow="Wednesday, 29 July"
        title={`Good afternoon, ${firstName}`}
        actions={<ButtonLink href="/appointment" icon="calendar">Book appointment</ButtonLink>}
      />

      <section className="metric-grid metric-grid-three" aria-label="Dashboard summary">
        <MetricCard label="Next appointment" value="Tomorrow" helper="10:30 AM" icon="appointment" tone="health" />
        <MetricCard label="Course progress" value="68%" helper="4 lessons left" icon="learning" tone="learning" />
        <MetricCard label="Active order" value="1" helper="Processing" icon="package" tone="commerce" />
      </section>

      <div className="content-grid content-grid-main">
        <div className="content-stack">
          <SectionCard
            title="Healthcare"
            description="Appointments, prescriptions, and your wellness plan."
            action={<ButtonLink href="/dashboard/healthcare/appointments" variant="quiet">View all</ButtonLink>}
          >
            <div className="compact-list">
              {appointments.map((appointment) => (
                <article className="compact-list-item" key={`${appointment.doctor}-${appointment.date}`}>
                  <div className="list-avatar list-avatar-health">{appointment.doctor.split(" ").slice(1, 3).map((part) => part[0]).join("")}</div>
                  <div className="compact-list-copy">
                    <strong>{appointment.doctor}</strong>
                    <span>{appointment.service}</span>
                  </div>
                  <div className="compact-list-meta">
                    <strong>{appointment.date}</strong>
                    <StatusBadge tone={appointment.status === "Confirmed" ? "success" : "warning"}>{appointment.status}</StatusBadge>
                  </div>
                </article>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Continue learning"
            description="Your active health and wellness course."
            action={<ButtonLink href="/dashboard/learning/courses/active" variant="quiet">Open course</ButtonLink>}
          >
            <div className="course-progress-card">
              <div className="course-progress-art" aria-hidden="true">HL</div>
              <div className="course-progress-copy">
                <span className="content-kicker">Active course</span>
                <h3>Healthy Lifestyle Foundations</h3>
                <p>Understand sleep, nutrition, movement, and sustainable daily habits.</p>
                <ProgressBar label="Course completion" value={68} />
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard title="Quick actions" description="Common tasks from your account.">
            <div className="quick-action-grid">
              <ButtonLink href="/appointment" icon="appointment" variant="secondary">New appointment</ButtonLink>
              <ButtonLink href="/courses" icon="book" variant="secondary">Browse courses</ButtonLink>
              <ButtonLink href="/shop" icon="shop" variant="secondary">Open shop</ButtonLink>
              <ButtonLink href="/dashboard/support" icon="message" variant="secondary">Get support</ButtonLink>
            </div>
          </SectionCard>

          <SectionCard title="Recent orders" description="Latest activity from the Holy Life shop.">
            <div className="simple-table-wrap">
              <table className="simple-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.item}</strong>
                        <span>{order.id} · {order.date}</span>
                      </td>
                      <td><StatusBadge tone={order.status === "Delivered" ? "success" : "info"}>{order.status}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="Account notice" description="Important information from Holy Life.">
            <div className="notice-box">
              <strong>Complete your health profile</strong>
              <p>Add your blood group, allergies, and emergency contact before your next consultation.</p>
              <ButtonLink href="/dashboard/profile" variant="quiet">Update profile</ButtonLink>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
