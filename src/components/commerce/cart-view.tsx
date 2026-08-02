/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { formatMoney, lineTotal } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";

export async function CartView({ userId, error, success }: { userId: string; error?: string; success?: string }) {
  const cart = await getCart(userId);
  const items = cart?.items ?? [];
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity), 0);
  return (
    <div className="dashboard-page commerce-dashboard-page">
      <PageHeader eyebrow="Healthy shopping" title="Your cart" description="Review quantity, stock and price before checkout." actions={<Link className="ui-button ui-button-secondary" href="/shop">Continue shopping</Link>} />
      {error ? <div className="form-alert error">{error}</div> : null}{success ? <div className="form-alert success">{success}</div> : null}
      {items.length === 0 ? <SectionCard title="Cart"><EmptyState icon="cart" title="Your cart is empty" description="Add products from the Holy Life shop." action={<Link className="ui-button ui-button-primary" href="/shop">Browse products</Link>} /></SectionCard> : (
        <div className="commerce-cart-layout">
          <SectionCard title="Cart items" description={`${items.length} product option${items.length === 1 ? "" : "s"}`}>
            <div className="commerce-cart-items">{items.map((item) => {
              const image = item.variant.product.images[0];
              return <article className="commerce-cart-item" key={item.id}>
                <div className="commerce-cart-image">{image ? <img alt={item.variant.product.name} src={image.url} /> : <span>HL</span>}</div>
                <div><h3>{item.variant.product.name}</h3><p>{item.variant.name} · {item.variant.sku}</p><strong>{formatMoney(item.variant.price.toString())}</strong></div>
                <form action="/api/commerce/cart/update" method="post" className="commerce-quantity-form">
                  <input name="itemId" type="hidden" value={item.id} /><label>Quantity<input max="100" min="0" name="quantity" type="number" defaultValue={item.quantity} /></label><button className="ui-button ui-button-secondary" type="submit">Update</button>
                </form>
                <strong>{formatMoney(lineTotal(item.variant.price.toString(), item.quantity))}</strong>
              </article>;
            })}</div>
          </SectionCard>
          <aside className="commerce-order-summary"><h2>Order summary</h2><div><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div><p>Coupon, delivery and tax are calculated at checkout.</p><Link className="ui-button ui-button-primary" href="/checkout">Proceed to checkout</Link></aside>
        </div>
      )}
    </div>
  );
}
