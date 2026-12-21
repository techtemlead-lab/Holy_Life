import { AppointmentFlash, DoctorAvatar, SlotPicker } from "@/components/appointments/appointment-ui";
import { AdminCreateModeWrapper } from "@/components/appointments/admin-create-mode-wrapper";
import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { getDoctorAvailability, listActiveDoctors } from "@/lib/appointments/queries";
import { addDaysToDateInput, compareDateInputs, isDateInput, todayInDhaka } from "@/lib/appointments/time";

export const dynamic = "force-dynamic";

export default async function CreateAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ doctorId?: string; date?: string; success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.appointments.appointment.create",
    "/admin/healthcare/appointments/create",
  );
  const params = await searchParams;
  const today = todayInDhaka();
  const maximumDate = addDaysToDateInput(today, 90);
  const requestedDate = isDateInput(params.date ?? "") ? params.date! : today;
  const date =
    compareDateInputs(requestedDate, today) >= 0 &&
    compareDateInputs(requestedDate, maximumDate) <= 0
      ? requestedDate
      : today;
  const doctors = await listActiveDoctors(
    null,
    doctorAccessWhere(session.user, "healthcare.appointments.appointment.create"),
  );
  const doctorId = doctors.some((doctor) => doctor.id === params.doctorId)
    ? params.doctorId!
    : doctors[0]?.id ?? "";
  const availability = doctorId ? await getDoctorAvailability(doctorId, date) : null;
  const openSlotCount = availability?.slots.filter((slot) => slot.available > 0).length ?? 0;
  const remainingCapacity =
    availability?.slots.reduce((total, slot) => total + Math.max(slot.available, 0), 0) ?? 0;

  const openOnlineCount = availability?.onlineSlots.filter((slot) => slot.available > 0).length ?? 0;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Appointments", href: "/admin/healthcare/appointments" },
          { label: "Create" },
        ]}
        description="Create a confirmed appointment with live doctor availability and one focused booking flow."
        eyebrow="Manual booking"
        title="New appointment"
      />
      <ManagementModeTabs
        addHref="/admin/healthcare/appointments/create"
        addLabel="Add appointment"
        baseHref="/admin/healthcare/appointments"
        dataLabel="Appointments"
        mode="add"
      />
      <AppointmentFlash error={params.error} success={params.success} />

      <div className="appointment-create-page">
        <SectionCard
          description="Choose the doctor and date first. Availability refreshes before any patient details are submitted."
          title="Doctor and availability"
        >
          <form className="appointment-create-selector" method="get">
            <label className="form-field appointment-create-doctor-field">
              <span>Doctor</span>
              <select defaultValue={doctorId} name="doctorId" required>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} — {doctor.specialization}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field appointment-create-date-field">
              <span>Date</span>
              <input
                defaultValue={date}
                max={maximumDate}
                min={today}
                name="date"
                required
                type="date"
              />
            </label>
            <button className="ui-button ui-button-secondary appointment-create-check-slots" type="submit">
              Check slots
            </button>
          </form>

          {availability ? (
            <div className="appointment-create-doctor-summary">
              <div className="appointment-create-doctor-identity">
                <DoctorAvatar
                  imageUrl={availability.doctor.imageUrl}
                  name={availability.doctor.name}
                  size="small"
                />
                <div>
                  <div className="appointment-create-doctor-title-row">
                    <strong>{availability.doctor.name}</strong>
                    <span className="appointment-create-status-pill">Active</span>
                  </div>
                  <span>
                    {availability.doctor.specialization} · {availability.doctor.department.name}
                  </span>
                </div>
              </div>
              <div className="appointment-create-doctor-facts">
                <div>
                  <span>Consultation</span>
                  <strong>৳{Number(availability.doctor.consultationFee).toLocaleString("en-BD")}</strong>
                </div>
                <div>
                  <span>Experience</span>
                  <strong>{availability.doctor.experienceYears} years</strong>
                </div>
                <div>
                  <span>Chamber</span>
                  <strong>{availability.doctor.roomLabel || "Not set"}</strong>
                </div>
                <div>
                  <span>Open slots</span>
                  <strong>{openSlotCount}</strong>
                </div>
              </div>
            </div>
          ) : null}
        </SectionCard>

        {availability ? (
          <form
            action="/api/admin/healthcare/appointments"
            className="appointment-create-booking-form"
            method="post"
          >
            <input name="doctorId" type="hidden" value={availability.doctor.id} />
            <input name="date" type="hidden" value={date} />

            <div className="appointment-create-workspace">
              <div className="content-stack">
                <SectionCard
                  description="Enter only the information staff need to identify the patient and prepare the visit."
                  title="Appointment information"
                >
                  <div className="appointment-create-patient-grid">
                    <label className="form-field">
                      <span>Patient name</span>
                      <input
                        autoComplete="name"
                        maxLength={100}
                        name="patientName"
                        placeholder="Enter patient full name"
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>Mobile number</span>
                      <input
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={20}
                        name="patientPhone"
                        placeholder="01XXXXXXXXX"
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>Email</span>
                      <input
                        autoComplete="email"
                        maxLength={254}
                        name="patientEmail"
                        placeholder="Optional"
                        type="email"
                      />
                    </label>
                    <label className="form-field">
                      <span>Service</span>
                      <select defaultValue="Consultation" name="serviceType">
                        <option>Consultation</option>
                        <option>Follow-up</option>
                        <option>Nutrition consultation</option>
                        <option>Fitness assessment</option>
                      </select>
                    </label>
                  </div>

                  <label className="form-field appointment-create-reason-field">
                    <span>Reason for visit</span>
                    <textarea
                      maxLength={1000}
                      name="reason"
                      placeholder="Briefly describe the reason for this visit"
                      rows={4}
                    />
                  </label>

                  <label className="form-field appointment-create-note-field">
                    <span>Internal note</span>
                    <textarea
                      maxLength={2000}
                      name="notes"
                      placeholder="Optional staff-only note; this is not shown to the patient"
                      rows={3}
                    />
                  </label>
                </SectionCard>
              </div>

              <aside className="content-stack appointment-create-side-stack">
                <SectionCard
                  description="Choose one live slot, review the booking context, then confirm."
                  title="Time and confirmation"
                >
                  <div className="appointment-create-slot-heading">
                    <div>
                      <span>Available time</span>
                      <strong>{openSlotCount} open slots</strong>
                    </div>
                    <span>{remainingCapacity} total seats available</span>
                  </div>

                  <AdminCreateModeWrapper
                    nextSerial={availability.nextSerial}
                    offlineSessions={availability.offlineSessions}
                    onlineCount={openOnlineCount}
                  >
                    <SlotPicker slots={availability.slots} />
                  </AdminCreateModeWrapper>

                  <div className="appointment-create-confirmation-summary">
                    <div>
                      <span>Doctor</span>
                      <strong>{availability.doctor.name}</strong>
                    </div>
                    <div>
                      <span>Date</span>
                      <strong>{date}</strong>
                    </div>
                    <div>
                      <span>Fee</span>
                      <strong>৳{Number(availability.doctor.consultationFee).toLocaleString("en-BD")}</strong>
                    </div>
                    <div>
                      <span>Queue state</span>
                      <strong>Confirmed</strong>
                    </div>
                  </div>

                  <div className="appointment-create-queue-note">
                    <strong>Creates a confirmed booking</strong>
                    <span>The appointment is added to the live queue immediately after a successful save.</span>
                  </div>

                  <button
                    className="ui-button ui-button-primary appointment-create-submit"
                    disabled={!availability.slots.some((slot) => slot.available > 0)}
                    type="submit"
                  >
                    Create confirmed appointment
                  </button>
                </SectionCard>
              </aside>
            </div>
          </form>
        ) : (
          <div className="appointment-create-empty">
            <div className="table-empty">Create an active doctor and schedule before booking.</div>
          </div>
        )}
      </div>
    </>
  );
}
