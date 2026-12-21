import { MemberChannelToggle, MemberStatStrip } from "@/components/dashboard/member-ui";
import { NotificationList } from "@/components/dashboard/notification-list";
import { EmptyState, PageHeader, SectionCard, TabBar } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { listDashboardNotifications } from "@/lib/dashboard/queries";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; success?: string; error?: string }>;
}) {
  const query = await searchParams;
  const session = await requireAuthenticatedSession("/dashboard/notifications");
  const mode = query.view === "unread" ? "unread" : "all";
  const [notifications, allNotifications, unread, messagingPreference] = await Promise.all([
    listDashboardNotifications(session.user.id, mode),
    listDashboardNotifications(session.user.id, "all"),
    listDashboardNotifications(session.user.id, "unread"),
    db.messagingPreference.findUnique({ where: { userId: session.user.id } }),
  ]);

  const emailEnabled = messagingPreference?.emailEnabled ?? true;
  const smsEnabled = messagingPreference?.smsEnabled ?? true;
  const whatsappEnabled = messagingPreference?.whatsappEnabled ?? false;
  const marketingEnabled = messagingPreference?.marketingEnabled ?? false;
  const enabledChannels = [emailEnabled, smsEnabled, whatsappEnabled].filter(Boolean).length;

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Notifications" }]}
        eyebrow="Account updates"
        title="Notification center"
        description="Appointment, order, learning, certificate, and account updates in one place."
        actions={unread.length ? (
          <form action="/api/dashboard/notifications/read-all" method="post">
            <button className="ui-button ui-button-secondary" type="submit">Mark all read</button>
          </form>
        ) : undefined}
      />

      <MemberStatStrip
        ariaLabel="Notification summary"
        items={[
          { label: "Total notifications", value: String(allNotifications.length), helper: "Account history", icon: "bell", tone: "neutral" },
          { label: "Unread alerts", value: String(unread.length), helper: unread.length ? "Requires review" : "All caught up", icon: "activity", tone: unread.length ? "warning" : "success" },
          { label: "Active channels", value: `${enabledChannels}/3`, helper: marketingEnabled ? "Marketing opt-in on" : "Service alerts only", icon: "message", tone: "health" },
        ]}
      />

      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="order-2 min-w-0 lg:order-1 lg:sticky lg:top-[84px]" data-notifications-settings="true">
          <SectionCard
            title="Messaging settings"
            description="Service messages use verified contacts. Marketing always requires opt-in."
          >
            <form action="/api/dashboard/notifications/preferences" className="admin-form-stack" method="post">
              <div className="flex flex-col gap-2.5">
                <MemberChannelToggle
                  defaultChecked={emailEnabled}
                  description="Verification codes, invoices, and appointment confirmations."
                  icon="message"
                  name="emailEnabled"
                  title="Email service messages"
                />
                <MemberChannelToggle
                  defaultChecked={smsEnabled}
                  description="Time-sensitive consultation and delivery updates via SMS."
                  icon="bell"
                  name="smsEnabled"
                  title="SMS service messages"
                />
                <MemberChannelToggle
                  defaultChecked={whatsappEnabled}
                  description="Order tracking and schedule reminders on WhatsApp."
                  icon="activity"
                  name="whatsappEnabled"
                  title="WhatsApp service messages"
                />
                <MemberChannelToggle
                  defaultChecked={marketingEnabled}
                  description="Promotions, new health programs, and wellness releases."
                  icon="heart"
                  name="marketingEnabled"
                  title="Marketing updates (opt-in)"
                />
              </div>
              <div className="admin-form-actions pt-1">
                <button className="ui-button ui-button-primary w-full justify-center" type="submit">
                  Save messaging preferences
                </button>
              </div>
            </form>
          </SectionCard>
        </aside>

        <div className="order-1 flex min-w-0 flex-col gap-4 lg:order-2" data-notifications-feed="true">
          <TabBar
            items={[
              { label: "All", href: "/dashboard/notifications", active: mode === "all" },
              { label: "Unread", href: "/dashboard/notifications?view=unread", active: mode === "unread", count: String(unread.length) },
            ]}
          />

          <SectionCard
            className="min-h-[calc(100vh-280px)]"
            title={mode === "unread" ? "Unread notifications" : "All notifications"}
            description={`${notifications.length} update${notifications.length === 1 ? "" : "s"} in this view.`}
          >
            {notifications.length ? (
              <NotificationList mode={mode} notifications={notifications} />
            ) : (
              <EmptyState
                icon="bell"
                title="No notifications here"
                description="New account and department updates will appear automatically."
              />
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
