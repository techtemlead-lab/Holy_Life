import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { AppointmentFlash, DoctorAvatar, DoctorCard } from "@/components/appointments/appointment-ui";
import { BookingModeForm } from "@/components/appointments/booking-mode-form";
import { PublicAvailabilityWorkspace } from "@/components/appointments/public-availability-workspace";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import type { ConsultationModeValue } from "@/lib/appointments/availability";
import { getDoctorAvailability, listActiveDoctors } from "@/lib/appointments/queries";
import {
  addDaysToDateInput,
  compareDateInputs,
  formatDisplayDate,
  isDateInput,
  todayInDhaka,
} from "@/lib/appointments/time";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { intlLocale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Doctors & Appointment",
  description:
    "Choose a Holy Life doctor, select Offline Chamber serial or Online Video consultation, and request an appointment.",
  alternates: { canonical: "/appointment" },
};

type AppointmentPageSearch = {
  doctorId?: string;
  date?: string;
  department?: string;
  mode?: string;
  success?: string;
  error?: string;
};

const SELECT_CLASS =
  "h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export default async function AppointmentPage({
  searchParams,
}: {
  searchParams: Promise<AppointmentPageSearch>;
}) {
  const params = await searchParams;
  const { locale } = await getUiPreferences();
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const today = todayInDhaka();
  const maximumDate = addDaysToDateInput(today, 90);
  const requestedDate = isDateInput(params.date ?? "") ? params.date! : today;
  const selectedDate =
    compareDateInputs(requestedDate, today) >= 0 &&
    compareDateInputs(requestedDate, maximumDate) <= 0
      ? requestedDate
      : today;

  const [departments, doctors, session, siteContent] = await Promise.all([
    db.medicalDepartment.findMany({
      where: { isActive: true, doctors: { some: { status: "ACTIVE" } } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    listActiveDoctors(params.department ?? null),
    getCurrentSession(),
    getWebsiteContent(),
  ]);

  const selectedDoctorId = doctors.some((doctor) => doctor.id === params.doctorId)
    ? params.doctorId!
    : doctors[0]?.id ?? "";
  const availability = selectedDoctorId
    ? await getDoctorAvailability(selectedDoctorId, selectedDate)
    : null;
  const selectedDoctor =
    availability?.doctor ?? doctors.find((doctor) => doctor.id === selectedDoctorId) ?? null;
  const dateChoices = Array.from({ length: 7 }, (_, index) => addDaysToDateInput(today, index));

  const requestedMode = params.mode?.toUpperCase();
  const hasOffline = Boolean(availability?.offlineSessions.some((s) => s.remaining > 0));
  const hasOnline = Boolean(availability?.onlineSlots.some((s) => s.available > 0));
  const initialMode: ConsultationModeValue =
    requestedMode === "ONLINE"
      ? "ONLINE"
      : requestedMode === "OFFLINE"
        ? "OFFLINE"
        : hasOffline
          ? "OFFLINE"
          : hasOnline
            ? "ONLINE"
            : "OFFLINE";

  return (
    <PublicShell>
      <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        {/* Compact Editorial Header Band */}
        <section className="border-b border-[#E3DFD4] bg-[#FAF9F5] py-7 sm:py-9 dark:border-slate-800 dark:bg-card/30">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                {pickLocalized(locale, siteContent.pageHeaders.appointmentEyebrow)}
              </span>
              <h1 className="m-0 font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[38px] sm:leading-[1.1] dark:text-[#F5F3EE]">
                {pickLocalized(locale, siteContent.pageHeaders.appointmentTitle, uiText(locale, "appointment.book"))}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <span className="information-first-stat inline-flex items-center gap-1.5 rounded-full border border-[#E3DFD4] bg-white px-3 py-1 font-mono text-xs font-medium text-[#5B6A65] dark:border-slate-700 dark:bg-card dark:text-slate-300">
                <Icon name="doctor" size={15} />
                <strong className="text-[#111A18] dark:text-white">
                  {new Intl.NumberFormat(numberLocale).format(doctors.length)}
                </strong>{" "}
                {uiText(locale, "appointment.activeDoctors")}
              </span>
              <Link
                className="group inline-flex items-center gap-1 border-b border-[#0C2E28]/40 pb-0.5 text-xs font-semibold uppercase tracking-[0.1em] !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                href="#doctors"
              >
                <span>{uiText(locale, "appointment.meetDoctors")}</span>
                <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Main Booking Workspace */}
        <section
          className="border-b border-[#E3DFD4] bg-white py-8 sm:py-12 dark:border-slate-800 dark:bg-background"
          id="book"
        >
          <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
            <AppointmentFlash error={params.error} success={params.success} />

            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                {pickLocalized(locale, siteContent.pageHeaders.appointmentAvailabilityEyebrow, uiText(locale, "appointment.availability"))}
              </span>
              <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                {pickLocalized(locale, siteContent.pageHeaders.appointmentAvailabilityTitle, uiText(locale, "appointment.chooseDoctorDateTime"))}
              </h2>
            </div>

            <PublicAvailabilityWorkspace
              dirtyDescription=""
              dirtyTitle={uiText(locale, "appointment.checkLive")}
            >
              <aside className="appointment-selector-card rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-5 sm:p-6 dark:border-slate-800 dark:bg-card">
                <form action="/appointment" className="space-y-4" method="get">
                  <div className="flex items-center gap-2 border-b border-[#E3DFD4] pb-3 dark:border-slate-800">
                    <span className="font-mono text-[11px] font-semibold text-[#7A8782]">01</span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
                      {isBn ? "ডাক্তার ও তারিখ নির্বাচন" : "Select Specialist & Date"}
                    </span>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
                      {uiText(locale, "appointment.department")}
                    </span>
                    <select className={SELECT_CLASS} defaultValue={params.department ?? ""} name="department">
                      <option value="">{uiText(locale, "appointment.allDepartments")}</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.slug}>
                          {localizedText(locale, department.name, department.nameBn)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
                      {uiText(locale, "appointment.doctor")}
                    </span>
                    <select className={SELECT_CLASS} defaultValue={selectedDoctorId} name="doctorId" required>
                      {doctors.map((doctor) => (
                        <option key={doctor.id} value={doctor.id}>
                          {localizedText(locale, doctor.name, doctor.nameBn)} —{" "}
                          {localizedText(locale, doctor.specialization, doctor.specializationBn)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
                      {uiText(locale, "appointment.date")}
                    </span>
                    <input
                      className={SELECT_CLASS}
                      defaultValue={selectedDate}
                      max={maximumDate}
                      min={today}
                      name="date"
                      required
                      type="date"
                    />
                  </label>

                  <div
                    aria-label={uiText(locale, "appointment.nextSevenDays")}
                    className="grid grid-cols-7 gap-1.5"
                  >
                    {dateChoices.map((date) => {
                      const active = date === selectedDate;
                      return (
                        <Link
                          className={`flex flex-col items-center justify-center rounded-lg border px-1 py-2 text-center transition ${
                            active
                              ? "border-[#0C2E28] bg-[#0C2E28] !text-white"
                              : "border-[#E3DFD4] bg-white text-[#111A18] hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          }`}
                          href={`/appointment?doctorId=${encodeURIComponent(selectedDoctorId)}&date=${date}${params.department ? `&department=${encodeURIComponent(params.department)}` : ""}#book`}
                          key={date}
                          style={active ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                        >
                          <strong className="text-[10px] font-semibold uppercase opacity-80">
                            {new Date(`${date}T00:00:00Z`).toLocaleDateString(numberLocale, {
                              weekday: "short",
                              timeZone: "UTC",
                            })}
                          </strong>
                          <span className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                            {new Intl.NumberFormat(numberLocale).format(Number(date.slice(8)))}
                          </span>
                        </Link>
                      );
                    })}
                  </div>

                  <button
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg text-xs font-semibold !text-white transition hover:opacity-95"
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                    type="submit"
                  >
                    {uiText(locale, "appointment.checkLive")}
                  </button>
                </form>
              </aside>

              <div className="appointment-booking-card rounded-xl border border-[#E3DFD4] bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-card">
                {selectedDoctor ? (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#EAE5DA] bg-[#FAF9F5] p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/40">
                      <div className="flex min-w-0 items-start gap-4">
                        <DoctorAvatar
                          imageUrl={selectedDoctor.imageUrl}
                          name={localizedText(locale, selectedDoctor.name, selectedDoctor.nameBn)}
                        />
                        <div className="min-w-0 space-y-1">
                          <span className="block truncate text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0D9488]">
                            {localizedText(
                              locale,
                              selectedDoctor.department.name,
                              selectedDoctor.department.nameBn,
                            )}
                          </span>
                          <h3 className="truncate font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium tracking-[-0.01em] text-[#111A18] sm:text-2xl dark:text-white">
                            {localizedText(locale, selectedDoctor.name, selectedDoctor.nameBn)}
                          </h3>
                          <p className="text-xs text-[#5B6A65] dark:text-slate-400">
                            {localizedText(
                              locale,
                              selectedDoctor.designation,
                              selectedDoctor.designationBn,
                            )}{" "}
                            ·{" "}
                            {localizedText(
                              locale,
                              selectedDoctor.specialization,
                              selectedDoctor.specializationBn,
                            )}
                          </p>
                          {localizedOptionalText(
                            locale,
                            selectedDoctor.qualifications,
                            selectedDoctor.qualificationsBn,
                          ) ? (
                            <small className="block text-xs text-[#7A8782] dark:text-slate-500">
                              {localizedOptionalText(
                                locale,
                                selectedDoctor.qualifications,
                                selectedDoctor.qualificationsBn,
                              )}
                            </small>
                          ) : null}
                        </div>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7A8782]">
                          {formatDisplayDate(selectedDate, numberLocale)}
                        </span>
                        <strong className="mt-0.5 block font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tabular-nums text-[#0C2E28] dark:text-teal-300">
                          ৳{Number(selectedDoctor.consultationFee).toLocaleString(numberLocale)}
                        </strong>
                        <span className="text-[11px] text-[#5B6A65] dark:text-slate-400">
                          {uiText(locale, "appointment.consultationFee")}
                        </span>
                      </div>
                    </div>

                    {session ? (
                      <BookingModeForm
                        date={selectedDate}
                        doctorId={selectedDoctor.id}
                        initialMode={initialMode}
                        key={`${selectedDoctor.id}-${selectedDate}-${initialMode}`}
                        locale={locale}
                        location={localizedOptionalText(
                          locale,
                          selectedDoctor.location,
                          selectedDoctor.locationBn,
                        )}
                        nextSerial={availability?.nextSerial ?? 1}
                        offlineSessions={availability?.offlineSessions ?? []}
                        onlineSlots={availability?.onlineSlots ?? []}
                        patientEmail={session.user.email ?? ""}
                        patientName={session.user.name}
                        patientPhone={session.user.phone ?? ""}
                        roomLabel={localizedOptionalText(
                          locale,
                          selectedDoctor.roomLabel,
                          selectedDoctor.roomLabelBn,
                        )}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
                        <span className="mb-3 inline-flex size-11 items-center justify-center rounded-xl border border-[#E3DFD4] bg-white text-[#0D9488] dark:border-slate-700 dark:bg-slate-900">
                          <Icon name="lock" size={20} />
                        </span>
                        <h3 className="text-base font-semibold text-[#111A18] dark:text-white">
                          {uiText(locale, "appointment.signInBefore")}
                        </h3>
                        <p className="sr-only">{uiText(locale, "appointment.signInDescription")}</p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                          <Link
                            className="inline-flex h-10 items-center justify-center rounded-lg px-5 text-xs font-semibold !text-white transition hover:opacity-95"
                            href={`/login?returnTo=${encodeURIComponent(`/appointment?doctorId=${selectedDoctor.id}&date=${selectedDate}`)}`}
                            style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                          >
                            {uiText(locale, "appointment.signIn")}
                          </Link>
                          <Link
                            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D7D2C5] bg-white px-5 text-xs font-semibold !text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:!text-slate-100"
                            href="/register"
                          >
                            {uiText(locale, "appointment.createAccount")}
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] p-6 text-sm text-[#5B6A65] dark:border-slate-700 dark:bg-slate-900/40">
                    <Icon name="doctor" size={24} />
                    <div>
                      <strong className="block font-semibold text-[#111A18] dark:text-white">
                        {uiText(locale, "appointment.noDoctor")}
                      </strong>
                      <span className="text-xs">{uiText(locale, "appointment.noDoctorHelp")}</span>
                    </div>
                  </div>
                )}
              </div>
            </PublicAvailabilityWorkspace>
          </div>
        </section>

        {/* Meet Our Specialists Strip */}
        <section className="bg-[#FAF9F5] py-12 sm:py-16 dark:bg-card/25" id="doctors">
          <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DFD4] pb-5 dark:border-slate-800">
              <div className="space-y-1.5">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                  {isBn ? "বিশেষজ্ঞ টিম" : "Faculty"}
                </span>
                <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
                  {uiText(locale, "appointment.meetHolyDoctors")}
                </h2>
              </div>
              <Link
                className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/40 pb-1 text-xs font-semibold uppercase tracking-[0.1em] !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                href="/our-expertise"
              >
                <span>{isBn ? "সব চিকিৎসক" : "All Specialists"}</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] bg-white sm:grid-cols-2 xl:grid-cols-3 dark:border-slate-800 dark:bg-card">
              {doctors.map((doctor, index) => (
                <DoctorCard
                  doctor={doctor}
                  index={index}
                  key={doctor.id}
                  locale={locale}
                  selectedDate={selectedDate}
                />
              ))}
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
