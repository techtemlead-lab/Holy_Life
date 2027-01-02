import { ProgramsAdminStudio } from "@/components/programs/programs-admin-studio";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { parseProgramDescription } from "@/lib/programs/program-content";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

export default async function WellnessProgramsPage() {
  const session = await requirePermission(
    "healthcare.wellness.program.view",
    "/admin/healthcare/programs",
  );
  const canManage =
    session.user.isSuperAdmin ||
    hasPermission(session.user, "healthcare.wellness.program.manage");
  const accessWhere = wellnessProgramAccessWhere(session.user);

  const programs = await db.wellnessProgram.findMany({
    where: accessWhere,
    include: {
      coach: { select: { name: true } },
      liveSessions: {
        where: { status: { in: ["LIVE", "SCHEDULED"] } },
        select: { id: true, status: true, roomCode: true, title: true },
        orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
        take: 5,
      },
      _count: {
        select: {
          enrollments: true,
          liveSessions: true,
        },
      },
    },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  const cards = programs.map((p) => {
    const parsed = parseProgramDescription(p.description);
    const activeLives = p.liveSessions.filter((s) => s.status === "LIVE");
    const nextLive = activeLives[0] ?? p.liveSessions[0] ?? null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      nameBn: p.nameBn,
      summary: p.summary,
      coverImageUrl: parsed.meta.coverImageUrl,
      whoBenefits: parsed.meta.whoBenefits,
      coachName: p.coach?.name ?? "Holy Life Team",
      price: Number(p.price),
      currency: p.currency,
      durationDays: p.durationDays,
      status: p.status,
      enrollmentCount: p._count.enrollments,
      liveSessionCount: p._count.liveSessions,
      activeLiveCount: activeLives.length,
      nextLiveRoomCode: nextLive?.roomCode ?? null,
      nextLiveTitle: nextLive?.title ?? null,
    };
  });

  const stats = {
    total: cards.length,
    freeCount: cards.filter((c) => c.price <= 0).length,
    paidCount: cards.filter((c) => c.price > 0).length,
    totalSubscribers: cards.reduce((sum, c) => sum + c.enrollmentCount, 0),
    liveNowCount: cards.reduce((sum, c) => sum + c.activeLiveCount, 0),
  };

  return (
    <div className="admin-page">
      <ProgramsAdminStudio
        canManage={canManage}
        programs={cards}
        stats={stats}
      />
    </div>
  );
}
