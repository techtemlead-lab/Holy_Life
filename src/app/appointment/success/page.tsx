import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";

export const metadata: Metadata = { title: "Appointment requested | Holy Life", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppointmentSuccessPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const session = await requireAuthenticatedSession("/appointment/success");
  const { code = "" } = await searchParams;
  const appointment = code
    ? await db.appointment.findFirst({ where: { code, userId: session.user.id }, include: { doctor: true, department: true } })
    : null;

  return (
    <PublicShell>
      <section className="public-section appointment-success-page">
        <div className="public-container">
          <div className="appointment-success-card">
            <span className="appointment-success-icon"><Icon name="appointment" size={31} /></span>
            <span className="content-kicker">Request received</span>
            <h1>{appointment ? "Your appointment request is saved." : "Appointment request submitted."}</h1>
            <p>Holy Life staff will review the request. Track confirmation and changes from your dashboard.</p>
            {appointment ? (
              <div className="appointment-confirmation-summary">
                <div><span>Appointment code</span><strong>{appointment.code}</strong></div>
                <div><span>Doctor</span><strong>{appointment.doctor.name}</strong></div>
                <div><span>Date</span><strong>{formatDisplayDate(appointment.appointmentDate)}</strong></div>
                <div><span>Time</span><strong>{formatDisplayTime(appointment.startTime)}</strong></div>
              </div>
            ) : null}
            <div className="appointment-success-actions"><Link className="public-primary-button" href="/dashboard/healthcare/appointments">Open my appointments</Link><Link className="public-secondary-button" href="/appointment">Book another</Link></div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
