import Link from "next/link";
import { AppointmentFlash, DoctorAvatar } from "@/components/appointments/appointment-ui";
import { DoctorScheduleSelector } from "@/components/appointments/doctor-schedule-selector";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { formatDisplayDate, formatDisplayTime, todayInDhaka, utcDateToInput } from "@/lib/appointments/time";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const weekdayLabels = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function overrideLabel(kind: "LEAVE" | "BLOCKED" | "AVAILABLE"): string {
  if (kind === "LEAVE") return "Full-day leave";
  if (kind === "BLOCKED") return "Blocked period";
  return "Special availability";
}

export default async function DoctorSchedulesPage({
  searchParams,
}: {
  searchParams: Promise<{
    doctorId?: string;
    success?: string;
    error?: string;
    editScheduleId?: string;
    editOverrideId?: string;
  }>;
}) {
  const session = await requirePermission("healthcare.doctors.schedule.manage", "/admin/healthcare/schedules");
  const params = await searchParams;
  const doctors = await db.doctorProfile.findMany({
    where: {
      AND: [
        doctorAccessWhere(session.user, "healthcare.doctors.schedule.manage"),
        { status: { not: "ARCHIVED" } },
      ],
    },
    include: { department: true },
    orderBy: [{ status: "asc" }, { displayOrder: "asc" }, { name: "asc" }],
  });
  const selectedDoctorId = doctors.some((doctor) => doctor.id === params.doctorId)
    ? params.doctorId!
    : doctors[0]?.id ?? "";
  const selectedDoctor = selectedDoctorId
    ? await db.doctorProfile.findFirst({
        where: {
          AND: [
            { id: selectedDoctorId },
            doctorAccessWhere(session.user, "healthcare.doctors.schedule.manage"),
          ],
        },
        include: {
          department: true,
          schedules: { orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
          availability: {
            where: { date: { gte: new Date(`${todayInDhaka()}T00:00:00Z`) } },
            orderBy: [{ date: "asc" }, { startTime: "asc" }],
            take: 50,
          },
        },
      })
    : null;

  const editingSchedule = selectedDoctor?.schedules.find((schedule) => schedule.id === params.editScheduleId) ?? null;
  const editingOverride = selectedDoctor?.availability.find((override) => override.id === params.editOverrideId) ?? null;
  const basePath = selectedDoctor ? `/admin/healthcare/schedules?doctorId=${encodeURIComponent(selectedDoctor.id)}` : "/admin/healthcare/schedules";

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Schedules" }]}
        description="Configure recurring weekly windows, capacity, breaks, leave, blocked periods, and date-specific availability."
        eyebrow="Availability management"
        title="Doctor schedules"
      />
      <AppointmentFlash error={params.error} success={params.success} />
      <section aria-label="Doctor selector" className="schedule-selector-card">
        <div className="schedule-selector-heading">
          <strong>Doctor</strong>
          <span>Select a doctor to load the schedule automatically.</span>
        </div>
        <DoctorScheduleSelector
          key={selectedDoctorId || "none"}
          doctors={doctors.map((doctor) => ({ id: doctor.id, label: `${doctor.name} — ${doctor.department.name}` }))}
          selectedDoctorId={selectedDoctorId}
        />
      </section>

      {selectedDoctor ? (
        <>
          <div className="schedule-management-toolbar">
            <div className="schedule-management-summary" aria-label="Schedule summary">
              <span><strong>{selectedDoctor.schedules.length}</strong> weekly windows</span>
              <span><strong>{selectedDoctor.availability.length}</strong> upcoming overrides</span>
            </div>
            <Link
              className="ui-button ui-button-primary schedule-public-availability-button"
              href={`/appointment?doctorId=${selectedDoctor.id}&date=${todayInDhaka()}#book`}
            >
              Open public availability
            </Link>
          </div>

          <div className="content-grid schedule-management-grid">
            <div className="content-stack">
              <SectionCard description="Add one or more consultation windows for each weekday." title="Weekly schedule">
                <div className="schedule-doctor-heading">
                  <DoctorAvatar imageUrl={selectedDoctor.imageUrl} name={selectedDoctor.name} size="small" />
                  <div className="schedule-doctor-meta">
                    <div className="schedule-doctor-title-row">
                      <strong>{selectedDoctor.name}</strong>
                      <StatusBadge tone={selectedDoctor.status === "ACTIVE" ? "success" : "warning"}>
                        {selectedDoctor.status}
                      </StatusBadge>
                    </div>
                    <span>{selectedDoctor.specialization}</span>
                  </div>
                </div>

                <div className="schedule-record-list schedule-window-list">
                  {selectedDoctor.schedules.map((schedule) => (
                    <article className="schedule-record-card schedule-record-card-weekly" key={schedule.id}>
                      <div className="schedule-record-main">
                        <div className="schedule-record-heading">
                          <div>
                            <strong>{weekdayLabels[schedule.weekday] ?? `Day ${schedule.weekday}`}</strong>
                            <span>{formatDisplayTime(schedule.startTime)} – {formatDisplayTime(schedule.endTime)}</span>
                          </div>
                          <StatusBadge tone={schedule.isActive ? "success" : "neutral"}>
                            {schedule.isActive ? "Active" : "Disabled"}
                          </StatusBadge>
                        </div>
                        <div className="schedule-record-chips">
                          <span>{schedule.slotMinutes} min slots</span>
                          <span>Capacity {schedule.maxPatients}</span>
                          <span>
                            {schedule.breakStart && schedule.breakEnd
                              ? `Break ${formatDisplayTime(schedule.breakStart)}–${formatDisplayTime(schedule.breakEnd)}`
                              : "No break"}
                          </span>
                        </div>
                      </div>
                      <div className="schedule-record-actions">
                        <Link
                          className="table-action-button schedule-edit-action"
                          href={`${basePath}&editScheduleId=${encodeURIComponent(schedule.id)}#weekly-form`}
                        >
                          Edit
                        </Link>
                        <form action={`/api/admin/healthcare/schedules/${schedule.id}/delete`} method="post">
                          <button className="table-action-button schedule-remove-action" type="submit">Remove</button>
                        </form>
                      </div>
                    </article>
                  ))}
                  {selectedDoctor.schedules.length === 0 ? (
                    <div className="table-empty schedule-empty-state">No weekly schedule has been configured.</div>
                  ) : null}
                </div>

                <form action="/api/admin/healthcare/schedules" className="admin-form-stack schedule-create-form" id="weekly-form" method="post">
                  <input name="doctorId" type="hidden" value={selectedDoctor.id} />
                  {editingSchedule ? <input name="scheduleId" type="hidden" value={editingSchedule.id} /> : null}
                  {editingSchedule ? (
                    <div className="schedule-edit-banner">
                      <div>
                        <strong>Editing weekly window</strong>
                        <span>Update the saved record below. Changes keep the same doctor scope and audit trail.</span>
                      </div>
                      <Link href={`${basePath}#weekly-form`}>Cancel edit</Link>
                    </div>
                  ) : null}
                  <div className="admin-form-grid admin-form-grid-three schedule-weekly-fields">
                    <label className="form-field">
                      <span>Weekday</span>
                      <select defaultValue={String(editingSchedule?.weekday ?? 0)} name="weekday">
                        {weekdayLabels.map((label, index) => <option key={label} value={index}>{label}</option>)}
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Start time</span>
                      <input defaultValue={editingSchedule?.startTime ?? "09:00"} name="startTime" required type="time" />
                    </label>
                    <label className="form-field">
                      <span>End time</span>
                      <input defaultValue={editingSchedule?.endTime ?? "14:00"} name="endTime" required type="time" />
                    </label>
                    <label className="form-field">
                      <span>Slot duration</span>
                      <select defaultValue={String(editingSchedule?.slotMinutes ?? 30)} name="slotMinutes">
                        <option value="15">15 minutes</option>
                        <option value="20">20 minutes</option>
                        <option value="30">30 minutes</option>
                        <option value="45">45 minutes</option>
                        <option value="60">60 minutes</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Capacity per slot</span>
                      <input defaultValue={String(editingSchedule?.maxPatients ?? 1)} max="20" min="1" name="maxPatients" type="number" />
                    </label>
                    <label className="form-field">
                      <span>Break start</span>
                      <input defaultValue={editingSchedule?.breakStart ?? ""} name="breakStart" type="time" />
                    </label>
                    <label className="form-field">
                      <span>Break end</span>
                      <input defaultValue={editingSchedule?.breakEnd ?? ""} name="breakEnd" type="time" />
                    </label>
                    <label className="form-check form-check-inline">
                      <input defaultChecked={editingSchedule?.isActive ?? true} name="isActive" type="checkbox" />
                      <span><strong>Active</strong><small>Use this window for slot generation.</small></span>
                    </label>
                  </div>
                  <button className="ui-button ui-button-primary" type="submit">
                    {editingSchedule ? "Update weekly window" : "Save weekly window"}
                  </button>
                </form>
              </SectionCard>
            </div>

            <div className="content-stack">
              <SectionCard description="Create leave, block a time range, or add a special available window for one date." title="Date override">
                <div className="schedule-record-list schedule-override-list">
                  {selectedDoctor.availability.map((override) => (
                    <article className={`schedule-record-card schedule-record-card-${override.kind.toLowerCase()}`} key={override.id}>
                      <div className="schedule-record-main">
                        <div className="schedule-record-heading">
                          <div>
                            <strong>{formatDisplayDate(override.date)}</strong>
                            <span>
                              {override.startTime && override.endTime
                                ? `${formatDisplayTime(override.startTime)}–${formatDisplayTime(override.endTime)}`
                                : "Full day"}
                            </span>
                          </div>
                          <StatusBadge tone={override.kind === "AVAILABLE" ? "success" : override.kind === "BLOCKED" ? "warning" : "neutral"}>
                            {overrideLabel(override.kind)}
                          </StatusBadge>
                        </div>
                        <div className="schedule-record-chips">
                          {override.kind === "AVAILABLE" ? <span>{override.slotMinutes ?? 30} min slots</span> : null}
                          {override.kind === "AVAILABLE" ? <span>Capacity {override.maxPatients ?? 1}</span> : null}
                          {override.kind === "BLOCKED" ? <span>{override.startTime && override.endTime ? "Time range blocked" : "Full day blocked"}</span> : null}
                          {override.kind === "LEAVE" ? <span>Doctor unavailable</span> : null}
                        </div>
                        <p className="schedule-record-note">{override.reason ?? "No note"}</p>
                      </div>
                      <div className="schedule-record-actions">
                        <Link
                          className="table-action-button schedule-edit-action"
                          href={`${basePath}&editOverrideId=${encodeURIComponent(override.id)}#override-form`}
                        >
                          Edit
                        </Link>
                        <form action={`/api/admin/healthcare/availability/${override.id}/delete`} method="post">
                          <button className="table-action-button schedule-remove-action" type="submit">Remove</button>
                        </form>
                      </div>
                    </article>
                  ))}
                  {selectedDoctor.availability.length === 0 ? (
                    <div className="table-empty schedule-empty-state">No upcoming overrides.</div>
                  ) : null}
                </div>

                <form action="/api/admin/healthcare/availability" className="admin-form-stack schedule-override-form" id="override-form" method="post">
                  <input name="doctorId" type="hidden" value={selectedDoctor.id} />
                  {editingOverride ? <input name="overrideId" type="hidden" value={editingOverride.id} /> : null}
                  {editingOverride ? (
                    <div className="schedule-edit-banner">
                      <div>
                        <strong>Editing date override</strong>
                        <span>Update the saved override without creating a duplicate record.</span>
                      </div>
                      <Link href={`${basePath}#override-form`}>Cancel edit</Link>
                    </div>
                  ) : null}
                  <div className="admin-form-grid schedule-override-primary-grid">
                    <label className="form-field">
                      <span>Date</span>
                      <input defaultValue={editingOverride ? utcDateToInput(editingOverride.date) : ""} min={todayInDhaka()} name="date" required type="date" />
                    </label>
                    <label className="form-field">
                      <span>Override type</span>
                      <select defaultValue={editingOverride?.kind ?? "LEAVE"} name="kind">
                        <option value="LEAVE">Full-day leave</option>
                        <option value="BLOCKED">Block full day or time range</option>
                        <option value="AVAILABLE">Special available window</option>
                      </select>
                    </label>
                  </div>
                  <div className="admin-form-grid schedule-override-details-grid">
                    <label className="form-field">
                      <span>Start time (optional)</span>
                      <input defaultValue={editingOverride?.startTime ?? ""} name="startTime" type="time" />
                    </label>
                    <label className="form-field">
                      <span>End time (optional)</span>
                      <input defaultValue={editingOverride?.endTime ?? ""} name="endTime" type="time" />
                    </label>
                    <label className="form-field">
                      <span>Slot minutes</span>
                      <input defaultValue={String(editingOverride?.slotMinutes ?? 30)} min="5" name="slotMinutes" type="number" />
                    </label>
                    <label className="form-field">
                      <span>Capacity</span>
                      <input defaultValue={String(editingOverride?.maxPatients ?? 1)} min="1" name="maxPatients" type="number" />
                    </label>
                  </div>
                  <label className="form-field">
                    <span>Reason / note</span>
                    <input defaultValue={editingOverride?.reason ?? ""} maxLength={300} name="reason" placeholder="Conference, emergency leave, special clinic..." />
                  </label>
                  <button className="ui-button ui-button-primary" type="submit">
                    {editingOverride ? "Update override" : "Add override"}
                  </button>
                </form>
              </SectionCard>
            </div>
          </div>

        </>
      ) : (
        <SectionCard title="No doctors available"><div className="table-empty">Create a doctor profile before adding schedules.</div></SectionCard>
      )}
    </>
  );
}
