import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";

const appointments = [
  { patient: "Ayesha Rahman", doctor: "Dr. Kawsar Ahmed", time: "9:30 AM", type: "Diabetes consultation", status: "Waiting" },
  { patient: "Mahmud Hasan", doctor: "Dr. Kawsar Ahmed", time: "10:15 AM", type: "Weight management", status: "Confirmed" },
  { patient: "Nusrat Akter", doctor: "Dr. Nusrat Jahan", time: "11:00 AM", type: "Nutrition follow-up", status: "Pending" },
  { patient: "Sabbir Hossain", doctor: "Dr. Farhan Kabir", time: "12:30 PM", type: "Fitness assessment", status: "Confirmed" },
];

const tasks = [
  { title: "Review 8 pending appointment requests", department: "Healthcare", tone: "warning" as const },
  { title: "Confirm 5 orders before 5:00 PM", department: "E-commerce", tone: "info" as const },
  { title: "Publish 2 reviewed course lessons", department: "Learning", tone: "neutral" as const },
];

export default function AdminPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
        description="A clear operational view across healthcare, e-commerce, and courses."
        eyebrow="Operations workspace"
        title="Admin dashboard"
        actions={<ButtonLink href="/admin/healthcare/appointments/create" icon="appointment">New appointment</ButtonLink>}
      />

      <section className="metric-grid metric-grid-four" aria-label="Operational summary">
        <MetricCard label="Today's appointments" value="24" helper="8 pending" icon="appointment" tone="health" />
        <MetricCard label="Open orders" value="17" helper="5 need action" icon="package" tone="commerce" />
        <MetricCard label="Active learners" value="286" helper="12 new this week" icon="learning" tone="learning" />
        <MetricCard label="Follow-ups due" value="11" helper="Today" icon="calendar" tone="warning" />
      </section>

      <div className="content-grid content-grid-main">
        <div className="content-stack">
          <SectionCard
            title="Today's appointment queue"
            description="Current patient flow across all doctors."
            action={<ButtonLink href="/admin/healthcare/appointments/all" variant="quiet">View schedule</ButtonLink>}
          >
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((appointment) => (
                    <tr key={`${appointment.patient}-${appointment.time}`}>
                      <td>
                        <strong>{appointment.patient}</strong>
                        <span>{appointment.type}</span>
                      </td>
                      <td>{appointment.doctor}</td>
                      <td>{appointment.time}</td>
                      <td>
                        <StatusBadge
                          tone={appointment.status === "Confirmed" ? "success" : appointment.status === "Waiting" ? "info" : "warning"}
                        >
                          {appointment.status}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="Department activity" description="Recent changes that affect daily operations.">
            <div className="timeline-list">
              <article className="timeline-item">
                <span className="timeline-dot timeline-health" />
                <div><strong>Appointment confirmed</strong><p>Ayesha Rahman · Dr. Kawsar Ahmed · 4 minutes ago</p></div>
              </article>
              <article className="timeline-item">
                <span className="timeline-dot timeline-commerce" />
                <div><strong>Order moved to processing</strong><p>HL-2048 · Digital blood pressure monitor · 12 minutes ago</p></div>
              </article>
              <article className="timeline-item">
                <span className="timeline-dot timeline-learning" />
                <div><strong>Course enrollment approved</strong><p>Healthy Lifestyle Foundations · 28 minutes ago</p></div>
              </article>
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard title="Needs attention" description="Items that should be handled today.">
            <div className="task-list">
              {tasks.map((task) => (
                <article className="task-item" key={task.title}>
                  <div>
                    <strong>{task.title}</strong>
                    <span>{task.department}</span>
                  </div>
                  <StatusBadge tone={task.tone}>Open</StatusBadge>
                </article>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Quick create" description="Start common operational workflows.">
            <div className="quick-action-grid">
              <ButtonLink href="/admin/healthcare/patients/create" icon="users" variant="secondary">Add patient</ButtonLink>
              <ButtonLink href="/admin/commerce/products/create" icon="package" variant="secondary">Add product</ButtonLink>
              <ButtonLink href="/admin/learning/courses/create" icon="book" variant="secondary">Add course</ButtonLink>
              <ButtonLink href="/admin/messages" icon="message" variant="secondary">Send message</ButtonLink>
            </div>
          </SectionCard>

          <SectionCard title="System status" description="Phase 0 infrastructure health.">
            <div className="status-list">
              <div><span>Application</span><StatusBadge tone="success">Online</StatusBadge></div>
              <div><span>PostgreSQL</span><StatusBadge tone="success">Connected</StatusBadge></div>
              <div><span>Background jobs</span><StatusBadge tone="neutral">Not enabled</StatusBadge></div>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
