import { MessagingProviderPanel } from "@/components/super-admin/messaging-provider-panel";
import { ButtonLink, PageHeader } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getPublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";

export const dynamic = "force-dynamic";

export default async function SuperAdminSettingsPage() {
  await requireSuperAdminSession("/super-admin/settings");
  const messagingProviders = await getPublicMessagingProviderSettings();

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/super-admin/sms-gateway" icon="message" variant="secondary">
              SMS gateway
            </ButtonLink>
            <ButtonLink href="/super-admin/payment-gateways" icon="shield" variant="secondary">
              Payment gateways
            </ButtonLink>
            <ButtonLink href="/admin/website/settings" icon="globe" variant="secondary">
              Theme &amp; brand
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Email (SMTP)" },
        ]}
        description="Follow 3 simple steps below to connect your Gmail and App Password. You do not need to edit .env unless you prefer server-side setup."
        eyebrow="Email setup guide"
        title="Email & Notifications"
      />

      <MessagingProviderPanel focus="email" initial={messagingProviders} />
    </div>
  );
}
