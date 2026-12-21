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
      <section className="public-section appointment-success-page">
        <div className="public-container">
          <div className="appointment-success-card">
            <span className="appointment-success-icon"><Icon name="appointment" size={31} /></span>
            <span className="content-kicker">{uiText(locale, "appointmentSuccess.kicker")}</span>
            <h1>{uiText(locale, appointment ? "appointmentSuccess.saved" : "appointmentSuccess.submitted")}</h1>
            <p>{uiText(locale, "appointmentSuccess.description")}</p>
            {appointment ? (
              <div className="appointment-confirmation-summary">
                <div><span>{uiText(locale, "appointmentSuccess.code")}</span><strong>{appointment.code}</strong></div>
                <div>
                  <span>{locale === "bn" ? "সাক্ষাতের ধরন" : "Mode"}</span>
                  <strong>
                    {isOnline
                      ? locale === "bn"
                        ? "অনলাইন (ভিডিও কনসালটেশন)"
                        : "Online (Zoom / Google Meet)"
                      : locale === "bn"
                        ? "অফলাইন (চেম্বার ভিজিট)"
                        : "Offline (Chamber Visit)"}
                  </strong>
                </div>
                <div><span>{uiText(locale, "appointmentSuccess.doctor")}</span><strong>{localizedText(locale, appointment.doctor.name, appointment.doctor.nameBn)}</strong></div>
                <div><span>{uiText(locale, "appointmentSuccess.date")}</span><strong>{formatDisplayDate(appointment.appointmentDate, locale)}</strong></div>
                <div>
                  <span>{isOnline ? uiText(locale, "appointmentSuccess.time") : locale === "bn" ? "চেম্বারের সময়" : "Chamber hours"}</span>
                  <strong>
                    {formatDisplayTime(appointment.startTime, numberLocale)} – {formatDisplayTime(appointment.endTime, numberLocale)}
                  </strong>
                </div>
                <div>
                  <span>{locale === "bn" ? "সিরিয়াল নম্বর" : "Queue serial"}</span>
                  <strong>{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</strong>
                </div>
                <div>
                  <span>{isOnline ? (locale === "bn" ? "মিটিং লিংক" : "Video link") : locale === "bn" ? "চেম্বার ও রুম" : "Chamber"}</span>
                  <strong>
                    {isOnline
                      ? locale === "bn"
                        ? "ড্যাশবোর্ডে ডাক্তার লিংক দেবেন"
                        : "Shared in Patient Portal by doctor"
                      : `${location}${room ? ` · ${room}` : ""}`}
                  </strong>
                </div>
                <div><span>{uiText(locale, "appointment.consultationFee")}</span><strong>৳{Number(appointment.fee).toLocaleString(numberLocale)}</strong></div>
              </div>
            ) : null}
            <div className="appointment-success-actions">
              {appointment ? (
                <Link className="public-primary-button" href={`/dashboard/healthcare/appointments/${appointment.id}`}>
                  {locale === "bn" ? "অ্যাপয়েন্টমেন্ট ও ভিজিট গাইড দেখুন" : "Open visit guide"}
                </Link>
              ) : (
                <Link className="public-primary-button" href="/dashboard/healthcare/appointments">
                  {uiText(locale, "appointmentSuccess.openAppointments")}
                </Link>
              )}
              {appointment && Number(appointment.fee) > 0 ? (
                <Link className="public-secondary-button" href="/dashboard/payments">
                  {locale === "bn" ? "ফি পরিশোধ করুন" : "Pay consultation fee"}
                </Link>
              ) : null}
              <Link className="public-secondary-button" href="/dashboard/healthcare/appointments">
                {uiText(locale, "appointmentSuccess.openAppointments")}
              </Link>
              <Link className="public-secondary-button" href="/appointment">
                {uiText(locale, "appointmentSuccess.bookAnother")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
