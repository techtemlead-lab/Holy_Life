import { ManagementModeTabs, ManagementSearch, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { hasPermission } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/authorization";
import { messagingConfig } from "@/lib/messaging/config";
import { messagingAdminSnapshot } from "@/lib/messaging/queries";
import { maskedTarget } from "@/lib/messaging/validation";

export const dynamic = "force-dynamic";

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

export default async function AdminMessagesPage({ searchParams }: { searchParams: Promise<{ success?: string; error?: string; q?: string; view?: string }> }) {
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
  const snapshot = await messagingAdminSnapshot({ includeTemplates: canViewTemplates || canManageTemplates, includeDeliveries: canViewDeliveries || canRetry });
  const activeTemplates = snapshot.templates.filter((template) => template.status === "ACTIVE");
  const templates = snapshot.templates.filter((template) => matches(q, template.code, template.name, template.channel, template.department, template.status));
  const campaigns = snapshot.campaigns.filter((campaign) => matches(q, campaign.code, campaign.name, campaign.channel, campaign.purpose, campaign.audience, campaign.status));
  const deliveries = snapshot.deliveries.filter((delivery) => matches(q, delivery.user?.name, delivery.target, delivery.channel, delivery.purpose, delivery.status, delivery.providerStatus));

  return <div className="admin-page management-mode-stack">
    <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Communications" }]} eyebrow="Messaging operations" title="Communications center" />
    {canAdd ? <ManagementModeTabs addLabel="Add campaign / template" baseHref="/admin/messages" dataLabel="Messages" mode={mode} /> : null}
    {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}{query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}
    {mode === "data" ? <>
      <div className="metric-grid"><MetricCard icon="message" label="Provider" value={messagingConfig.mode.toUpperCase()} helper="Current mode" />{canViewDeliveries || canRetry ? <MetricCard icon="activity" label="Queued" value={String(snapshot.queued)} helper="Waiting" tone="warning" /> : null}{canViewDeliveries || canRetry ? <MetricCard icon="bell" label="Failed" value={String(snapshot.failed)} helper="Needs review" tone="warning" /> : null}<MetricCard icon="file" label="Campaigns" value={String(snapshot.campaigns.length)} helper="Recent" /></div>
      <ManagementSearch action="/admin/messages" placeholder="Search template, campaign or delivery" query={q} resultLabel={`${templates.length + campaigns.length + deliveries.length} shown`} />
      {canViewTemplates || canManageTemplates ? <SectionCard title="Templates"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Template</th><th>Channel</th><th>Department</th><th>Status</th><th>Action</th></tr></thead><tbody>{templates.map((template) => <tr key={template.id}><td><strong>{template.code}</strong><span>{template.name}</span></td><td>{template.channel}</td><td>{template.department ?? "SYSTEM"}</td><td><StatusBadge tone={tone(template.status)}>{template.status}</StatusBadge></td><td>{canManageTemplates ? <form action={`/api/admin/messages/templates/${template.id}/status`} method="post"><select defaultValue={template.status} name="status"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></select><button className="ui-button ui-button-quiet" type="submit">Update</button></form> : "—"}</td></tr>)}</tbody></table></div>{!templates.length ? <p>No template matches this search.</p> : null}</SectionCard> : null}
      <SectionCard title="Campaigns"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Campaign</th><th>Channel</th><th>Audience</th><th>Progress</th><th>Status</th><th>Action</th></tr></thead><tbody>{campaigns.map((campaign) => <tr key={campaign.id}><td><strong>{campaign.code}</strong><span>{campaign.name}</span></td><td>{campaign.channel}<span>{campaign.purpose}</span></td><td>{campaign.audience}<span>{campaign.recipientCount} eligible</span></td><td>{campaign.deliveredCount} delivered · {campaign.failedCount} failed</td><td><StatusBadge tone={tone(campaign.status)}>{campaign.status}</StatusBadge></td><td>{canCancel && (campaign.status === "QUEUED" || campaign.status === "PROCESSING") ? <form action={`/api/admin/messages/campaigns/${campaign.id}/cancel`} method="post"><button className="ui-button ui-button-quiet" type="submit">Cancel</button></form> : "—"}</td></tr>)}</tbody></table></div>{!campaigns.length ? <p>No campaign matches this search.</p> : null}</SectionCard>
      {canViewDeliveries || canRetry ? <SectionCard title="Deliveries"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Recipient</th><th>Channel</th><th>Status</th><th>Attempts</th><th>Provider</th><th>Action</th></tr></thead><tbody>{deliveries.map((delivery) => <tr key={delivery.id}><td><strong>{delivery.user?.name ?? "Recipient"}</strong><span>{maskedTarget(delivery.target)}</span></td><td>{delivery.channel}<span>{delivery.purpose}</span></td><td><StatusBadge tone={tone(delivery.status)}>{delivery.status}</StatusBadge>{delivery.lastError ? <span>{delivery.lastError}</span> : null}</td><td>{delivery.attemptCount}/{delivery.maxAttempts}</td><td>{delivery.providerStatus ?? "—"}</td><td>{delivery.status === "FAILED" && canRetry ? <form action={`/api/admin/messages/deliveries/${delivery.id}/retry`} method="post"><button className="ui-button ui-button-quiet" type="submit">Retry</button></form> : "—"}</td></tr>)}</tbody></table></div>{!deliveries.length ? <p>No delivery matches this search.</p> : null}</SectionCard> : null}
    </> : <>
      {canSend ? <SectionCard title="Add campaign"><form action="/api/admin/messages/send" className="admin-form-stack" method="post"><div className="two-column-grid"><label className="form-field"><span>Campaign name</span><input maxLength={140} name="name" required /></label><label className="form-field"><span>Channel</span><select defaultValue="EMAIL" name="channel"><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label></div><div className="two-column-grid"><label className="form-field"><span>Purpose</span><select defaultValue="SERVICE" name="purpose"><option value="SERVICE">Service / transactional</option><option value="MARKETING">Marketing (explicit opt-in only)</option></select></label><label className="form-field"><span>Department</span><select defaultValue="SYSTEM" name="department"><option>HEALTHCARE</option><option>COMMERCE</option><option>LEARNING</option><option>WEBSITE</option><option>SYSTEM</option></select></label></div><div className="two-column-grid"><label className="form-field"><span>Audience</span><select defaultValue="USER" name="audience"><option value="USER">One active user</option><option value="ALL_ACTIVE">All eligible active users</option></select></label><label className="form-field"><span>User email or phone</span><input maxLength={320} name="recipient" placeholder="Required for one-user campaign" /></label></div><div className="two-column-grid"><label className="form-field"><span>Active template</span><select defaultValue="" name="templateId"><option value="">No template — use message fields below</option>{activeTemplates.map((template) => <option key={template.id} value={template.id}>{template.code} · {template.channel}</option>)}</select></label><label className="form-field"><span>Schedule</span><input name="scheduledAt" type="datetime-local" /></label></div><label className="form-field"><span>Email subject</span><input maxLength={240} name="subject" /></label><label className="form-field"><span>Message body</span><textarea maxLength={4000} name="body" rows={5} /></label><button className="ui-button ui-button-primary" type="submit">Add campaign</button></form></SectionCard> : null}
      {canManageTemplates ? <SectionCard title="Add message template"><form action="/api/admin/messages/templates" className="admin-form-stack" method="post"><div className="two-column-grid"><label className="form-field"><span>Code</span><input maxLength={80} name="code" placeholder="APPOINTMENT_REMINDER" required /></label><label className="form-field"><span>Name</span><input maxLength={120} name="name" required /></label></div><div className="two-column-grid"><label className="form-field"><span>Channel</span><select defaultValue="EMAIL" name="channel"><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label><label className="form-field"><span>Status</span><select defaultValue="DRAFT" name="status"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option></select></label></div><label className="form-field"><span>Department</span><select defaultValue="SYSTEM" name="department"><option>HEALTHCARE</option><option>COMMERCE</option><option>LEARNING</option><option>WEBSITE</option><option>SYSTEM</option></select></label><label className="form-field"><span>Email subject</span><input maxLength={240} name="subject" /></label><label className="form-field"><span>Body</span><textarea maxLength={4000} name="body" required rows={5} /></label><button className="ui-button ui-button-primary" type="submit">Add template</button></form></SectionCard> : null}
    </>}
  </div>;
}
