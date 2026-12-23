import { ManualPaymentAccountsCard } from "@/components/payments/manual-payment-accounts-card";
import { PaymentGatewaysWorkspace } from "@/components/payments/payment-gateways-workspace";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";

export const dynamic = "force-dynamic";

export default async function SuperAdminPaymentGatewaysPage() {
  await requireSuperAdminSession("/super-admin/payment-gateways");
  const [items, manualAccounts] = await Promise.all([
    listGatewayRecords({ scope: "platform" }),
    getManualPaymentAccounts(),
  ]);

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Payment gateways" }]}
        description="Manage platform-wide SSLCommerz, bKash, Nagad, aamarPay, ShurjoPay, EPS, UddoktaPay & Stripe API keys, webhooks, and manual bKash/Nagad/Rocket receiving numbers."
        title="Payment gateways"
      />
      <ManualPaymentAccountsCard canWrite={true} initialConfig={manualAccounts} />
      <PaymentGatewaysWorkspace
        canWrite={true}
        initialItems={items}
        scope="platform"
        scopeLabel="Platform Billing & Shop"
      />
    </div>
  );
}
