import Link from "next/link";
import { Calendar, Clock, Radio, Users, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, PageHeader } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getAllGroupRoomCounts } from "@/lib/programs/group-call-realtime";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

export default async function AdminProgramLiveClassesPage() {
  const session = await requirePermission(
    "healthcare.wellness.program.view",
    "/admin/healthcare/programs/live",
  );
  const accessWhere = wellnessProgramAccessWhere(session.user);
  const roomCounts = getAllGroupRoomCounts();

  const liveSessions = await db.wellnessLiveSession.findMany({
    where: {
      program: { is: accessWhere },
    },
    include: {
      program: { select: { id: true, name: true, slug: true, price: true, currency: true } },
      host: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
    take: 100,
  });

  const liveNow = liveSessions.filter((s) => s.status === "LIVE");
  const scheduled = liveSessions.filter((s) => s.status === "SCHEDULED");
  const ended = liveSessions.filter((s) => s.status === "ENDED" || s.status === "CANCELLED");

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <ButtonLink href="/admin/healthcare/programs" icon="arrow-right" variant="secondary">
            All programs
          </ButtonLink>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Programs", href: "/admin/healthcare/programs" },
          { label: "Live classes" },
        ]}
        description="Manage and join every live group video class across free and paid programs."
        eyebrow="Live classroom hub"
        title="Live Classes & Group Calls"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">Live right now</p>
          <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{liveNow.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold text-muted-foreground">Upcoming scheduled</p>
          <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{scheduled.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold text-muted-foreground">Completed / replays</p>
          <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{ended.length}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
        {liveSessions.length === 0 ? (
          <div className="p-10 text-center">
            <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Video className="size-6" />
            </span>
            <h2 className="text-base font-bold text-foreground">No live classes yet</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Open any program and click <strong>Schedule Live Class</strong> to start a group video session.
            </p>
            <div className="mt-4">
              <ButtonLink href="/admin/healthcare/programs" variant="primary">
                Open Programs
              </ButtonLink>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {liveSessions.map((item) => {
              const inside = roomCounts[item.roomCode] ?? 0;
              const isLive = item.status === "LIVE";
              const isPaid = Number(item.program.price) > 0;
              return (
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5" key={item.id}>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                      <Badge variant={isLive ? "success" : item.status === "SCHEDULED" ? "info" : "secondary"}>
                        {isLive ? (
                          <>
                            <Radio className="mr-1 size-3 animate-pulse" />
                            LIVE NOW
                          </>
                        ) : (
                          item.status
                        )}
                      </Badge>
                      <Badge variant="outline">{isPaid ? "Paid Program" : "Free Program"}</Badge>
                    </div>
                    <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      <Link className="hover:underline" href={`/admin/healthcare/programs/${item.program.id}`}>
                        {item.program.name}
                      </Link>
                      {item.host?.name ? ` · Host: ${item.host.name}` : ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" />
                        {item.scheduledAt.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {item.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {inside > 0 ? `${inside} inside / ` : "Up to "}
                        {item.maxParticipants} max
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      className="ui-button ui-button-secondary h-9 px-3 text-xs"
                      href={`/admin/healthcare/programs/${item.program.id}#live-sessions`}
                    >
                      Manage
                    </Link>
                    {item.status !== "ENDED" && item.status !== "CANCELLED" ? (
                      <Link
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-bold text-white hover:bg-emerald-600"
                        href={`/programs/live/${item.roomCode}`}
                      >
                        <Video className="size-3.5" />
                        {isLive ? "Join Live" : "Open Room"}
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
