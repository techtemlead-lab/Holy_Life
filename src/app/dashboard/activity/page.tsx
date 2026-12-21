import { AuditActivityLog } from "@/components/dashboard/audit-activity-log";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { getUserFullAuditTrail } from "@/lib/dashboard/activity-audit";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const session = await requireAuthenticatedSession("/dashboard/activity");
  const trail = await getUserFullAuditTrail(session.user.id, 200);

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        actions={
          <a
            className="ui-button ui-button-secondary"
            download="holy-life-activity-audit.csv"
            href="/api/dashboard/activity/export"
          >
            Export CSV
          </a>
        }
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Activity" }]}
        description="Complete chronological trail of every page you visited, action you performed, and account security event."
        eyebrow="Full account audit log"
        title="Activity & audit trail"
      />

      <MemberStatStrip
        ariaLabel="Audit activity summary"
        items={[
          {
            label: "Total audit events",
            value: String(trail.summary.total),
            helper: "Pages, actions & security",
            icon: "activity",
            tone: "neutral",
          },
          {
            label: "Pages visited",
            value: String(trail.summary.pageViews),
            helper: "Tracked page views",
            icon: "globe",
            tone: "health",
          },
          {
            label: "Actions taken",
            value: String(trail.summary.actionsTaken),
            helper: "Bookings, orders & edits",
            icon: "appointment",
            tone: "commerce",
          },
          {
            label: "Auth & security",
            value: String(trail.summary.authEvents),
            helper: "Sign-ins, logouts & checks",
            icon: "shield",
            tone: "learning",
            href: "/dashboard/profile/security",
          },
        ]}
      />

      <SectionCard
        description={`${trail.summary.total} chronological event${trail.summary.total === 1 ? "" : "s"} recorded for your account.`}
        title="Full audit & activity log"
      >
        <AuditActivityLog entries={trail.entries} />
      </SectionCard>
    </div>
  );
}
