import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import { intlLocale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Appointment requested | Holy Life", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppointmentSuccessPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const session = await requireAuthenticatedSession("/appointment/success");
  const [{ code = "" }, { locale }] = await Promise.all([searchParams, getUiPreferences()]);
  const numberLocale = intlLocale(locale);
  const appointment = code
    ? await db.appointment.findFirst({ where: { code, userId: session.user.id }, include: { doctor: true, department: true } })
    : null;
  const location = appointment
    ? localizedOptionalText(locale, appointment.doctor.location, appointment.doctor.locationBn) ?? "Holy Life, Rangpur"
    : null;
  const room = appointment
    ? localizedOptionalText(locale, appointment.doctor.roomLabel, appointment.doctor.roomLabelBn)
    : null;
  const isOnline = appointment?.consultationMode === "ONLINE";

  return (
    <PublicShell>
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="space-y-6 rounded-3xl border border-emerald-200/80 bg-card p-8 text-center shadow-sm sm:p-10 dark:border-emerald-900/60">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300">
              <Icon name="appointment" size={29} />
            </span>
            <div className="space-y-2">
              <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
                {uiText(locale, "appointmentSuccess.kicker")}
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {uiText(locale, appointment ? "appointmentSuccess.saved" : "appointmentSuccess.submitted")}
              </h1>
              <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {uiText(locale, "appointmentSuccess.description")}
              </p>
            </div>
            {appointment ? (
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border/80 bg-secondary/35 p-5 text-left sm:grid-cols-2">
                <div><span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "appointmentSuccess.code")}</span><strong className="mt-0.5 block font-mono text-sm font-bold text-foreground">{appointment.code}</strong></div>
                <div>
                  <span className="block text-[11px] font-medium text-muted-foreground">{locale === "bn" ? "সাক্ষাতের ধরন" : "Mode"}</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">
                    {isOnline
                      ? locale === "bn"
                        ? "অনলাইন (ভিডিও কনসালটেশন)"
                        : "Online (Zoom / Google Meet)"
                      : locale === "bn"
                        ? "অফলাইন (চেম্বার ভিজিট)"
                        : "Offline (Chamber Visit)"}
                  </strong>
                </div>
                <div><span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "appointmentSuccess.doctor")}</span><strong className="mt-0.5 block text-sm font-semibold text-foreground">{localizedText(locale, appointment.doctor.name, appointment.doctor.nameBn)}</strong></div>
                <div><span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "appointmentSuccess.date")}</span><strong className="mt-0.5 block text-sm font-semibold text-foreground">{formatDisplayDate(appointment.appointmentDate, locale)}</strong></div>
                <div>
                  <span className="block text-[11px] font-medium text-muted-foreground">{isOnline ? uiText(locale, "appointmentSuccess.time") : locale === "bn" ? "চেম্বারের সময়" : "Chamber hours"}</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">
                    {formatDisplayTime(appointment.startTime, numberLocale)} – {formatDisplayTime(appointment.endTime, numberLocale)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-muted-foreground">{locale === "bn" ? "সিরিয়াল নম্বর" : "Queue serial"}</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</strong>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-muted-foreground">{isOnline ? (locale === "bn" ? "মিটিং লিংক" : "Video link") : locale === "bn" ? "চেম্বার ও রুম" : "Chamber"}</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">
                    {isOnline
                      ? locale === "bn"
                        ? "ড্যাশবোর্ডে ডাক্তার লিংক দেবেন"
                        : "Shared in Patient Portal by doctor"
                      : `${location}${room ? ` · ${room}` : ""}`}
                  </strong>
                </div>
                <div><span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "appointment.consultationFee")}</span><strong className="mt-0.5 block text-sm font-bold tabular-nums text-[#0e5849] dark:text-emerald-400">৳{Number(appointment.fee).toLocaleString(numberLocale)}</strong></div>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {appointment ? (
                <Link className="public-primary-button h-10 rounded-xl px-5 text-sm" href={`/dashboard/healthcare/appointments/${appointment.id}`}>
                  {locale === "bn" ? "অ্যাপয়েন্টমেন্ট ও ভিজিট গাইড দেখুন" : "Open visit guide"}
                </Link>
              ) : (
                <Link className="public-primary-button h-10 rounded-xl px-5 text-sm" href="/dashboard/healthcare/appointments">
                  {uiText(locale, "appointmentSuccess.openAppointments")}
                </Link>
              )}
              {appointment && Number(appointment.fee) > 0 ? (
                <Link className="public-secondary-button h-10 rounded-xl px-4 text-sm" href="/dashboard/payments">
                  {locale === "bn" ? "ফি পরিশোধ করুন" : "Pay consultation fee"}
                </Link>
              ) : null}
              <Link className="public-secondary-button h-10 rounded-xl px-4 text-sm" href="/dashboard/healthcare/appointments">
                {uiText(locale, "appointmentSuccess.openAppointments")}
              </Link>
              <Link className="public-secondary-button h-10 rounded-xl px-4 text-sm" href="/appointment">
                {uiText(locale, "appointmentSuccess.bookAnother")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
