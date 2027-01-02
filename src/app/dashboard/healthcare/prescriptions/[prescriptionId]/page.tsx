import Link from "next/link";
import { notFound } from "next/navigation";
import { DirectPrintPrescriptionButton } from "@/components/clinical/direct-print-prescription-button";
import { PrescriptionSheet } from "@/components/clinical/prescription-sheet";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { formatDisplayDate } from "@/lib/appointments/time";
import { writeAuditLog } from "@/lib/auth/audit";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { buildPrescriptionPrintViewData } from "@/lib/clinical/prescription-print-data";
import { getDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPrescriptionDetail({
  params,
}: {
  params: Promise<{ prescriptionId: string }>;
}) {
  const session = await requireAuthenticatedSession("/dashboard/healthcare/prescriptions");
  const { prescriptionId } = await params;

  const prescription = await db.prescription.findFirst({
    where: { id: prescriptionId, status: "SIGNED", patient: { userId: session.user.id } },
    include: {
      patient: true,
      doctor: {
        include: {
          department: true,
          schedules: {
            where: { isActive: true },
            select: { startTime: true, endTime: true },
            orderBy: { startTime: "asc" },
            take: 6,
          },
        },
      },
      appointment: {
        include: {
          clinicalEncounter: { select: { symptoms: true, clinicalNotes: true } },
        },
      },
      items: { orderBy: { sortOrder: "asc" } },
      signedBy: { select: { name: true } },
      revisions: {
        where: { status: "SIGNED" },
        select: { id: true, code: true, version: true },
        orderBy: { version: "asc" },
      },
      supersedes: { select: { id: true, code: true, version: true, status: true } },
    },
  });
  if (!prescription) notFound();

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "OwnPrescription",
    targetId: prescription.id,
    metadata: { version: prescription.version },
  });

  const visitDateLabel = formatDisplayDate(prescription.appointment.appointmentDate);
  const followUpDateLabel = prescription.followUpDate ? formatDisplayDate(prescription.followUpDate) : null;
  const signedAtLabel = prescription.signedAt
    ? prescription.signedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })
    : null;
  const logoUrl = await getDoctorPrescriptionLogoUrl(prescription.doctorId);
  const printData = buildPrescriptionPrintViewData(prescription, { logoUrl });

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
              href="/dashboard/healthcare/prescriptions"
            >
              <Icon name="arrow-left" size={14} />
              Back to prescriptions
            </Link>
            <DirectPrintPrescriptionButton
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
              initialData={printData}
              prescriptionId={prescription.id}
              showIcon
            />
            <Link
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-9 px-3.5")}
              href={`/api/dashboard/healthcare/prescriptions/${prescription.id}/pdf`}
            >
              <Icon name="file" size={14} />
              Download PDF
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Prescriptions", href: "/dashboard/healthcare/prescriptions" },
          { label: prescription.code },
        ]}
        description={`${prescription.doctor.name} · ${visitDateLabel}`}
        eyebrow="Signed prescription"
        title={prescription.code}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="xl:col-span-9">
          <PrescriptionSheet
            advice={prescription.advice}
            appointmentCode={prescription.appointment.code}
            code={prescription.code}
            diagnosis={prescription.diagnosis}
            templateKey={prescription.templateKey}
            dietAdvice={prescription.dietAdvice}
            doctor={{
              name: prescription.doctor.name,
              qualifications: prescription.doctor.qualifications,
              specialization: prescription.doctor.specialization,
              departmentName: prescription.doctor.department.name,
              roomLabel: prescription.doctor.roomLabel,
              location: prescription.doctor.location,
              logoUrl,
            }}
            exerciseAdvice={prescription.exerciseAdvice}
            followUpDateLabel={followUpDateLabel}
            investigationAdvice={prescription.investigationAdvice}
            items={prescription.items}
            lifestyleAdvice={prescription.lifestyleAdvice}
            notes={prescription.notes}
            patient={{
              name: prescription.patient.name,
              patientCode: prescription.patient.patientCode,
              phone: prescription.patient.phone,
              gender: prescription.patient.gender,
              dateOfBirth: prescription.patient.dateOfBirth,
              bloodGroup: prescription.patient.bloodGroup,
              allergies: prescription.patient.allergies,
            }}
            sectionLabels={{
              investigation: "Investigation advice",
              lifestyle: "Lifestyle advice",
              diet: "Diet advice",
              exercise: "Exercise advice",
            }}
            signedAtLabel={signedAtLabel}
            signedByName={prescription.signedBy?.name ?? prescription.doctor.name}
            status={prescription.status}
            symptoms={prescription.appointment.clinicalEncounter?.symptoms ?? null}
            version={prescription.version}
            visitDateLabel={visitDateLabel}
          />
        </div>

        <aside className="space-y-5 xl:col-span-3">
          <SectionCard title="Visit & verification">
            <div className="divide-y divide-border/70 text-xs">
              <div className="flex items-center justify-between gap-3 py-2 first:pt-0">
                <span className="text-muted-foreground">Patient</span>
                <strong className="text-right font-semibold text-foreground">{prescription.patient.name}</strong>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-muted-foreground">Doctor</span>
                <strong className="text-right font-semibold text-foreground">{prescription.doctor.name}</strong>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-muted-foreground">Appointment</span>
                <Link
                  className="font-mono font-semibold text-primary hover:underline"
                  href={`/dashboard/healthcare/appointments/${prescription.appointmentId}`}
                >
                  {prescription.appointment.code}
                </Link>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-muted-foreground">Signed</span>
                <strong className="text-right font-semibold text-foreground">{signedAtLabel ?? "—"}</strong>
              </div>
              <div className="flex items-center justify-between gap-3 py-2 last:pb-0">
                <span className="text-muted-foreground">Signed by</span>
                <strong className="text-right font-semibold text-foreground">
                  {prescription.signedBy?.name ?? prescription.doctor.name}
                </strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Version history">
            <div className="space-y-2 text-xs">
              {prescription.supersedes?.status === "SIGNED" ? (
                <Link
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-zinc-400"
                  href={`/dashboard/healthcare/prescriptions/${prescription.supersedes.id}`}
                >
                  <span className="text-muted-foreground">Previous version</span>
                  <strong className="font-mono font-semibold text-foreground">
                    {prescription.supersedes.code} v{prescription.supersedes.version}
                  </strong>
                </Link>
              ) : null}
              {prescription.revisions.map((revision) => (
                <Link
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-zinc-400"
                  href={`/dashboard/healthcare/prescriptions/${revision.id}`}
                  key={revision.id}
                >
                  <span className="font-mono font-semibold text-foreground">
                    {revision.code} v{revision.version}
                  </span>
                  <Badge variant="success">Signed</Badge>
                </Link>
              ))}
              {!prescription.supersedes && prescription.revisions.length === 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3">
                  <span className="font-mono font-semibold text-foreground">
                    v{prescription.version} · {signedAtLabel ?? "Current"}
                  </span>
                  <Badge variant="success">Signed</Badge>
                </div>
              ) : null}
            </div>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
