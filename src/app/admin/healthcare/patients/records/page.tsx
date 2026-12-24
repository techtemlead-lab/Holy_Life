import Link from "next/link";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { PatientDirectorySearch } from "@/components/clinical/patient-directory-search";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { clinicalPatientAccessWhere } from "@/lib/clinical/access";
import { clinicalVisitWhere } from "@/lib/clinical/visits";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ClinicalRecordsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePermission("healthcare.patients.clinical-record.view", "/admin/healthcare/patients");
  const query = (await searchParams).q?.trim().slice(0, 100) ?? "";
  const patients = await db.patientProfile.findMany({
    where: {
      AND: [
        clinicalPatientAccessWhere(session.user),
        query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { phone: { contains: query } },
                { patientCode: { contains: query, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    include: {
      clinicalProfile: true,
      _count: {
        select: {
          appointments: { where: clinicalVisitWhere },
          vitals: true,
          prescriptions: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
  });

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "ClinicalRecordDirectory",
    metadata: { resultCount: patients.length },
  });

  const recordedProfiles = patients.filter((patient) => Boolean(patient.clinicalProfile)).length;
  const totalClinicalVisits = patients.reduce((sum, patient) => sum + patient._count.appointments, 0);
  const totalPrescriptions = patients.reduce((sum, patient) => sum + patient._count.prescriptions, 0);

  return (
    <div className="doctor-workspace-page">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Clinical records" }]}
        description="Permission-scoped access to sensitive patient history, attended visits, vitals, and prescriptions."
        eyebrow="Clinical records"
        title="Clinical records"
      />
      <ClinicalStatStrip
        ariaLabel="Clinical records summary"
        items={[
          {
            label: "Accessible patients",
            value: String(patients.length),
            helper: "Within clinical scope",
            icon: "users",
            tone: "health",
          },
          {
            label: "Recorded profiles",
            value: String(recordedProfiles),
            helper: "Medical history captured",
            icon: "shield",
            tone: "success",
          },
          {
            label: "Clinical visits",
            value: String(totalClinicalVisits),
            helper: "Attended encounters",
            icon: "calendar",
            tone: "info",
          },
          {
            label: "Prescriptions",
            value: String(totalPrescriptions),
            helper: "Total Rx records",
            icon: "file",
            tone: "warning",
          },
        ]}
      />
      <section className="filter-panel">
        <PatientDirectorySearch initialQuery={query} label="Search clinical records" />
      </section>
      <SectionCard title="Accessible patients">
        <div className="data-table-wrap doctor-desktop-table">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Patient</TableHead>
                <TableHead>Clinical profile</TableHead>
                <TableHead>Clinical visits</TableHead>
                <TableHead>Vitals</TableHead>
                <TableHead>Prescriptions</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell>
                    <Link href={`/admin/healthcare/patients/${patient.id}`}>
                      <strong>{patient.name}</strong>
                      <span>
                        {patient.patientCode} · {patient.phone}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={patient.clinicalProfile ? "success" : "neutral"}>
                      {patient.clinicalProfile ? "Recorded" : "Empty"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>{patient._count.appointments}</TableCell>
                  <TableCell>{patient._count.vitals}</TableCell>
                  <TableCell>{patient._count.prescriptions}</TableCell>
                  <TableCell>
                    <Link
                      aria-label={`Open ${patient.name} clinical record`}
                      className="ui-button ui-button-secondary"
                      href={`/admin/healthcare/patients/${patient.id}`}
                    >
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {patients.length === 0 ? <div className="table-empty">No accessible clinical records match this search.</div> : null}
        </div>

        <div className="doctor-mobile-cards">
          {patients.map((patient) => (
            <article className="doctor-mobile-card" key={`mobile-${patient.id}`}>
              <div className="doctor-mobile-card-head">
                <div>
                  <strong>{patient.name}</strong>
                  <span>{patient.patientCode} · {patient.phone}</span>
                </div>
                <StatusBadge tone={patient.clinicalProfile ? "success" : "neutral"}>
                  {patient.clinicalProfile ? "Recorded" : "Empty"}
                </StatusBadge>
              </div>
              <dl className="doctor-mobile-card-meta">
                <div>
                  <dt>Clinical visits</dt>
                  <dd>{patient._count.appointments}</dd>
                </div>
                <div>
                  <dt>Vitals</dt>
                  <dd>{patient._count.vitals}</dd>
                </div>
                <div>
                  <dt>Prescriptions</dt>
                  <dd>{patient._count.prescriptions}</dd>
                </div>
              </dl>
              <Link className="ui-button ui-button-secondary" href={`/admin/healthcare/patients/${patient.id}`}>
                Open clinical record
              </Link>
            </article>
          ))}
          {patients.length === 0 ? <div className="table-empty">No accessible clinical records match this search.</div> : null}
        </div>
      </SectionCard>
    </div>
  );
}
