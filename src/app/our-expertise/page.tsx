import type { Metadata } from "next";
import Link from "next/link";
import { DoctorCard } from "@/components/appointments/appointment-ui";
import { PublicShell } from "@/components/layout/public-shell";
import { listActiveDoctors } from "@/lib/appointments/queries";
import { todayInDhaka } from "@/lib/appointments/time";
import { intlLocale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Expertise | Holy Life",
  description: "Explore Holy Life clinical expertise, active professional profiles, and appointment availability.",
  alternates: { canonical: "/our-expertise" },
};

export default async function OurExpertisePage() {
  const [{ locale }, doctors] = await Promise.all([
    getUiPreferences(),
    listActiveDoctors(),
  ]);
  const selectedDate = todayInDhaka();

  return (
    <PublicShell>
      <section className="public-section public-section-muted doctors-directory-hero information-first-surface">
        <div className="public-container information-first-hero">
          <h1>{uiText(locale, "doctors.title")}</h1>
          <div className="information-first-actions">
            <span className="information-first-stat"><strong>{new Intl.NumberFormat(intlLocale(locale)).format(doctors.length)}</strong> {uiText(locale, "appointment.activeDoctors")}</span>
            <Link className="public-primary-button" href="/appointment">{uiText(locale, "appointment.book")}</Link>
          </div>
        </div>
      </section>

      <section className="public-section doctors-directory-section">
        <div className="public-container">
          {doctors.length ? (
            <div className="doctor-card-grid">
              {doctors.map((doctor) => (
                <DoctorCard doctor={doctor} key={doctor.id} locale={locale} selectedDate={selectedDate} />
              ))}
            </div>
          ) : (
            <div className="commerce-empty-public">
              <h2>{uiText(locale, "doctors.emptyTitle")}</h2>
              <p>{uiText(locale, "doctors.emptyDescription")}</p>
              <Link className="public-secondary-button" href="/contact">
                {uiText(locale, "doctors.contactSupport")}
              </Link>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
