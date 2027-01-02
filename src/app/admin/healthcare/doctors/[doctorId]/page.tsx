import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentFlash, DoctorAvatar } from "@/components/appointments/appointment-ui";
import { DoctorForm } from "@/components/appointments/doctor-form";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { getDoctorProfileMeta } from "@/lib/appointments/doctor-profile-meta";
import { formatDisplayDate } from "@/lib/appointments/time";
import { isDoctorRecordingAllowed } from "@/lib/consultation/recordings-service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DoctorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ doctorId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requirePermission("healthcare.doctors.doctor.view", "/admin/healthcare/doctors");
  const [{ doctorId }, query] = await Promise.all([params, searchParams]);
  const [doctor, departments, linkableUsers, profileMeta] = await Promise.all([
    db.doctorProfile.findFirst({
      where: { AND: [{ id: doctorId }, doctorAccessWhere(session.user)] },
      include: {
        department: true,
        user: { select: { id: true, name: true, email: true, status: true } },
        schedules: { orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
        appointments: {
          orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
          take: 5,
        },
      },
    }),
    db.medicalDepartment.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    db.user.findMany({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        email: { not: null },
        doctorProfile: null,
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      take: 200,
      select: { id: true, name: true, email: true, status: true },
    }),
    getDoctorProfileMeta(doctorId),
  ]);

  if (!doctor) notFound();

  const recordingEnabled = session.user.isSuperAdmin
    ? await isDoctorRecordingAllowed(doctor.id)
    : false;

  return (
    <div className="doctor-profile-detail-page doctor-profile-editor-page space-y-5 pb-10">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Doctors", href: "/admin/healthcare/doctors" },
          { label: doctor.name },
        ]}
        description={`${doctor.department.name} · ${doctor.specialization}`}
        eyebrow="Doctor profile"
        title={doctor.name}
        actions={
          <ButtonLink href={`/admin/healthcare/schedules?doctorId=${doctor.id}`} icon="calendar">
            Manage schedule
          </ButtonLink>
        }
      />

      <AppointmentFlash error={query.error} success={query.success} />

      <section className="doctor-profile-overview" aria-label="Doctor profile overview">
        <div className="doctor-profile-overview-identity">
          <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} />
          <div className="doctor-profile-overview-copy">
            <span className="doctor-profile-overview-kicker">Public Our Expertise profile</span>
            <div className="doctor-profile-overview-title-row">
              <h2>{doctor.name}</h2>
              <StatusBadge tone={doctor.status === "ACTIVE" ? "success" : doctor.status === "INACTIVE" ? "warning" : "neutral"}>
                {doctor.status}
              </StatusBadge>
            </div>
            <p>{doctor.designation} · {doctor.specialization}</p>
            <div className="doctor-profile-overview-meta">
              <span>{doctor.department.name}</span>
              <span>{doctor.experienceYears} years experience</span>
              <span>{doctor.isFeatured ? "Featured profile" : "Standard profile"}</span>
              <span>Index #{doctor.displayOrder}</span>
            </div>
          </div>
        </div>

        <div className="doctor-profile-overview-actions">
          <div className="doctor-profile-overview-stat">
            <span>Weekly windows</span>
            <strong>{doctor.schedules.length}</strong>
          </div>
          <div className="doctor-profile-overview-stat">
            <span>Consultation</span>
            <strong>৳{Number(doctor.consultationFee).toLocaleString("en-BD")}</strong>
          </div>
          <div className="doctor-profile-overview-stat">
            <span>Recent visits</span>
            <strong>{doctor.appointments.length}</strong>
          </div>
          <Link className="ui-button ui-button-secondary doctor-profile-public-link" href={`/our-expertise/${doctor.slug}`}>
            View public profile
          </Link>
        </div>
      </section>

      <div className="content-grid content-grid-main doctor-profile-workspace">
        <div className="content-stack">
          <SectionCard
            description="Keep public identity, chamber details, fees, biography, and visibility in one structured editor."
            title="Profile details"
          >
            <DoctorForm
              action={`/api/admin/healthcare/doctors/${doctor.id}`}
              departments={departments}
              doctor={doctor}
              linkableUsers={doctor.userId ? [] : linkableUsers}
              linkedUser={doctor.user}
              profileMeta={profileMeta}
              submitLabel="Save doctor profile"
            />
          </SectionCard>
        </div>

        <aside className="content-stack doctor-profile-side-stack">
          <SectionCard description="Quick operational context without repeating the full editor." title="Profile status">
            <div className="doctor-profile-facts">
              <div><span>Doctor code</span><strong className="font-mono">{doctor.code}</strong></div>
              <div><span>Display index</span><strong className="font-mono">#{doctor.displayOrder}</strong></div>
              <div><span>Department</span><strong>{doctor.department.name}</strong></div>
              <div><span>Visibility</span><strong>{doctor.status === "ACTIVE" ? "Public" : "Not public"}</strong></div>
              <div><span>Featured</span><strong>{doctor.isFeatured ? "Yes" : "No"}</strong></div>
              <div>
                <span>Login account</span>
                <strong>{doctor.user ? doctor.user.email || "Linked" : "Not linked"}</strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            description="Latest appointments linked to this doctor. Open a record for full workflow details."
            title="Recent appointments"
          >
            {doctor.appointments.length ? (
              <div className="doctor-profile-appointment-list">
                {doctor.appointments.map((appointment) => (
                  <Link
                    aria-label={`Open appointment ${appointment.code} for ${appointment.patientName}`}
                    className="doctor-profile-appointment-item"
                    href={`/admin/healthcare/appointments/${appointment.id}`}
                    key={appointment.id}
                  >
                    <div className="doctor-profile-appointment-copy">
                      <strong>{appointment.patientName}</strong>
                      <span>{appointment.code}</span>
                    </div>
                    <div className="doctor-profile-appointment-footer">
                      <span>{formatDisplayDate(appointment.appointmentDate)}</span>
                      <span aria-hidden="true">·</span>
                      <strong>{appointment.status}</strong>
                      <span className="doctor-profile-appointment-open">Open</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="table-empty">No appointments yet.</div>
            )}
          </SectionCard>

          {session.user.isSuperAdmin ? (
            <SectionCard
              description="When enabled, both this doctor and patients in this doctor's online consultations can record calls. Doctor recordings are shared with both; patient recordings remain private to that patient only."
              title="Video call recording access"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-[13.5px]">
                  <span className="text-muted-foreground">Permission status</span>
                  <StatusBadge tone={recordingEnabled ? "success" : "neutral"}>
                    {recordingEnabled ? "ENABLED" : "DISABLED"}
                  </StatusBadge>
                </div>
                <form action="/api/super-admin/healthcare/recording-access" method="post">
                  <input name="doctorId" type="hidden" value={doctor.id} />
                  <input name="enabled" type="hidden" value={recordingEnabled ? "false" : "true"} />
                  <input name="returnTo" type="hidden" value={`/admin/healthcare/doctors/${doctor.id}`} />
                  <button
                    className={`ui-button w-full ${recordingEnabled ? "ui-button-quiet" : "ui-button-primary"}`}
                    type="submit"
                  >
                    {recordingEnabled ? "Disable video recording" : "Enable video recording"}
                  </button>
                </form>
              </div>
            </SectionCard>
          ) : null}

          {doctor.status !== "ARCHIVED" ? (
            <SectionCard
              description="Archiving hides the public profile while preserving schedule and appointment history."
              title="Archive doctor"
            >
              <div className="doctor-profile-archive-action">
                <p>Use archive only when this doctor should no longer appear in public discovery.</p>
                <form action={`/api/admin/healthcare/doctors/${doctor.id}/archive`} method="post">
                  <button className="ui-button ui-button-secondary" type="submit">Archive profile</button>
                </form>
              </div>
            </SectionCard>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
