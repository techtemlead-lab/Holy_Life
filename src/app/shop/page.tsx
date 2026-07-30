import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";

const products = [
  { title: "Digital blood pressure monitor", category: "Monitoring", price: "৳3,850", badge: "Popular", art: "BP" },
  { title: "Wellness starter pack", category: "Daily wellness", price: "৳1,250", badge: "Bundle", art: "WS" },
  { title: "Smart body weight scale", category: "Fitness", price: "৳2,950", badge: "New", art: "SC" },
  { title: "Insulated hydration bottle", category: "Lifestyle", price: "৳980", badge: "In stock", art: "HB" },
];

export default function ShopPage() {
  return (
    <PublicShell>
      <section className="public-page-hero public-page-hero-commerce">
        <div className="public-container public-page-hero-grid">
          <div><span className="public-eyebrow">Holy Life shop</span><h1>Selected products for practical wellness routines.</h1><p>Browse clearly, place an order, and track status from the same account used for appointments and courses.</p></div>
          <div className="public-page-hero-note"><Icon name="package" size={24} /><div><strong>Simple order tracking</strong><span>Order history, payment status, and delivery updates stay grouped in your dashboard.</span></div></div>
        </div>
      </section>

      <section className="public-section public-section-compact">
        <div className="public-container">
          <div className="public-filter-row"><div><strong>Featured products</strong><span>Phase 1 design catalog</span></div><div className="public-shop-search"><Icon name="search" size={17} /><input placeholder="Search products" /></div></div>
          <div className="product-card-grid">
            {products.map((product, index) => (
              <article className="product-card" key={product.title}>
                <div className={`product-card-art product-art-${index + 1}`}><span>{product.badge}</span><strong>{product.art}</strong></div>
                <div className="product-card-body"><span>{product.category}</span><h2>{product.title}</h2><div><strong>{product.price}</strong><button type="button" aria-label={`Add ${product.title} to cart`}><Icon name="cart" size={18} /></button></div></div>
              </article>
            ))}
          </div>
          <div className="public-shop-cta"><div><strong>Track all purchases in one place</strong><span>Your orders, payment status, and refund requests stay grouped inside Shopping.</span></div><Link href="/dashboard/shopping/orders">Open my orders <Icon name="arrow-right" size={17} /></Link></div>
        </div>
      </section>
    </PublicShell>
  );
}
