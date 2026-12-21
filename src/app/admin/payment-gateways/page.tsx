import { redirect } from "next/navigation";
import { PaymentGatewaysWorkspace } from "@/components/payments/payment-gateways-workspace";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireAdminSession } from "@/lib/auth/authorization";
import { resolvePaymentGatewayManagerAccess } from "@/lib/payments/gateway/access";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";

export const dynamic = "force-dynamic";

export default async function AdminPaymentGatewaysPage() {
  const session = await requireAdminSession("/admin/payment-gateways");
  const access = await resolvePaymentGatewayManagerAccess(session.user);
  if (!access) {
    redirect("/admin");
  }

  const items = await listGatewayRecords(access.vaultScope);

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Payment gateways" }]}
        description="Manage encrypted API keys and webhook URLs for online payment providers."
        title="Payment gateways"
      />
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
