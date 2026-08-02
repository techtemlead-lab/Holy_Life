import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/commerce/product-card";
import { PublicShell } from "@/components/layout/public-shell";
import { db } from "@/lib/db";
import { listStoreProducts } from "@/lib/commerce/queries";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Healthy Shop | Holy Life", description: "Shop trusted wellness, nutrition and health-support products." };
export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const query = await searchParams;
  const [products, categories] = await Promise.all([listStoreProducts({ category: query.category, q: query.q }), db.productCategory.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] })]);
  return <PublicShell><section className="commerce-hero"><div className="public-container"><span className="commerce-eyebrow">Holy Life Shop</span><h1>Better choices for healthier living.</h1><p>Transparent pricing, controlled inventory and secure account-based checkout.</p><div className="commerce-hero-actions"><Link className="public-primary-button" href="/cart">View cart</Link><Link className="public-login-link" href="/dashboard/shopping/orders">My orders</Link></div></div></section>
    <section className="public-container commerce-store-section"><form className="commerce-filter-bar" method="get"><input aria-label="Search products" name="q" placeholder="Search product or SKU" defaultValue={query.q ?? ""}/><select aria-label="Category" name="category" defaultValue={query.category ?? ""}><option value="">All categories</option>{categories.map((item)=><option key={item.id} value={item.slug}>{item.name}</option>)}</select><button className="public-primary-button" type="submit">Search</button></form>
      <div className="commerce-section-heading"><div><span>Catalog</span><h2>{products.length} product{products.length===1?"":"s"}</h2></div><Link href="/cart">Cart →</Link></div>
      {products.length ? <div className="commerce-product-grid">{products.map((product)=><ProductCard key={product.id} product={product}/>)}</div> : <div className="commerce-empty-public"><h2>No matching products</h2><p>Try another search or category.</p><Link className="public-primary-button" href="/shop">Reset filters</Link></div>}
    </section></PublicShell>;
}
