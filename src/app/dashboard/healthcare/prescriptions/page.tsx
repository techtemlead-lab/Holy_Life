import Link from "next/link";
import { DirectPrintPrescriptionButton } from "@/components/clinical/direct-print-prescription-button";
import { PatientRxLiveRefresh } from "@/components/clinical/patient-rx-live-refresh";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ButtonLink, EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { writeAuditLog } from "@/lib/auth/audit";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPrescriptionsPage() {
  const session = await requireAuthenticatedSession("/dashboard/healthcare/prescriptions");
  const patient = await db.patientProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, patientCode: true } });
  const prescriptions = patient
    ? await db.prescription.findMany({
        where: { patientId: patient.id, status: "SIGNED" },
        include: { doctor: true, appointment: true, _count: { select: { items: true } } },
        orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }],
        take: 100,
      })
    : [];
  if (patient) {
    await writeAuditLog({
      actorId: session.user.id,
      action: "VIEW_SENSITIVE_DATA",
      department: "HEALTHCARE",
      targetType: "OwnPrescriptions",
      targetId: patient.id,
      metadata: { resultCount: prescriptions.length },
    });
  }

  const totalMedicines = prescriptions.reduce((sum, item) => sum + item._count.items, 0);
  const latestVisit = prescriptions[0] ? formatDisplayDate(prescriptions[0].appointment.appointmentDate) : "No visits yet";

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        actions={<ButtonLink href="/appointment" icon="appointment" variant="secondary">Book appointment</ButtonLink>}
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Healthcare" }, { label: "Prescriptions" }]}
        description="Only finalized prescriptions signed for your linked patient profile appear here."
        eyebrow="Health records"
        title="My prescriptions"
      />
      <PatientRxLiveRefresh />
      <MemberStatStrip
        ariaLabel="Prescriptions summary"
        items={[
          { label: "Signed prescriptions", value: String(prescriptions.length), helper: "Doctor-verified records", icon: "file", tone: "health" },
          { label: "Total medicines", value: String(totalMedicines), helper: "Across signed visits", icon: "activity", tone: "neutral" },
          { label: "Latest visit", value: latestVisit, helper: prescriptions[0]?.doctor.name ?? "After doctor sign-off", icon: "doctor", tone: "success" },
        ]}
      />
      <SectionCard title="Signed prescriptions" description={`${prescriptions.length} finalized prescription${prescriptions.length === 1 ? "" : "s"}.`}>
        {prescriptions.length ? (
          <>
            <div className="data-table-wrap hidden md:block">
              <Table className="data-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Prescription</TableHead>
                    <TableHead>Diagnosis</TableHead>
                    <TableHead>Visit</TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Medicines</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {prescriptions.map((prescription) => (
                    <TableRow key={prescription.id}>
                      <TableCell>
                        <Link href={`/dashboard/healthcare/prescriptions/${prescription.id}`}>
                          <strong>{prescription.code}</strong>
                          <span>Version {prescription.version}</span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <span className="line-clamp-2 max-w-[200px] text-xs font-medium text-foreground">
                          {prescription.diagnosis?.trim() || "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <strong>{formatDisplayDate(prescription.appointment.appointmentDate)}</strong>
                        <span>{prescription.appointment.code}</span>
                      </TableCell>
                      <TableCell>{prescription.doctor.name}</TableCell>
                      <TableCell className="tabular-nums">{prescription._count.items}</TableCell>
                      <TableCell>
                        <StatusBadge tone={prescriptionStatusTone(prescription.status)}>
                          {prescriptionStatusLabel(prescription.status)}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs font-semibold")}
                            href={`/dashboard/healthcare/prescriptions/${prescription.id}`}
                          >
                            View
                          </Link>
                          <Link
                            className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-8 bg-emerald-700 px-3 text-xs font-semibold !text-white hover:bg-emerald-800")}
                            href={`/api/dashboard/healthcare/prescriptions/${prescription.id}/pdf`}
                            style={{ color: "#ffffff" }}
                          >
                            Download PDF
                          </Link>
                          <DirectPrintPrescriptionButton
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs font-semibold")}
                            prescriptionId={prescription.id}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="grid gap-3 md:hidden">
              {prescriptions.map((prescription) => (
                <Card className="space-y-3 p-4" key={`mobile-${prescription.id}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <strong className="block text-sm font-semibold text-foreground">{prescription.code}</strong>
                      <span className="block text-xs text-muted-foreground">
                        {prescription.doctor.name} · Version {prescription.version}
                      </span>
                    </div>
                    <StatusBadge tone={prescriptionStatusTone(prescription.status)}>
                      {prescriptionStatusLabel(prescription.status)}
                    </StatusBadge>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span>Visit: <strong className="text-foreground">{formatDisplayDate(prescription.appointment.appointmentDate)}</strong></span>
                    <span>Medicines: <strong className="text-foreground">{prescription._count.items}</strong></span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      href={`/dashboard/healthcare/prescriptions/${prescription.id}`}
                    >
                      View
                    </Link>
                    <Link
                      className={cn(buttonVariants({ variant: "default", size: "sm" }), "bg-emerald-700 !text-white hover:bg-emerald-800")}
                      href={`/api/dashboard/healthcare/prescriptions/${prescription.id}/pdf`}
                      style={{ color: "#ffffff" }}
                    >
                      Download PDF
                    </Link>
                    <DirectPrintPrescriptionButton
                      className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                      prescriptionId={prescription.id}
                    />
                  </div>
                </Card>
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            description="A signed prescription will appear here after your doctor finalizes it."
            icon="file"
            title="No signed prescription yet"
          />
        )}
      </SectionCard>
    </div>
  );
}
