import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const params = await searchParams;
  const current = await requireAuthenticatedSession("/dashboard/profile/security");
  const sessions = await db.session.findMany({
    where: { userId: current.user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, deviceLabel: true, ipAddress: true, lastSeenAt: true, createdAt: true, expiresAt: true },
  });
  const recentEvents = await db.auditLog.findMany({
    where: { actorId: current.user.id, action: { in: ["LOGIN", "LOGOUT", "VERIFY", "PASSWORD_CHANGE", "SESSION_REVOKE"] } },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, action: true, createdAt: true, ipAddress: true },
  });

  const maxSessions = process.env.MAX_ACTIVE_SESSIONS ?? "8";

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Profile", href: "/dashboard/profile" }, { label: "Security & sessions" }]}
        description="See where your account is signed in and revoke any session you do not recognize."
        eyebrow="Account security"
        title="Security & sessions"
      />
      <MemberStatStrip
        ariaLabel="Security summary"
        items={[
          { label: "Active sessions", value: String(sessions.length), helper: `Limit: ${maxSessions} concurrent`, icon: "shield", tone: "health" },
          { label: "Current device", value: sessions.find((s) => s.id === current.id)?.deviceLabel ?? "Web browser", helper: "Verified HttpOnly session", icon: "monitor", tone: "neutral" },
          { label: "Recent events", value: String(recentEvents.length), helper: "Security audit log", icon: "activity", tone: "success" },
        ]}
      />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}
      <div className="space-y-6">
        <SectionCard title="Active sessions" description={`A maximum of ${process.env.MAX_ACTIVE_SESSIONS ?? "8"} active sessions is allowed per account.`}>
          <div className="divide-y divide-border/70">
            {sessions.map((item) => {
              const isCurrent = item.id === current.id;
              return (
                <article className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0" key={item.id}>
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {(item.deviceLabel ?? "U").charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-semibold text-foreground">{item.deviceLabel ?? "Unknown device"}</strong>
                      {isCurrent ? <StatusBadge tone="success">Current</StatusBadge> : null}
                    </div>
                    <span className="block text-xs text-muted-foreground">Last active {formatter.format(item.lastSeenAt)} · IP {item.ipAddress ?? "Unavailable"}</span>
                    <small className="block text-[11px] text-muted-foreground">Signed in {formatter.format(item.createdAt)} · Expires {formatter.format(item.expiresAt)}</small>
                  </div>
                  <form action={`/api/auth/sessions/${item.id}/revoke`} method="post">
                    <button className="ui-button ui-button-secondary" type="submit">{isCurrent ? "Sign out" : "Revoke"}</button>
                  </form>
                </article>
              );
            })}
          </div>
        </SectionCard>
        <SectionCard title="Recent security activity" description="Basic audit history for your own authentication events.">
          <div className="divide-y divide-border/70">
            {recentEvents.length ? recentEvents.map((event) => (
              <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm" key={event.id}>
                <span className="space-y-0.5">
                  <strong className="block text-xs font-semibold text-foreground">{event.action.replaceAll("_", " ")}</strong>
                  <small className="block text-[11px] text-muted-foreground">{event.ipAddress ?? "IP unavailable"}</small>
                </span>
                <time className="text-xs text-muted-foreground" dateTime={event.createdAt.toISOString()}>{formatter.format(event.createdAt)}</time>
              </div>
            )) : <p className="text-sm text-muted-foreground">No security events recorded yet.</p>}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
