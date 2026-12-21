import type { Metadata } from "next";
import Link from "next/link";
import { DoctorCard } from "@/components/appointments/appointment-ui";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { PublicShell } from "@/components/layout/public-shell";
import { listActiveDoctors } from "@/lib/appointments/queries";
import { todayInDhaka } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Expertise",
  description: "Explore Holy Life clinical expertise, active professional profiles, and appointment availability.",
  alternates: { canonical: "/our-expertise" },
};

export default async function OurExpertisePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; department?: string }>;
}) {
  const query = await searchParams;
  const searchTerm = (query.q ?? "").trim().toLowerCase();
  const departmentSlug = (query.department ?? "").trim();

  const [{ locale }, rawDoctors, departments] = await Promise.all([
    getUiPreferences(),
    listActiveDoctors(departmentSlug || null),
    db.medicalDepartment.findMany({
      where: { isActive: true, doctors: { some: { status: "ACTIVE" } } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true, nameBn: true },
    }),
  ]);

  const doctors = searchTerm
    ? rawDoctors.filter((doctor) =>
        [
          doctor.name,
          doctor.nameBn ?? "",
          doctor.specialization,
          doctor.specializationBn ?? "",
          doctor.qualifications ?? "",
          doctor.department.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(searchTerm),
      )
    : rawDoctors;

  const selectedDate = todayInDhaka();
  const hasFilters = Boolean(searchTerm || departmentSlug);

  return (
    <PublicShell>
      <section className="public-section public-section-muted doctors-directory-hero information-first-surface">
        <div className="public-container information-first-hero">
          <h1>{uiText(locale, "doctors.title")}</h1>
          <div className="information-first-actions">
            <span className="information-first-stat">
              <strong>{new Intl.NumberFormat(intlLocale(locale)).format(doctors.length)}</strong>{" "}
              {uiText(locale, "appointment.activeDoctors")}
            </span>
            <Link className="public-primary-button" href="/appointment">
              {uiText(locale, "appointment.book")}
            </Link>
          </div>
        </div>
      </section>

      <section className="public-section doctors-directory-section">
        <div className="public-container space-y-6">
          <AutoFilterForm className="commerce-filter-bar">
            <input
              aria-label={locale === "bn" ? "ডাক্তার বা বিভাগ খুঁজুন" : "Search doctors or specialties"}
              defaultValue={query.q ?? ""}
              name="q"
              placeholder={
                locale === "bn"
                  ? "ডাক্তারের নাম বা বিশেষত্ব লিখুন..."
                  : "Search doctor name, specialty, or degree..."
              }
            />
            <select
              aria-label={uiText(locale, "appointment.department")}
              defaultValue={departmentSlug}
              name="department"
            >
              <option value="">{uiText(locale, "appointment.allDepartments")}</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.slug}>
                  {localizedText(locale, dept.name, dept.nameBn)}
                </option>
              ))}
            </select>
            {hasFilters ? (
              <Link className="public-secondary-button" href="/our-expertise">
                {uiText(locale, "commerce.resetFilters")}
              </Link>
            ) : null}
          </AutoFilterForm>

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
              <Link className="public-secondary-button" href="/our-expertise">
                {uiText(locale, "commerce.resetFilters")}
              </Link>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
