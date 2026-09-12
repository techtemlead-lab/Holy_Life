import { ManagementModeTabs, ManagementSearch, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { messagingConfig } from "@/lib/messaging/config";
import { messagingAdminSnapshot } from "@/lib/messaging/queries";
import { SMS_AUTOMATION_TEMPLATE_GUIDE } from "@/lib/messaging/sms";
import { maskedTarget } from "@/lib/messaging/validation";
import { QUICK_WHATSAPP_TEMPLATE_GUIDE } from "@/lib/messaging/whatsapp";

export const dynamic = "force-dynamic";

const AUTOMATION_KINDS = [
  "APPOINTMENT_CONFIRMATION",
  "APPOINTMENT_REMINDER",
  "FOLLOW_UP_REMINDER",
  "PAYMENT_CONFIRMATION",
  "ORDER_STATUS",
  "COURSE_ENROLLMENT_CONFIRMATION",
  "PROGRAM_ENROLLMENT_CONFIRMATION",
] as const;

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED" || status === "COMPLETED" || status === "ACTIVE") return "success";
  if (status === "FAILED") return "danger";
  if (status === "QUEUED" || status === "PROCESSING" || status === "SENDING") return "warning";
  if (status === "SENT") return "info";
  return "neutral";
}

function matches(query: string, ...values: Array<string | number | null | undefined>): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return values.some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
}

