import { PaymentGatewaysWorkspace } from "@/components/payments/payment-gateways-workspace";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";

export const dynamic = "force-dynamic";

export default async function SuperAdminPaymentGatewaysPage() {
  await requireSuperAdminSession("/super-admin/payment-gateways");
  const items = await listGatewayRecords({ scope: "platform" });

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Payment gateways" }]}
        description="Manage platform-wide SSLCommerz, bKash, Nagad, aamarPay, ShurjoPay, EPS, UddoktaPay & Stripe API keys and webhooks."
        title="Payment gateways"
      />
      <PaymentGatewaysWorkspace
        canWrite={true}
        initialItems={items}
        scope="platform"
        scopeLabel="Platform Billing & Shop"
      />
    </div>
  );
}
