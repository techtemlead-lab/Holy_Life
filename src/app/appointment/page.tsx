import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";

const doctors = [
  { initials: "KA", name: "Dr. Kawsar Ahmed", specialty: "Lifestyle medicine & wellness", availability: "Today, 4 slots" },
  { initials: "NJ", name: "Dr. Nusrat Jahan", specialty: "Nutrition & weight management", availability: "Tomorrow, 6 slots" },
  { initials: "FK", name: "Dr. Farhan Kabir", specialty: "Fitness & preventive care", availability: "Friday, 3 slots" },
];

export default function AppointmentPage() {
  return (
    <PublicShell>
      <section className="public-page-hero public-page-hero-health">
        <div className="public-container public-page-hero-grid">
          <div>
            <span className="public-eyebrow">Doctor & appointment</span>
            <h1>Book the right care without a complicated process.</h1>
            <p>Choose a doctor, select your preferred time, and track every appointment from your Holy Life dashboard.</p>
          </div>
          <div className="public-page-hero-note">
            <Icon name="shield" size={23} />
            <div><strong>Your health information stays protected</strong><span>Access is limited by role and every sensitive action is designed to be auditable.</span></div>
          </div>
        </div>
      </section>

      <section className="public-section public-section-compact">
        <div className="public-container public-booking-grid">
          <div>
            <div className="public-section-heading public-section-heading-left">
              <span>Available doctors</span>
              <h2>Choose a healthcare professional</h2>
              <p>Doctor schedules below are Phase 1 design samples. Live availability will be connected in the appointment implementation phase.</p>
            </div>
            <div className="doctor-card-list">
              {doctors.map((doctor) => (
                <article className="doctor-card" key={doctor.name}>
                  <div className="doctor-card-avatar">{doctor.initials}</div>
                  <div><h3>{doctor.name}</h3><p>{doctor.specialty}</p><span><Icon name="calendar" size={16} />{doctor.availability}</span></div>
                  <button type="button">Select</button>
                </article>
              ))}
            </div>
          </div>

          <aside className="booking-form-card">
            <span className="booking-step">Appointment request</span>
            <h2>Tell us what you need</h2>
            <div className="public-form-grid">
              <label><span>Full name</span><input placeholder="Your full name" /></label>
              <label><span>Phone number</span><input placeholder="01XXXXXXXXX" /></label>
              <label><span>Service</span><select defaultValue=""><option value="" disabled>Select a service</option><option>Wellness consultation</option><option>Nutrition follow-up</option><option>Fitness assessment</option></select></label>
              <label><span>Preferred date</span><input type="date" /></label>
              <label className="form-span-two"><span>Short note</span><textarea rows={4} placeholder="Briefly describe your concern" /></label>
            </div>
            <button className="public-primary-button public-form-submit" type="button">Continue to time selection <Icon name="arrow-right" size={18} /></button>
            <p className="form-helper">No payment is taken at this step.</p>
          </aside>
        </div>
      </section>

      <section className="public-section public-section-soft public-section-compact">
        <div className="public-container public-process-grid">
          <article><span>1</span><h3>Request</h3><p>Choose a doctor, service, and preferred time.</p></article>
          <article><span>2</span><h3>Confirmation</h3><p>The Holy Life team reviews and confirms availability.</p></article>
          <article><span>3</span><h3>Consultation</h3><p>Attend your visit and access follow-up information securely.</p></article>
        </div>
      </section>
    </PublicShell>
  );
}