function automationLabel(value: string | null | undefined): string {
  if (!value) return "Manual";
  return value.replaceAll("_", " ").toLocaleLowerCase().replace(/^./, (char) => char.toUpperCase());
}

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
    q?: string;
    view?: string;
    type?: string;
    channel?: string;
    status?: string;
    automation?: string;
  }>;
}) {
  const session = await requirePermission("system.messaging.campaign.view", "/admin/messages");
  const query = await searchParams;
  const canSend = hasPermission(session.user, "system.messaging.campaign.send");
  const canCancel = hasPermission(session.user, "system.messaging.campaign.cancel");
  const canViewTemplates = hasPermission(session.user, "system.messaging.template.view");
  const canManageTemplates = hasPermission(session.user, "system.messaging.template.manage");
  const canViewDeliveries = hasPermission(session.user, "system.messaging.delivery.view");
  const canRetry = hasPermission(session.user, "system.messaging.delivery.retry");
  const canAdd = canSend || canManageTemplates;
  const mode = canAdd && (query.view === "add" || Boolean(query.error)) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const type = ["TEMPLATE", "CAMPAIGN", "DELIVERY"].includes(query.type ?? "") ? query.type ?? "" : "";
  const channel = ["EMAIL", "SMS", "WHATSAPP"].includes(query.channel ?? "") ? query.channel ?? "" : "";
  const status = (query.status ?? "").trim().slice(0, 40);
  const automation = AUTOMATION_KINDS.includes(query.automation as (typeof AUTOMATION_KINDS)[number]) ? query.automation ?? "" : "";
  const snapshot = await messagingAdminSnapshot({
    includeTemplates: canViewTemplates || canManageTemplates,
    includeDeliveries: canViewDeliveries || canRetry,
  });
  const activeTemplates = snapshot.templates.filter((template) => template.status === "ACTIVE");
  const templates = type === "CAMPAIGN" || type === "DELIVERY"
    ? []
    : snapshot.templates.filter((template) => matches(q, template.code, template.name, template.channel, template.department, template.status)
      && (!channel || template.channel === channel)
      && (!status || template.status === status));
  const campaigns = type === "TEMPLATE" || type === "DELIVERY"
    ? []
    : snapshot.campaigns.filter((campaign) => matches(q, campaign.code, campaign.name, campaign.channel, campaign.purpose, campaign.audience, campaign.status)
      && (!channel || campaign.channel === channel)
      && (!status || campaign.status === status));
  const deliveries = type === "TEMPLATE" || type === "CAMPAIGN"
    ? []
    : snapshot.deliveries.filter((delivery) => matches(q, delivery.user?.name, delivery.target, delivery.channel, delivery.purpose, delivery.status, delivery.providerStatus, delivery.automationKind)
      && (!channel || delivery.channel === channel)
      && (!status || delivery.status === status)
      && (!automation || delivery.automationKind === automation));

  return <div className="admin-page management-mode-stack">
    <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Communications" }]} eyebrow="Messaging operations" title="Communications center" />
    {canAdd ? <ManagementModeTabs addLabel="Add campaign / template" baseHref="/admin/messages" dataLabel="Messages" mode={mode} /> : null}
    {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}
    {query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}

    {mode === "data" ? <>
      <div className="metric-grid">
        <MetricCard icon="message" label="Provider" value={messagingConfig.mode.toUpperCase()} helper="Current mode" />
        {canViewDeliveries || canRetry ? <MetricCard icon="activity" label="Queued" value={String(snapshot.queued)} helper="Waiting" tone="warning" /> : null}
        {canViewDeliveries || canRetry ? <MetricCard icon="bell" label="Failed" value={String(snapshot.failed)} helper="Needs review" tone="warning" /> : null}
        <MetricCard icon="file" label="Campaigns" value={String(snapshot.campaigns.length)} helper="Recent" />
      </div>

      {canViewDeliveries || canRetry ? <>
        <div className="metric-grid">
          <MetricCard icon="message" label="30-day deliveries" value={String(snapshot.analytics.total)} helper={`${snapshot.analytics.automated} automated`} />
          <MetricCard icon="activity" label="Delivered" value={String(snapshot.analytics.delivered)} helper={`${snapshot.analytics.deliveryRate}% terminal delivery rate`} tone="success" />
          <MetricCard icon="bell" label="Sent" value={String(snapshot.analytics.sent)} helper="Awaiting provider delivery confirmation" tone="neutral" />
          <MetricCard icon="activity" label="Failed" value={String(snapshot.analytics.failed)} helper="30-day provider failures" tone={snapshot.analytics.failed ? "warning" : "success"} />
        </div>

        <SectionCard title="Advanced message analytics" description="Last 30 days by channel and automated workflow.">
          <div className="content-grid content-grid-main">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead><tr><th>Channel</th><th>Total</th><th>Delivered</th><th>Failed</th><th>Rate</th></tr></thead>
                <tbody>{snapshot.analytics.channels.map((item) => <tr key={item.channel}><td><strong>{item.channel}</strong></td><td>{item.total}</td><td>{item.delivered}</td><td>{item.failed}</td><td>{item.deliveryRate}%</td></tr>)}</tbody>
              </table>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead><tr><th>Automation</th><th>Total</th><th>Delivered</th><th>Failed</th><th>Rate</th></tr></thead>
                <tbody>{snapshot.analytics.automations.map((item) => <tr key={item.automationKind}><td><strong>{automationLabel(item.automationKind)}</strong></td><td>{item.total}</td><td>{item.delivered}</td><td>{item.failed}</td><td>{item.deliveryRate}%</td></tr>)}</tbody>
              </table>
            </div>
          </div>
          {!snapshot.analytics.channels.length ? <p>No delivery analytics are available for this period.</p> : null}
        </SectionCard>
      </> : null}

      <ManagementSearch action="/admin/messages" filterCount={4} hasActiveFilters={Boolean(type || channel || status || automation)} placeholder="Search template, campaign or delivery" query={q} resultLabel={`${templates.length + campaigns.length + deliveries.length} shown`}>
        <select aria-label="Filter communications by record type" className="management-filter-control" defaultValue={type} name="type"><option value="">All records</option><option value="TEMPLATE">Templates</option><option value="CAMPAIGN">Campaigns</option><option value="DELIVERY">Deliveries</option></select>
        <select aria-label="Filter communications by channel" className="management-filter-control" defaultValue={channel} name="channel"><option value="">All channels</option><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select>
        <select aria-label="Filter communications by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="QUEUED">Queued</option><option value="PROCESSING">Processing</option><option value="SENT">Sent</option><option value="DELIVERED">Delivered</option><option value="FAILED">Failed</option><option value="COMPLETED">Completed</option></select>
        <select aria-label="Filter communications by automation" className="management-filter-control" defaultValue={automation} name="automation"><option value="">All automations</option>{AUTOMATION_KINDS.map((kind) => <option key={kind} value={kind}>{automationLabel(kind)}</option>)}</select>
      </ManagementSearch>

      {canManageTemplates ? <SectionCard title="SMS automation templates" description="Optional managed SMS templates for the seven transactional workflows. If an active matching SMS template is missing, the existing transactional message is used as a safe fallback.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Automation</th><th>Exact template code</th><th>Available variables</th></tr></thead>
            <tbody>{SMS_AUTOMATION_TEMPLATE_GUIDE.map((item) => <tr key={item.code}><td><strong>{item.context}</strong></td><td>{item.code}</td><td>{item.variables}</td></tr>)}</tbody>
          </table>
        </div>
      </SectionCard> : null}

      {canManageTemplates ? <SectionCard title="WhatsApp quick templates" description="Optional managed templates for patient, appointment, prescription, order, and wellness click-to-chat actions. When no active matching template exists, Holy Life uses a safe built-in message.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Context</th><th>Exact template code</th><th>Available variables</th></tr></thead>
            <tbody>{QUICK_WHATSAPP_TEMPLATE_GUIDE.map((item) => <tr key={item.code}><td><strong>{item.context}</strong></td><td>{item.code}</td><td>{item.variables}</td></tr>)}</tbody>
          </table>
        </div>
      </SectionCard> : null}

      {canViewTemplates || canManageTemplates ? <SectionCard title="Templates">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Template</th><th>Channel</th><th>Department</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {templates.map((template) => <tr key={template.id}>
                <td><strong>{template.code}</strong><span>{template.name}</span></td>
                <td>{template.channel}</td>
                <td>{template.department ?? "SYSTEM"}</td>
                <td><StatusBadge tone={tone(template.status)}>{template.status}</StatusBadge></td>
                <td>{canManageTemplates ? <details>
                  <summary className="ui-button ui-button-quiet">Edit</summary>
                  <form action={`/api/admin/messages/templates/${template.id}`} className="admin-form-stack messaging-template-edit-form" method="post">
                    <label className="form-field"><span>Name</span><input defaultValue={template.name} maxLength={120} name="name" required /></label>
                    <div className="two-column-grid">
                      <label className="form-field"><span>Channel</span><select defaultValue={template.channel} name="channel"><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label>
                      <label className="form-field"><span>Status</span><select defaultValue={template.status} name="status"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></select></label>
                    </div>
                    <label className="form-field"><span>Department</span><select defaultValue={template.department ?? "SYSTEM"} name="department"><option>HEALTHCARE</option><option>COMMERCE</option><option>LEARNING</option><option>WEBSITE</option><option>SYSTEM</option></select></label>
                    <label className="form-field"><span>Email subject</span><input defaultValue={template.subject ?? ""} maxLength={240} name="subject" /></label>
                    <label className="form-field"><span>Body</span><textarea defaultValue={template.body} maxLength={4000} name="body" required rows={5} /></label>
                    <button className="ui-button ui-button-primary" type="submit">Save template</button>
                  </form>
                </details> : "—"}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {!templates.length ? <p>No template matches this search.</p> : null}
      </SectionCard> : null}

      <SectionCard title="Campaigns">
        <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Campaign</th><th>Channel</th><th>Audience</th><th>Schedule</th><th>Progress</th><th>Status</th><th>Action</th></tr></thead><tbody>{campaigns.map((campaign) => <tr key={campaign.id}><td><strong>{campaign.code}</strong><span>{campaign.name}</span></td><td>{campaign.channel}<span>{campaign.purpose}</span></td><td>{campaign.audience}<span>{campaign.recipientCount} eligible</span></td><td>{campaign.scheduledAt ? campaign.scheduledAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }) : "Immediate"}</td><td>{campaign.deliveredCount} delivered · {campaign.failedCount} failed</td><td><StatusBadge tone={tone(campaign.status)}>{campaign.status}</StatusBadge></td><td>{canCancel && (campaign.status === "QUEUED" || campaign.status === "PROCESSING") ? <form action={`/api/admin/messages/campaigns/${campaign.id}/cancel`} method="post"><button className="ui-button ui-button-quiet" type="submit">Cancel</button></form> : "—"}</td></tr>)}</tbody></table></div>
        {!campaigns.length ? <p>No campaign matches this search.</p> : null}
      </SectionCard>

      {canViewDeliveries || canRetry ? <SectionCard action={canViewDeliveries ? <a className="ui-button ui-button-secondary" href="/api/admin/messages/reports/deliveries.csv">Export delivery report</a> : null} title="Message delivery report">
        <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Recipient</th><th>Channel</th><th>Automation</th><th>Status</th><th>Attempts</th><th>Provider</th><th>Action</th></tr></thead><tbody>{deliveries.map((delivery) => <tr key={delivery.id}><td><strong>{delivery.user?.name ?? "Recipient"}</strong><span>{maskedTarget(delivery.target)}</span></td><td>{delivery.channel}<span>{delivery.purpose}</span></td><td>{automationLabel(delivery.automationKind)}{delivery.referenceType ? <span>{delivery.referenceType}</span> : null}</td><td><StatusBadge tone={tone(delivery.status)}>{delivery.status}</StatusBadge>{delivery.lastError ? <span>{delivery.lastError}</span> : null}</td><td>{delivery.attemptCount}/{delivery.maxAttempts}</td><td>{delivery.providerStatus ?? "—"}</td><td>{delivery.status === "FAILED" && canRetry ? <form action={`/api/admin/messages/deliveries/${delivery.id}/retry`} method="post"><button className="ui-button ui-button-quiet" type="submit">Retry</button></form> : "—"}</td></tr>)}</tbody></table></div>
        {!deliveries.length ? <p>No delivery matches this search.</p> : null}
      </SectionCard> : null}
    </> : <>
      {canSend ? <SectionCard title="Add campaign" description="Send now or schedule a registered recipient, or use All active users for bulk SMS / WhatsApp / email campaigns.">
        <form action="/api/admin/messages/send" className="admin-form-stack" method="post">
          <div className="two-column-grid"><label className="form-field"><span>Campaign name</span><input maxLength={140} name="name" required /></label><label className="form-field"><span>Channel</span><select defaultValue="EMAIL" name="channel"><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label></div>
          <div className="two-column-grid"><label className="form-field"><span>Purpose</span><select defaultValue="SERVICE" name="purpose"><option value="SERVICE">Service / transactional</option><option value="MARKETING">Marketing (explicit opt-in only)</option></select></label><label className="form-field"><span>Department</span><select defaultValue="SYSTEM" name="department"><option>HEALTHCARE</option><option>COMMERCE</option><option>LEARNING</option><option>WEBSITE</option><option>SYSTEM</option></select></label></div>
          <div className="two-column-grid"><label className="form-field"><span>Audience</span><select defaultValue="USER" name="audience"><option value="USER">One active user</option><option value="ALL_ACTIVE">All eligible active users (bulk)</option></select></label><label className="form-field"><span>Registered user email or phone</span><input maxLength={320} name="recipient" placeholder="Required for one-user campaign; SMS accepts 01…, 880…, or +880…" /></label></div>
          <div className="two-column-grid"><label className="form-field"><span>Active template</span><select defaultValue="" name="templateId"><option value="">No template — use message fields below</option>{activeTemplates.map((template) => <option key={template.id} value={template.id}>{template.code} · {template.channel}</option>)}</select></label><label className="form-field"><span>Schedule</span><input name="scheduledAt" type="datetime-local" /></label></div>
          <label className="form-field"><span>Email subject</span><input maxLength={240} name="subject" /></label>
          <label className="form-field"><span>Message body</span><textarea maxLength={4000} name="body" rows={5} /></label>
          <button className="ui-button ui-button-primary" type="submit">Add campaign</button>
        </form>
      </SectionCard> : null}

      {canManageTemplates ? <SectionCard title="Add message template" description="Create Email, SMS, or WhatsApp templates. Use the exact SMS_* automation or WA_* quick-template codes above when managed workflow copy is required.">
        <form action="/api/admin/messages/templates" className="admin-form-stack" method="post">
          <div className="two-column-grid"><label className="form-field"><span>Code</span><input maxLength={80} name="code" placeholder="APPOINTMENT_REMINDER" required /></label><label className="form-field"><span>Name</span><input maxLength={120} name="name" required /></label></div>
          <div className="two-column-grid"><label className="form-field"><span>Channel</span><select defaultValue="EMAIL" name="channel"><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label><label className="form-field"><span>Status</span><select defaultValue="DRAFT" name="status"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option></select></label></div>
          <label className="form-field"><span>Department</span><select defaultValue="SYSTEM" name="department"><option>HEALTHCARE</option><option>COMMERCE</option><option>LEARNING</option><option>WEBSITE</option><option>SYSTEM</option></select></label>
          <label className="form-field"><span>Email subject</span><input maxLength={240} name="subject" /></label>
          <label className="form-field"><span>Body</span><textarea maxLength={4000} name="body" required rows={5} /></label>
          <button className="ui-button ui-button-primary" type="submit">Add template</button>
        </form>
      </SectionCard> : null}
    </>}
  </div>;
}
