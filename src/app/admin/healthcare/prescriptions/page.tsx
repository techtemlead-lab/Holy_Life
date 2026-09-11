import Link from "next/link";
import { PrescriptionDirectoryFilters } from "@/components/clinical/prescription-directory-filters";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ButtonLink, ManagementModeTabs, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatDisplayDate } from "@/lib/appointments/time";
import { prescriptionAccessWhere } from "@/lib/clinical/access";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PrescriptionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; doctorId?: string; success?: string; error?: string }> }) {
  const session = await requirePermission("healthcare.prescriptions.prescription.view", "/admin/healthcare/prescriptions");
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const status = ["DRAFT", "SIGNED", "VOIDED"].includes(params.status ?? "") ? params.status as "DRAFT" | "SIGNED" | "VOIDED" : undefined;
  const doctorId = params.doctorId ?? "";
  const where = { AND: [prescriptionAccessWhere(session.user), status ? { status } : {}, q ? { OR: [{ code: { contains: q, mode: "insensitive" as const } }, { patient: { name: { contains: q, mode: "insensitive" as const } } }, { patient: { phone: { contains: q } } }, { doctor: { name: { contains: q, mode: "insensitive" as const } } }] } : {}] };
  const [rawPrescriptions, total, signed, drafts] = await Promise.all([
    db.prescription.findMany({ where, include: { patient: true, doctor: true, appointment: true, _count: { select: { items: true } } }, orderBy: { createdAt: "desc" }, take: 300 }),
    db.prescription.count({ where: prescriptionAccessWhere(session.user) }),
    db.prescription.count({ where: { AND: [prescriptionAccessWhere(session.user), { status: "SIGNED" }] } }),
    db.prescription.count({ where: { AND: [prescriptionAccessWhere(session.user), { status: "DRAFT" }] } }),
  ]);
  const doctorMap = new Map<string, { id: string; name: string }>();
  for (const item of rawPrescriptions) doctorMap.set(item.doctor.id, { id: item.doctor.id, name: item.doctor.name });
  const doctorOptions = Array.from(doctorMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  const prescriptions = rawPrescriptions.filter((item) => !doctorId || item.doctor.id === doctorId);
  const canManageLibrary = hasPermission(session.user, "healthcare.prescriptions.prescription.edit");

  return <><PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Prescriptions" }]} description="Versioned prescription drafts, signatures, print/PDF views, repeat prescribing, managed medicine templates and side-by-side history comparison." eyebrow="Clinical prescribing" title="Prescriptions" actions={<div className="page-action-group"><ButtonLink href="/admin/healthcare/prescriptions/compare" icon="reports" variant="secondary">Compare history</ButtonLink>{canManageLibrary ? <ButtonLink href="/admin/healthcare/prescriptions/library" icon="book" variant="secondary">Medicine & templates</ButtonLink> : null}</div>} /><ManagementModeTabs addHref="/admin/healthcare/prescriptions/create" addLabel="Add prescription" baseHref="/admin/healthcare/prescriptions" dataLabel="Prescriptions" mode="data" /><ClinicalFlash error={params.error} success={params.success} /><section className="metric-grid metric-grid-four"><MetricCard helper="Accessible" icon="file" label="Prescriptions" tone="health" value={String(total)} /><MetricCard helper="Clinically finalized" icon="shield" label="Signed" tone="success" value={String(signed)} /><MetricCard helper="Editable" icon="clipboard" label="Drafts" tone="warning" value={String(drafts)} /><MetricCard helper="Current filter" icon="search" label="Listed" value={String(prescriptions.length)} /></section><section className="filter-panel"><PrescriptionDirectoryFilters doctors={doctorOptions} initialDoctorId={doctorId} initialQuery={q} initialStatus={status ?? ""} /></section><SectionCard title="Prescription register"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Prescription</th><th>Patient</th><th>Doctor</th><th>Visit</th><th>Medicines</th><th>Status</th><th>Action</th></tr></thead><tbody>{prescriptions.map((prescription) => <tr key={prescription.id}><td><Link href={`/admin/healthcare/prescriptions/${prescription.id}`}><strong>{prescription.code}</strong><span>Version {prescription.version}</span></Link></td><td><strong>{prescription.patient.name}</strong><span>{prescription.patient.patientCode}</span></td><td>{prescription.doctor.name}</td><td><strong>{formatDisplayDate(prescription.appointment.appointmentDate)}</strong><span>{prescription.appointment.code}</span></td><td>{prescription._count.items}</td><td><StatusBadge tone={prescriptionStatusTone(prescription.status)}>{prescriptionStatusLabel(prescription.status)}</StatusBadge></td><td><Link aria-label={`Open prescription ${prescription.code}`} className="ui-button ui-button-secondary" href={`/admin/healthcare/prescriptions/${prescription.id}`}>Open</Link></td></tr>)}</tbody></table>{prescriptions.length === 0 ? <div className="table-empty">No prescriptions match this filter.</div> : null}</div></SectionCard></>;
}
