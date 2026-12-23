import { redirect } from "next/navigation";
import { ManualPaymentAccountsCard } from "@/components/payments/manual-payment-accounts-card";
import { PaymentGatewaysWorkspace } from "@/components/payments/payment-gateways-workspace";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireAdminSession } from "@/lib/auth/authorization";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { resolvePaymentGatewayManagerAccess } from "@/lib/payments/gateway/access";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";

export const dynamic = "force-dynamic";

export default async function AdminPaymentGatewaysPage() {
  const session = await requireAdminSession("/admin/payment-gateways");
  const access = await resolvePaymentGatewayManagerAccess(session.user);
  if (!access) {
    redirect("/admin");
  }

  const [items, manualAccounts] = await Promise.all([
    listGatewayRecords(access.vaultScope),
    getManualPaymentAccounts(),
  ]);

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Payment gateways" }]}
        description="Manage encrypted API keys, webhook URLs, and manual bKash / Nagad / Rocket receiving numbers."
        title="Payment gateways"
      />
      {access.scope === "platform" ? (
        <ManualPaymentAccountsCard canWrite={access.canWrite} initialConfig={manualAccounts} />
      ) : null}
      <PaymentGatewaysWorkspace
        canWrite={access.canWrite}
        doctorSlug={access.scope === "doctor" ? access.doctorSlug : undefined}
        initialItems={items}
        scope={access.scope}
        scopeLabel={access.label}
      />
    </div>
  );
}
