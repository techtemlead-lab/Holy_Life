import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DoctorAvatar } from "@/components/appointments/appointment-ui";
import { SaveButton } from "@/components/dashboard/save-button";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { formatDisplayTime, todayInDhaka } from "@/lib/appointments/time";
import { getDoctorProfileMeta } from "@/lib/appointments/doctor-profile-meta";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isSavedItem } from "@/lib/dashboard/queries";
import { intlLocale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doctor = await db.doctorProfile.findFirst({
    where: { slug, status: "ACTIVE" },
    select: { name: true, specialization: true },
  });
  if (!doctor) return { title: "Expert not found | Holy Life" };
  const canonical = `/our-expertise/${slug}`;
  return {
    title: `${doctor.name} | Our Expertise | Holy Life`,
    description: doctor.specialization,
    alternates: { canonical },
    openGraph: { title: doctor.name, description: doctor.specialization, url: canonical, type: "profile" },
  };
}

function weekdayLabel(weekday: number, locale: string): string {
  const sunday = new Date(Date.UTC(2026, 7, 9 + weekday));
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(sunday);
}

export default async function ExpertiseProfilePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ success?: string; error?: string }> }) {
  const [{ slug }, query, session, preferences] = await Promise.all([params, searchParams, getCurrentSession(), getUiPreferences()]);
  const { locale } = preferences;
  const numberLocale = intlLocale(locale);
  const doctor = await db.doctorProfile.findFirst({
    where: { slug, status: "ACTIVE", department: { isActive: true } },
    include: { department: true, schedules: { where: { isActive: true }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] } },
  });
  if (!doctor) notFound();
  const [saved, profileMeta] = await Promise.all([
    session ? isSavedItem(session.user.id, "DOCTOR", doctor.id) : Promise.resolve(false),
    getDoctorProfileMeta(doctor.id),
  ]);
  const doctorName = localizedText(locale, doctor.name, doctor.nameBn);
  const departmentName = localizedText(locale, doctor.department.name, doctor.department.nameBn);
  const designation = localizedText(locale, doctor.designation, doctor.designationBn);
  const specialization = localizedText(locale, doctor.specialization, doctor.specializationBn);
  const qualifications = localizedOptionalText(locale, doctor.qualifications, doctor.qualificationsBn);
  const bio = localizedOptionalText(locale, doctor.bio, doctor.bioBn);
  const location = localizedOptionalText(locale, doctor.location, doctor.locationBn);
  const roomLabel = localizedOptionalText(locale, doctor.roomLabel, doctor.roomLabelBn);

  return (
    <PublicShell>
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:px-8">
          <aside className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
            <div className="flex justify-center">
              <DoctorAvatar imageUrl={doctor.imageUrl} name={doctorName} size="large" />
            </div>
            <div className="space-y-1.5 text-center">
              <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">{departmentName}</span>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{doctorName}</h1>
              <p className="text-sm text-muted-foreground">{designation} · {specialization}</p>
            </div>
            {query.success ? <div className="form-alert success">{query.success}</div> : null}
            {query.error ? <div className="form-alert error">{query.error}</div> : null}
            <div className="space-y-2.5 border-y border-border/70 py-4 text-sm text-foreground">
              <span className="flex items-start gap-2.5"><Icon name="file" size={17} /><span>{qualifications ?? uiText(locale, "doctor.clinicalConsultant")}</span></span>
              <span className="flex items-center gap-2.5"><Icon name="activity" size={17} /><span>{new Intl.NumberFormat(numberLocale).format(doctor.experienceYears)} {uiText(locale, "doctor.yearsExperience")}</span></span>
              <span className="flex items-center gap-2.5"><Icon name="appointment" size={17} /><span>{uiText(locale, "doctor.consultation")} ৳{Number(doctor.consultationFee).toLocaleString(numberLocale)}</span></span>
              {location ? <span className="flex items-start gap-2.5"><Icon name="home" size={17} /><span>{location}{roomLabel ? ` · ${roomLabel}` : ""}</span></span> : null}
            </div>
            <div className="flex flex-col gap-2.5">
              <Link className="public-primary-button h-10 w-full rounded-xl text-sm" href={`/appointment?doctorId=${doctor.id}&date=${todayInDhaka()}#book`}>{uiText(locale, "doctor.checkAvailability")}</Link>
              <SaveButton className="public-secondary-button h-10 w-full rounded-xl text-sm" itemType="DOCTOR" referenceId={doctor.id} returnTo={`/our-expertise/${doctor.slug}`} saved={saved} />
            </div>
          </aside>
          <div className="space-y-8">
            <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 shadow-2xs sm:p-8">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">{uiText(locale, "doctor.about")}</span>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">{uiText(locale, "doctor.clinicalProfile")}</h2>
              </div>
              {profileMeta.tagline ? (
                <blockquote className="border-l-2 border-emerald-600/60 bg-emerald-50/45 px-4 py-2.5 text-[14.5px] italic text-foreground/90 dark:bg-emerald-950/25">
                  &ldquo;{profileMeta.tagline}&rdquo;
                </blockquote>
              ) : null}
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-[15.5px]">{bio ?? uiText(locale, "doctor.defaultBio")}</p>
              {profileMeta.areasOfExpertise.length > 0 || profileMeta.languages.length > 0 ? (
                <div className="space-y-3 border-t border-border/70 pt-4">
                  {profileMeta.areasOfExpertise.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {locale === "bn" ? "বিশেষজ্ঞতার ক্ষেত্র:" : "Areas of expertise:"}
                      </span>
                      {profileMeta.areasOfExpertise.map((tag) => (
                        <span
                          className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[12.5px] font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                          key={tag}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {profileMeta.languages.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {locale === "bn" ? "ভাষা:" : "Languages:"}
                      </span>
                      {profileMeta.languages.map((lang) => (
                        <span
                          className="inline-flex items-center rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-[12.5px] font-medium text-foreground"
                          key={lang}
                        >
                          {lang}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            {profileMeta.workExperience.length > 0 ? (
              <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 shadow-2xs sm:p-8">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
                    {locale === "bn" ? "কর্মঅভিজ্ঞতা" : "Clinical timeline"}
                  </span>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {locale === "bn" ? "কর্মঅভিজ্ঞতা ও টাইমলাইন" : "Work experience & timeline"}
                  </h2>
                </div>
                <div className="space-y-3">
                  {profileMeta.workExperience.map((item) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-background px-4 py-3.5"
                      key={item.id}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <strong className="block text-[15px] font-semibold text-foreground">{item.role}</strong>
                        <span className="block text-[13.5px] text-muted-foreground">{item.institution}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.isCurrent ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {locale === "bn" ? "বর্তমান" : "Current"}
                          </span>
                        ) : null}
                        {item.startYear || item.endYear ? (
                          <span className="font-mono text-[12.5px] font-medium text-muted-foreground">
                            {[item.startYear, item.isCurrent ? "Present" : item.endYear].filter(Boolean).join(" – ")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 shadow-2xs sm:p-8">
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">{uiText(locale, "doctor.weeklySchedule")}</span>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">{uiText(locale, "doctor.regularHours")}</h2>
              </div>
              <div className="divide-y divide-border/70">
                {doctor.schedules.map((schedule) => (
                  <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-sm" key={schedule.id}>
                    <strong className="font-semibold text-foreground">{weekdayLabel(schedule.weekday, numberLocale)}</strong>
                    <span className="font-medium text-foreground">{formatDisplayTime(schedule.startTime, numberLocale)} – {formatDisplayTime(schedule.endTime, numberLocale)}</span>
                    <small className="w-full text-xs text-muted-foreground sm:w-auto">
                      {new Intl.NumberFormat(numberLocale).format(schedule.slotMinutes)}-{uiText(locale, "doctor.minuteSlots")}
                      {schedule.breakStart && schedule.breakEnd ? ` · ${uiText(locale, "doctor.break")} ${formatDisplayTime(schedule.breakStart, numberLocale)}–${formatDisplayTime(schedule.breakEnd, numberLocale)}` : ""}
                    </small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
