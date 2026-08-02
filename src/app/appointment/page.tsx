import type { Metadata } from "next";
import Link from "next/link";
import { AppointmentFlash, DoctorAvatar, DoctorCard, SlotPicker } from "@/components/appointments/appointment-ui";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { getCurrentSession } from "@/lib/auth/session";
import { getDoctorAvailability, listActiveDoctors } from "@/lib/appointments/queries";
import { addDaysToDateInput, compareDateInputs, formatDisplayDate, isDateInput, todayInDhaka } from "@/lib/appointments/time";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Doctors & Appointment | Holy Life",
  description: "Choose a Holy Life doctor, check real availability, and request an appointment online.",
  alternates: { canonical: "/appointment" },
};

type AppointmentPageSearch = {
  doctorId?: string;
  date?: string;
  department?: string;
  success?: string;
  error?: string;
};

export default async function AppointmentPage({ searchParams }: { searchParams: Promise<AppointmentPageSearch> }) {
  const params = await searchParams;
  const today = todayInDhaka();
  const maximumDate = addDaysToDateInput(today, 90);
  const requestedDate = isDateInput(params.date ?? "") ? params.date! : today;
  const selectedDate = compareDateInputs(requestedDate, today) >= 0 && compareDateInputs(requestedDate, maximumDate) <= 0 ? requestedDate : today;
  const [departments, doctors, session] = await Promise.all([
    db.medicalDepartment.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
    listActiveDoctors(params.department ?? null),
    getCurrentSession(),
  ]);
  const selectedDoctorId = doctors.some((doctor) => doctor.id === params.doctorId)
    ? params.doctorId!
    : doctors[0]?.id ?? "";
  const availability = selectedDoctorId ? await getDoctorAvailability(selectedDoctorId, selectedDate) : null;
  const selectedDoctor = availability?.doctor ?? doctors.find((doctor) => doctor.id === selectedDoctorId) ?? null;
  const dateChoices = Array.from({ length: 7 }, (_, index) => addDaysToDateInput(today, index));

  return (
    <PublicShell>
      <section className="appointment-hero">
        <div className="public-container appointment-hero-grid">
          <div>
            <span className="public-eyebrow">Doctor-led care · Real availability</span>
            <h1>Book the right consultation without waiting on the phone.</h1>
            <p>Review doctor profiles, choose a live slot, and track every appointment from your Holy Life dashboard.</p>
            <div className="appointment-hero-actions">
              <Link className="public-primary-button" href="#book">Book appointment</Link>
              <Link className="public-secondary-button" href="#doctors">Meet the doctors</Link>
            </div>
          </div>
          <div className="appointment-trust-card">
            <div><Icon name="doctor" size={21} /><span><strong>{doctors.length}</strong> active doctors</span></div>
            <div><Icon name="calendar" size={21} /><span><strong>Live</strong> schedule and capacity</span></div>
            <div><Icon name="shield" size={21} /><span><strong>Secure</strong> patient account history</span></div>
          </div>
        </div>
      </section>

      <section className="public-section" id="book">
        <div className="public-container">
          <AppointmentFlash error={params.error} success={params.success} />
          <div className="appointment-section-heading">
            <div><span className="content-kicker">Availability</span><h2>Choose doctor, date, and time</h2><p>Slots shown below are calculated from the doctor&apos;s weekly schedule, leave, blocked time, and existing bookings.</p></div>
          </div>

          <div className="appointment-booking-layout">
            <aside className="appointment-selector-card">
              <form action="/appointment" method="get">
                <label className="form-field">
                  <span>Department</span>
                  <select defaultValue={params.department ?? ""} name="department">
                    <option value="">All departments</option>
                    {departments.map((department) => <option key={department.id} value={department.slug}>{department.name}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span>Doctor</span>
                  <select defaultValue={selectedDoctorId} name="doctorId" required>
                    {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} — {doctor.specialization}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span>Appointment date</span>
                  <input min={today} max={maximumDate} defaultValue={selectedDate} name="date" required type="date" />
                </label>
                <button className="public-primary-button public-button-full" type="submit">Check live availability</button>
              </form>

              <div className="appointment-date-shortcuts" aria-label="Next seven days">
                {dateChoices.map((date) => (
                  <Link
                    className={date === selectedDate ? "is-active" : ""}
                    href={`/appointment?doctorId=${encodeURIComponent(selectedDoctorId)}&date=${date}${params.department ? `&department=${encodeURIComponent(params.department)}` : ""}#book`}
                    key={date}
                  >
                    <strong>{new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</strong>
                    <span>{date.slice(8)}</span>
                  </Link>
                ))}
              </div>
            </aside>

            <div className="appointment-booking-card">
              {selectedDoctor ? (
                <>
                  <div className="appointment-selected-doctor">
                    <DoctorAvatar imageUrl={selectedDoctor.imageUrl} name={selectedDoctor.name} />
                    <div>
                      <span className="content-kicker">{selectedDoctor.department.name}</span>
                      <h3>{selectedDoctor.name}</h3>
                      <p>{selectedDoctor.designation} · {selectedDoctor.specialization}</p>
                      <span>{formatDisplayDate(selectedDate)} · Consultation fee ৳{Number(selectedDoctor.consultationFee).toLocaleString("en-BD")}</span>
                    </div>
                  </div>

                  {session ? (
                    <form action="/api/appointments/book" className="appointment-booking-form" method="post">
                      <input name="doctorId" type="hidden" value={selectedDoctor.id} />
                      <input name="date" type="hidden" value={selectedDate} />
                      <div className="form-field">
                        <span>Available time</span>
                        <SlotPicker slots={availability?.slots ?? []} />
                      </div>
                      <div className="appointment-form-grid">
                        <label className="form-field"><span>Patient name</span><input defaultValue={session.user.name} maxLength={100} name="patientName" required /></label>
                        <label className="form-field"><span>Mobile number</span><input defaultValue={session.user.phone ?? ""} inputMode="tel" maxLength={20} name="patientPhone" placeholder="01XXXXXXXXX" required /></label>
                        <label className="form-field"><span>Email</span><input defaultValue={session.user.email ?? ""} maxLength={254} name="patientEmail" type="email" /></label>
                        <label className="form-field"><span>Service</span><select defaultValue="Consultation" name="serviceType"><option>Consultation</option><option>Follow-up</option><option>Nutrition consultation</option><option>Fitness assessment</option></select></label>
                      </div>
                      <label className="form-field"><span>Reason for visit</span><textarea maxLength={1000} name="reason" placeholder="Briefly describe what you want to discuss." rows={4} /></label>
                      <button className="public-primary-button public-button-full" disabled={!availability?.slots.some((slot) => slot.available > 0)} type="submit">Request appointment</button>
                      <p className="appointment-form-note">Your request starts as Pending. Holy Life staff can confirm, reschedule, or contact you from the appointment queue.</p>
                    </form>
                  ) : (
                    <div className="appointment-signin-prompt">
                      <Icon name="lock" size={23} />
                      <h3>Sign in before booking</h3>
                      <p>Your appointment will be connected to your patient dashboard and protected account history.</p>
                      <div><Link className="public-primary-button" href={`/login?returnTo=${encodeURIComponent(`/appointment?doctorId=${selectedDoctor.id}&date=${selectedDate}`)}`}>Sign in</Link><Link className="public-secondary-button" href="/register">Create account</Link></div>
                    </div>
                  )}
                </>
              ) : (
                <div className="appointment-empty-inline"><Icon name="doctor" size={24} /><div><strong>No active doctor found</strong><span>Try another department or check again later.</span></div></div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="public-section public-section-muted" id="doctors">
        <div className="public-container">
          <div className="appointment-section-heading"><div><span className="content-kicker">Clinical team</span><h2>Meet Holy Life doctors</h2><p>Profiles, specialization, fees, and current availability are managed from the permission-protected admin panel.</p></div></div>
          <div className="doctor-card-grid">
            {doctors.map((doctor) => <DoctorCard doctor={doctor} key={doctor.id} selectedDate={selectedDate} />)}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
