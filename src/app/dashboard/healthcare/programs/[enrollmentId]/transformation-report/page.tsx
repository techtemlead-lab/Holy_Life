import { notFound } from "next/navigation";
import { WellnessTransformationReport } from "@/components/wellness/transformation-report";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { loadWellnessTrackingSeries } from "@/lib/wellness/tracking";

export const dynamic = "force-dynamic";

export default async function MemberWellnessTransformationReportPage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const [{ enrollmentId }, session] = await Promise.all([
    params,
    requireAuthenticatedSession("/dashboard/healthcare/programs"),
  ]);

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
    include: {
      program: { select: { name: true, nameBn: true } },
      user: { select: { name: true, email: true, phone: true } },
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

  const series = await loadWellnessTrackingSeries(session.user.id, { from: enrollment.enrolledAt, to: enrollment.completedAt });
  const hasBefore = enrollment.transformationImages.some((image) => image.kind === "BEFORE");
  const hasAfter = enrollment.transformationImages.some((image) => image.kind === "AFTER");
  const baseImageUrl = `/api/dashboard/healthcare/programs/enrollments/${enrollmentId}/transformation-images`;

  return (
    <WellnessTransformationReport
      afterImageUrl={hasAfter ? `${baseImageUrl}/AFTER` : null}
      backHref={`/dashboard/healthcare/programs/${enrollmentId}`}
      beforeImageUrl={hasBefore ? `${baseImageUrl}/BEFORE` : null}
      checkIns={enrollment.checkIns}
      completedAt={enrollment.completedAt}
      currentMilestone={enrollment.currentMilestone?.title ?? null}
      enrolledAt={enrollment.enrolledAt}
      goal={enrollment.goal}
      participantContact={enrollment.user.email ?? enrollment.user.phone ?? "—"}
      participantName={enrollment.user.name}
      programName={enrollment.program.name}
      progressPercent={enrollment.progressPercent}
      series={series}
      startedAt={enrollment.startedAt}
      status={enrollment.status === "ACTIVE" && enrollment.pausedAt ? "PAUSED" : enrollment.status}
    />
  );
}
