import { MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { db } from "@/lib/db";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function SuperAdminSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const params = await searchParams;
  await requireSuperAdminSession();
  const now = new Date();

  const [users, blockedIps] = await Promise.all([
    db.user.findMany({
      where: { isSuperAdmin: false, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        roles: { include: { role: true } },
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: now } },
          select: { id: true },
        },
      },
    }),
    db.blockedIp.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        blockedBy: { select: { name: true } },
      },
    }),
  ]);

  const activeBlockedCount = blockedIps.filter(
    (item) => item.blockedUntil === null || item.blockedUntil > now,
  ).length;

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Security" }]}
        description="Owner-only account status, session revocation, anti-bot rate limits, and blocked IP control."
        eyebrow="Owner security control"
        title="Security & IP protection"
      />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}

      <div className="metric-grid metric-grid-four">
        <MetricCard
          helper="Escalating auto-bans"
          icon="shield"
          label="Active blocked IPs"
          tone={activeBlockedCount > 0 ? "warning" : "success"}
          value={String(activeBlockedCount)}
        />
        <MetricCard
          helper={`Per ${IP_RATE_LIMITS.windowMinutes} min window + honeypot`}
          icon="lock"
          label="Registration limit"
          tone="neutral"
          value={`${IP_RATE_LIMITS.registerMaxPerWindow} / IP`}
        />
        <MetricCard
          helper={`Admin auto-ban at ${IP_RATE_LIMITS.adminLoginIpAutoBlockThreshold} fails`}
          icon="activity"
          label="Login auto-ban"
          tone="neutral"
          value={`${IP_RATE_LIMITS.loginIpAutoBlockThreshold} fails`}
        />
        <MetricCard
          helper={`Resend limit ${IP_RATE_LIMITS.resendMaxPerWindow} / 15m`}
          icon="check"
          label="OTP verify limit"
          tone="neutral"
          value={`${IP_RATE_LIMITS.verifyMaxPerWindow} / IP`}
        />
      </div>

      <SectionCard
        description="Bots and repeated brute-force login, registration, or OTP attackers are blocked automatically with escalating bans (1h → 6h → 24h). You can also block or unblock IPs manually."
        title="Blocked IPs & anti-bot firewall"
      >
        <form
          action="/api/super-admin/security/ip-blocks"
          className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12 md:items-end"
          method="post"
        >
          <input name="action" type="hidden" value="block" />
          <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-3">
            <span>IP Address</span>
            <input
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
              name="ipAddress"
              placeholder="e.g. 203.0.113.10"
              required
              type="text"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-3">
            <span>Duration</span>
            <select
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
              defaultValue="1440"
              name="durationMinutes"
            >
              <option value="60">1 hour</option>
              <option value="360">6 hours</option>
              <option value="1440">24 hours</option>
              <option value="10080">7 days</option>
              <option value="permanent">Permanent</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-4">
            <span>Reason</span>
            <input
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
              maxLength={300}
              name="reason"
              placeholder="Suspicious bot or brute-force activity"
              type="text"
            />
          </label>
          <div className="md:col-span-2">
            <button className="ui-button ui-button-primary w-full justify-center" type="submit">
              Block IP
            </button>
          </div>
        </form>

        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>IP Address</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Hits</TableHead>
                <TableHead>Status / Expires</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blockedIps.map((entry) => {
                const isActive = entry.blockedUntil === null || entry.blockedUntil > now;
                return (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <strong className="font-mono">{entry.ipAddress}</strong>
                      <span>Updated {formatter.format(entry.updatedAt)}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={entry.source === "AUTO" ? "warning" : "info"}>
                        {entry.source}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>
                      <span>{entry.reason}</span>
                      {entry.blockedBy?.name ? (
                        <small className="block text-muted-foreground">By {entry.blockedBy.name}</small>
                      ) : null}
                    </TableCell>
                    <TableCell className="tabular-nums"><strong>{entry.hitCount}</strong></TableCell>
                    <TableCell>
                      {isActive ? (
                        <StatusBadge tone="danger">
                          {entry.blockedUntil
                            ? `Until ${formatter.format(entry.blockedUntil)}`
                            : "Permanent"}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">Expired</StatusBadge>
                      )}
                    </TableCell>
                    <TableCell>
                      <form action="/api/super-admin/security/ip-blocks" method="post">
                        <input name="action" type="hidden" value="unblock" />
                        <input name="id" type="hidden" value={entry.id} />
                        <button className="ui-button ui-button-secondary" type="submit">
                          Unblock
                        </button>
                      </form>
                    </TableCell>
                  </TableRow>
                );
              })}
              {blockedIps.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6}>
                    <span>No IP addresses are currently blocked. Auto-protection is active.</span>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <SectionCard
        title="User and admin accounts"
        description="Suspending an account immediately revokes all active sessions. Owner accounts are protected from this interface."
      >
        <div className="data-table-wrap">
          <Table className="data-table security-admin-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Account</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <strong>{user.name}</strong>
                    <span>{user.email ?? user.phone ?? "No contact"} · Joined {formatter.format(user.createdAt)}</span>
                  </TableCell>
                  <TableCell>{user.roles.map(({ role }) => role.name).join(", ") || "No role"}</TableCell>
                  <TableCell>
                    <div className="table-status-stack">
                      {user.email ? <StatusBadge tone={user.emailVerifiedAt ? "success" : "warning"}>Email {user.emailVerifiedAt ? "verified" : "pending"}</StatusBadge> : null}
                      {user.phone ? <StatusBadge tone={user.phoneVerifiedAt ? "success" : "warning"}>Phone {user.phoneVerifiedAt ? "verified" : "pending"}</StatusBadge> : null}
                    </div>
                  </TableCell>
                  <TableCell><strong>{user.sessions.length}</strong><span>active</span></TableCell>
                  <TableCell><StatusBadge tone={user.status === "ACTIVE" ? "success" : "danger"}>{user.status}</StatusBadge></TableCell>
                  <TableCell>
                    <div className="table-action-stack">
                      <form action={`/api/super-admin/users/${user.id}/status`} method="post">
                        <input name="status" type="hidden" value={user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                        <button className={`ui-button ${user.status === "ACTIVE" ? "ui-button-secondary" : "ui-button-primary"}`} type="submit">
                          {user.status === "ACTIVE" ? "Suspend" : "Activate"}
                        </button>
                      </form>
                      <form action={`/api/super-admin/users/${user.id}/revoke-sessions`} method="post">
                        <button className="ui-button ui-button-secondary" disabled={user.sessions.length === 0} type="submit">Force logout</button>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {users.length === 0 ? (
                <TableRow className="hover:bg-transparent"><TableCell colSpan={6}><span>No non-owner accounts have been created.</span></TableCell></TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
