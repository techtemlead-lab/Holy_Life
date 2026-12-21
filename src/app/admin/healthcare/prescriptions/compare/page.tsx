import Link from "next/link";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { prescriptionAccessWhere } from "@/lib/clinical/access";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type ComparePrescription = Awaited<ReturnType<typeof loadPrescription>>;

async function loadPrescription(user: Parameters<typeof prescriptionAccessWhere>[0], id: string) {
  return db.prescription.findFirst({
    where: { AND: [{ id }, prescriptionAccessWhere(user)] },
    include: {
      patient: true,
      doctor: true,
      appointment: true,
      items: { orderBy: { sortOrder: "asc" } },
    },
  });
}

function PrescriptionColumn({ prescription }: { prescription: NonNullable<ComparePrescription> }) {
  return (
    <SectionCard
      action={<StatusBadge tone={prescriptionStatusTone(prescription.status)}>{prescriptionStatusLabel(prescription.status)}</StatusBadge>}
      description={`${formatDisplayDate(prescription.appointment.appointmentDate)} · ${prescription.doctor.name}`}
      title={`${prescription.code} · v${prescription.version}`}
    >
      <div className="content-stack">
        <div className="appointment-detail-copy prescription-summary-grid">
          <div><span>Diagnosis</span><p>{prescription.diagnosis ?? "Not recorded"}</p></div>
          <div><span>General advice</span><p>{prescription.advice ?? "Not recorded"}</p></div>
          <div><span>Lifestyle advice</span><p>{prescription.lifestyleAdvice ?? "Not recorded"}</p></div>
          <div><span>Diet advice</span><p>{prescription.dietAdvice ?? "Not recorded"}</p></div>
          <div><span>Exercise advice</span><p>{prescription.exerciseAdvice ?? "Not recorded"}</p></div>
          <div><span>Investigation advice</span><p>{prescription.investigationAdvice ?? "Not recorded"}</p></div>
          <div><span>Follow-up</span><p>{prescription.followUpDate ? formatDisplayDate(prescription.followUpDate) : "Not scheduled"}</p></div>
        </div>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Medicine</th><th>Dose</th><th>Frequency</th><th>Duration</th></tr></thead>
            <tbody>{prescription.items.map((item) => <tr key={item.id}><td><strong>{item.medicineName}</strong><span>{[item.genericName, item.strength].filter(Boolean).join(" · ")}</span></td><td>{item.dose}{item.route ? <span>{item.route}</span> : null}</td><td>{item.frequency}</td><td>{item.duration}{item.quantity ? <span>Qty {item.quantity}</span> : null}</td></tr>)}</tbody>
          </table>
        </div>
        <Link className="ui-button ui-button-secondary" href={`/admin/healthcare/prescriptions/${prescription.id}`}>Open prescription</Link>
      </div>
    </SectionCard>
  );
}

export default async function PrescriptionComparePage({
  searchParams,
}: {
  searchParams: Promise<{ left?: string; right?: string; source?: string }>;
}) {
  const session = await requirePermission("healthcare.prescriptions.prescription.view", "/admin/healthcare/prescriptions");
  const query = await searchParams;
  const requestedLeft = query.left?.trim() || query.source?.trim() || "";

  let left = requestedLeft ? await loadPrescription(session.user, requestedLeft) : null;
  if (!left) {
    left = await db.prescription.findFirst({
      where: prescriptionAccessWhere(session.user),
      include: { patient: true, doctor: true, appointment: true, items: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ createdAt: "desc" }, { version: "desc" }],
    });
  }

  if (!left) {
    return (
      <div className="content-stack doctor-workspace-page doctor-prescription-compare">
        <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Prescriptions", href: "/admin/healthcare/prescriptions" }, { label: "Compare" }]} eyebrow="Prescription history" title="Compare prescription history" />
        <SectionCard title="No prescription history"><p className="muted-copy">There are no accessible prescriptions to compare.</p></SectionCard>
      </div>
    );
  }

  const history = await db.prescription.findMany({
    where: { AND: [prescriptionAccessWhere(session.user), { patientId: left.patientId }] },
    include: { patient: true, doctor: true, appointment: true, items: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { version: "desc" }],
    take: 100,
  });

  let right = query.right ? history.find((item) => item.id === query.right) ?? null : null;
  if (!right || right.id === left.id) right = history.find((item) => item.id !== left!.id) ?? null;

  if (right) {
    await writeAuditLog({
      actorId: session.user.id,
      action: "VIEW_SENSITIVE_DATA",
      department: "HEALTHCARE",
      targetType: "PrescriptionHistoryComparison",
      targetId: left.patientId,
      metadata: { leftPrescriptionId: left.id, rightPrescriptionId: right.id },
    });
  }

  const leftMedicineNames = new Set(left.items.map((item) => `${item.medicineName}|${item.strength ?? ""}|${item.dose}|${item.frequency}|${item.duration}`));
  const rightMedicineNames = new Set((right?.items ?? []).map((item) => `${item.medicineName}|${item.strength ?? ""}|${item.dose}|${item.frequency}|${item.duration}`));
  const addedMedicines = [...rightMedicineNames].filter((item) => !leftMedicineNames.has(item)).length;
  const removedMedicines = [...leftMedicineNames].filter((item) => !rightMedicineNames.has(item)).length;

  return (
    <div className="content-stack doctor-workspace-page doctor-prescription-compare">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Prescriptions", href: "/admin/healthcare/prescriptions" }, { label: "Compare" }]}
        description={`Side-by-side prescription history for ${left.patient.name} · ${left.patient.patientCode}`}
        eyebrow="Prescription history"
        title="Compare prescription history"
      />
      <SectionCard title="Select history versions" description="Comparison is restricted to prescriptions for the same patient and your existing clinical data scope.">
        <form className="filter-inline-form" method="get">
          <select defaultValue={left.id} name="left">{history.map((item) => <option key={item.id} value={item.id}>{item.code} · {formatDisplayDate(item.appointment.appointmentDate)} · v{item.version}</option>)}</select>
          <select defaultValue={right?.id ?? ""} name="right"><option disabled value="">Select comparison</option>{history.filter((item) => item.id !== left!.id).map((item) => <option key={item.id} value={item.id}>{item.code} · {formatDisplayDate(item.appointment.appointmentDate)} · v{item.version}</option>)}</select>
          <button className="ui-button ui-button-primary" type="submit">Compare</button>
        </form>
      </SectionCard>

      {right ? (
        <>
          <section className="metric-grid metric-grid-four">
            <article className="metric-card"><strong className="metric-value">{left.items.length}</strong><span className="metric-label">Left medicines</span></article>
            <article className="metric-card"><strong className="metric-value">{right.items.length}</strong><span className="metric-label">Right medicines</span></article>
            <article className="metric-card"><strong className="metric-value">{addedMedicines}</strong><span className="metric-label">Regimens added/changed</span></article>
            <article className="metric-card"><strong className="metric-value">{removedMedicines}</strong><span className="metric-label">Regimens removed/changed</span></article>
          </section>
          <div className="content-grid content-grid-main"><PrescriptionColumn prescription={left} /><PrescriptionColumn prescription={right} /></div>
        </>
      ) : (
        <SectionCard title="One prescription found"><p className="muted-copy">A second prescription for this patient is required for side-by-side history comparison.</p></SectionCard>
      )}
    </div>
  );
}
