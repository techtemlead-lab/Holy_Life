import Link from "next/link";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { hasVerifiedContact } from "@/lib/auth/session";
import { generateCheckoutKey } from "@/lib/commerce/code";
import { formatMoney, lineTotal } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";
import { db } from "@/lib/db";
import { paymentGatewayAvailable } from "@/lib/payments/gateway/config";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireAuthenticatedSession("/checkout");
  const query = await searchParams;

  if (!hasVerifiedContact(session.user)) {
    return (
      <div className="dashboard-page">
        <PageHeader
          title="Verify before checkout"
          description="A verified email or phone protects your account and orders."
        />
        <SectionCard title="Verification required">
          <Link className="ui-button ui-button-primary" href="/verify?returnTo=/checkout">
            Verify contact
          </Link>
        </SectionCard>
      </div>
    );
  }

  const [cart, shipping] = await Promise.all([
    getCart(session.user.id),
    db.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { fee: "asc" }],
    }),
  ]);
  const items = cart?.items ?? [];
  const subtotal = items.reduce(
    (sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity),
    0,
  );
  const canUseOnlineGateway =
    paymentGatewayAvailable() &&
    Boolean(
      session.user.email &&
        session.user.emailVerifiedAt &&
        session.user.phone &&
        session.user.phoneVerifiedAt,
    );

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="Secure checkout"
        title="Delivery and payment"
        description="Stock and final totals are revalidated inside one database transaction. Online payments are independently verified against SSLCOMMERZ before the finance ledger is credited."
        actions={<Link className="ui-button ui-button-secondary" href="/cart">Back to cart</Link>}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      <div className="commerce-checkout-layout">
        <SectionCard title="Checkout details">
          <form action="/api/commerce/checkout" className="panel-form" method="post">
            <input name="checkoutKey" type="hidden" value={generateCheckoutKey(session.user.id)} />
            <div className="form-grid two">
              <label>Recipient name<input name="customerName" required defaultValue={session.user.name} /></label>
              <label>Phone<input name="customerPhone" required defaultValue={session.user.phone ?? ""} /></label>
              <label>Email<input name="customerEmail" type="email" defaultValue={session.user.email ?? ""} /></label>
              <label>City<input name="city" required defaultValue="Dhaka" /></label>
              <label className="span-2">Address line<input name="addressLine1" required placeholder="House, road, village or landmark" /></label>
              <label>Area<input name="area" /></label>
              <label>District<input name="district" /></label>
              <label>Postal code<input name="postalCode" /></label>
              <label>
                Shipping method
                <select name="shippingMethodId" required>
                  {shipping.map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.name} · {formatMoney(method.fee.toString())}
                    </option>
                  ))}
                </select>
              </label>
              <label>Coupon code<input name="couponCode" placeholder="Optional" /></label>
              <label>
                Payment option
                <select name="paymentMethod">
                  <option value="CASH_ON_DELIVERY">Cash on delivery</option>
                  <option value="MANUAL_PAYMENT">Manual payment for verification</option>
                  {canUseOnlineGateway ? (
                    <option value="ONLINE_GATEWAY">Online payment (SSLCOMMERZ)</option>
                  ) : null}
                </select>
              </label>
              <label>
                Manual payment channel
                <select defaultValue="BKASH" name="manualPaymentMethod">
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="ROCKET">Rocket</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label>Payment reference<input name="manualPaymentReference" placeholder="Required when manual payment is selected" /></label>
              <label className="span-2">Order note<textarea name="customerNote" rows={3} /></label>
            </div>
            {!canUseOnlineGateway ? (
              <p className="muted-copy">Online gateway checkout appears after SSLCOMMERZ is enabled and both your email and phone are verified.</p>
            ) : null}
            <button className="ui-button ui-button-primary" disabled={!items.length || !shipping.length} type="submit">
              Place order
            </button>
          </form>
        </SectionCard>
        <aside className="commerce-order-summary">
          <h2>Summary</h2>
          <div><span>Items</span><strong>{items.length}</strong></div>
          <div><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
          <p>Final coupon, tax and shipping totals are calculated on submit.</p>
        </aside>
      </div>
    </div>
  );
}
