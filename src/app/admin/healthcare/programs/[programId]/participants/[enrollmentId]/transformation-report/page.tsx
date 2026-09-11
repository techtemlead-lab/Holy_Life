import { notFound } from "next/navigation";
import { WellnessTransformationReport } from "@/components/wellness/transformation-report";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { loadWellnessTrackingSeries } from "@/lib/wellness/tracking";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

export default async function AdminWellnessTransformationReportPage({
  params,
}: {
  params: Promise<{ programId: string; enrollmentId: string }>;
}) {
  const [{ programId, enrollmentId }, session] = await Promise.all([
    params,
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
  ]);

  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
    select: { id: true, name: true, nameBn: true },
  });
  if (!program) notFound();

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, programId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      currentMilestone: { select: { title: true, titleBn: true } },
      checkIns: {
        include: { recordedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 52,
      },
      transformationImages: { select: { kind: true } },
    },
  });
  if (!enrollment) notFound();

  const series = await loadWellnessTrackingSeries(enrollment.userId, { from: enrollment.enrolledAt, to: enrollment.completedAt });
  const hasBefore = enrollment.transformationImages.some((image) => image.kind === "BEFORE");
  const hasAfter = enrollment.transformationImages.some((image) => image.kind === "AFTER");
  const baseImageUrl = `/api/admin/healthcare/programs/${programId}/enrollments/${enrollmentId}/transformation-images`;

  return (
    <WellnessTransformationReport
      afterImageUrl={hasAfter ? `${baseImageUrl}/AFTER` : null}
      backHref={`/admin/healthcare/programs/${programId}/participants/${enrollmentId}`}
      beforeImageUrl={hasBefore ? `${baseImageUrl}/BEFORE` : null}
      checkIns={enrollment.checkIns}
      completedAt={enrollment.completedAt}
      currentMilestone={enrollment.currentMilestone?.title ?? null}
      enrolledAt={enrollment.enrolledAt}
      goal={enrollment.goal}
      participantContact={enrollment.user.email ?? enrollment.user.phone ?? "—"}
      participantName={enrollment.user.name}
      programName={program.name}
      progressPercent={enrollment.progressPercent}
      series={series}
      startedAt={enrollment.startedAt}
      status={enrollment.status === "ACTIVE" && enrollment.pausedAt ? "PAUSED" : enrollment.status}
    />
  );
}
