import Link from "next/link";
import { PatientDirectorySearch } from "@/components/clinical/patient-directory-search";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Clinical records" }]}
        description="Permission-scoped access to sensitive patient history, attended visits, vitals, and prescriptions."
        eyebrow="Clinical records"
        title="Clinical records"
      />
      <section className="filter-panel">
        <PatientDirectorySearch initialQuery={query} label="Search clinical records" />
      </section>
      <SectionCard title="Accessible patients">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Clinical profile</th>
                <th>Clinical visits</th>
                <th>Vitals</th>
                <th>Prescriptions</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => (
                <tr key={patient.id}>
                  <td>
                    <Link href={`/admin/healthcare/patients/${patient.id}`}>
                      <strong>{patient.name}</strong>
                      <span>
                        {patient.patientCode} · {patient.phone}
                      </span>
                    </Link>
                  </td>
                  <td>
                    <StatusBadge tone={patient.clinicalProfile ? "success" : "neutral"}>
                      {patient.clinicalProfile ? "Recorded" : "Empty"}
                    </StatusBadge>
                  </td>
                  <td>{patient._count.appointments}</td>
                  <td>{patient._count.vitals}</td>
                  <td>{patient._count.prescriptions}</td>
                  <td>
                    <Link
                      aria-label={`Open ${patient.name} clinical record`}
                      className="ui-button ui-button-secondary"
                      href={`/admin/healthcare/patients/${patient.id}`}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {patients.length === 0 ? <div className="table-empty">No accessible clinical records match this search.</div> : null}
        </div>
      </SectionCard>
    </>
  );
}
