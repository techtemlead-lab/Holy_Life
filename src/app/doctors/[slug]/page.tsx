import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DoctorAvatar } from "@/components/appointments/appointment-ui";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { db } from "@/lib/db";
import { formatDisplayTime, todayInDhaka } from "@/lib/appointments/time";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doctor = await db.doctorProfile.findFirst({ where: { slug, status: "ACTIVE" }, select: { name: true, specialization: true } });
  return doctor ? { title: `${doctor.name} | Holy Life`, description: doctor.specialization } : { title: "Doctor not found | Holy Life" };
}

const weekdayLabels = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function DoctorProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doctor = await db.doctorProfile.findFirst({
    where: { slug, status: "ACTIVE", department: { isActive: true } },
    include: { department: true, schedules: { where: { isActive: true }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] } },
  });
  if (!doctor) notFound();
  return (
    <PublicShell>
      <section className="public-section doctor-profile-page">
        <div className="public-container doctor-profile-grid">
          <aside className="doctor-profile-card">
            <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} />
            <span className="content-kicker">{doctor.department.name}</span>
            <h1>{doctor.name}</h1>
            <p>{doctor.designation} · {doctor.specialization}</p>
            <div className="doctor-profile-facts">
              <span><Icon name="file" size={17} />{doctor.qualifications ?? "Clinical consultant"}</span>
              <span><Icon name="activity" size={17} />{doctor.experienceYears} years experience</span>
              <span><Icon name="appointment" size={17} />Consultation ৳{Number(doctor.consultationFee).toLocaleString("en-BD")}</span>
              {doctor.location ? <span><Icon name="home" size={17} />{doctor.location}{doctor.roomLabel ? ` · ${doctor.roomLabel}` : ""}</span> : null}
            </div>
            <Link className="public-primary-button public-button-full" href={`/appointment?doctorId=${doctor.id}&date=${todayInDhaka()}#book`}>Check availability</Link>
          </aside>
          <div className="doctor-profile-content">
            <div><span className="content-kicker">About</span><h2>Clinical profile</h2><p>{doctor.bio ?? "A Holy Life clinical professional providing patient-centered consultation and follow-up care."}</p></div>
            <div className="doctor-schedule-public"><span className="content-kicker">Weekly schedule</span><h2>Regular consultation hours</h2><div className="doctor-schedule-list">{doctor.schedules.map((schedule) => <div key={schedule.id}><strong>{weekdayLabels[schedule.weekday] ?? `Day ${schedule.weekday}`}</strong><span>{formatDisplayTime(schedule.startTime)} – {formatDisplayTime(schedule.endTime)}</span><small>{schedule.slotMinutes}-minute slots{schedule.breakStart && schedule.breakEnd ? ` · Break ${formatDisplayTime(schedule.breakStart)}–${formatDisplayTime(schedule.breakEnd)}` : ""}</small></div>)}</div></div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
