import Link from "next/link";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { clinicalAppointmentAccessWhere } from "@/lib/clinical/access";
import { clinicalVisitWhere } from "@/lib/clinical/visits";
import { formatDisplayDate } from "@/lib/appointments/time";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PatientHistoryPage() {
  const session = await requirePermission("healthcare.patients.clinical-record.view", "/admin/healthcare/patients");
  const visits = await db.appointment.findMany({
    where: { AND: [clinicalAppointmentAccessWhere(session.user), clinicalVisitWhere] },
    include: {
      patient: true,
      doctor: true,
      clinicalEncounter: true,
      _count: { select: { prescriptions: true, vitals: true } },
    },
    orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
    take: 300,
  });

  const diagnosedCount = visits.filter((visit) => Boolean(visit.clinicalEncounter?.diagnosis?.trim())).length;
  const totalVitals = visits.reduce((sum, visit) => sum + visit._count.vitals, 0);
  const totalPrescriptions = visits.reduce((sum, visit) => sum + visit._count.prescriptions, 0);

  return (
    <div className="doctor-workspace-page">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Patients", href: "/admin/healthcare/patients" }, { label: "History" }]}
        description="Chronological attended clinical visits and appointments with recorded clinical activity within your data scope."
        eyebrow="Clinical visit history"
        title="Patient visit history"
      />
      <ClinicalStatStrip
        ariaLabel="Visit history summary"
        items={[
          {
            label: "Attended visits",
            value: String(visits.length),
            helper: "Within data scope",
            icon: "calendar",
            tone: "health",
          },
          {
            label: "Diagnoses recorded",
            value: String(diagnosedCount),
            helper: "Clinical encounters",
            icon: "clipboard",
            tone: "success",
          },
          {
            label: "Vitals logged",
            value: String(totalVitals),
            helper: "Vital sets captured",
            icon: "activity",
            tone: "info",
          },
          {
            label: "Prescriptions issued",
            value: String(totalPrescriptions),
            helper: "Linked to visits",
            icon: "file",
            tone: "warning",
          },
        ]}
      />
      <SectionCard title="Recent clinical visits">
        <div className="data-table-wrap doctor-desktop-table">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Diagnosis</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visits.map((visit) => (
                <TableRow key={visit.id}>
                  <TableCell>
                    <Link href={`/admin/healthcare/appointments/${visit.id}`}>
                      <strong>{formatDisplayDate(visit.appointmentDate)}</strong>
                      <span>{visit.code}</span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={`/admin/healthcare/patients/${visit.patientId}`}>
                      <strong>{visit.patient.name}</strong>
                      <span>{visit.patient.patientCode}</span>
                    </Link>
                  </TableCell>
                  <TableCell>{visit.doctor.name}</TableCell>
                  <TableCell>{visit.clinicalEncounter?.diagnosis ?? "—"}</TableCell>
                  <TableCell>
                    {visit._count.vitals} vitals · {visit._count.prescriptions} Rx
                  </TableCell>
                  <TableCell>
                    <Link
                      aria-label={`Open visit ${visit.code}`}
                      className="ui-button ui-button-secondary"
                      href={`/admin/healthcare/appointments/${visit.id}`}
                    >
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {visits.length === 0 ? <div className="table-empty">No attended clinical visits yet.</div> : null}
        </div>

        <div className="doctor-mobile-cards">
          {visits.map((visit) => (
            <article className="doctor-mobile-card" key={`mobile-${visit.id}`}>
              <div className="doctor-mobile-card-head">
                <div>
                  <strong>{visit.patient.name}</strong>
                  <span>{visit.code} · {formatDisplayDate(visit.appointmentDate)}</span>
                </div>
              </div>
              <dl className="doctor-mobile-card-meta">
                <div>
                  <dt>Doctor</dt>
                  <dd>{visit.doctor.name}</dd>
                </div>
                <div>
                  <dt>Diagnosis</dt>
                  <dd>{visit.clinicalEncounter?.diagnosis ?? "—"}</dd>
                </div>
                <div>
                  <dt>Records</dt>
                  <dd>{visit._count.vitals} vitals · {visit._count.prescriptions} Rx</dd>
                </div>
              </dl>
              <Link className="ui-button ui-button-secondary" href={`/admin/healthcare/appointments/${visit.id}`}>
                Open visit
              </Link>
            </article>
          ))}
          {visits.length === 0 ? <div className="table-empty">No attended clinical visits yet.</div> : null}
        </div>
      </SectionCard>
    </div>
  );
}
