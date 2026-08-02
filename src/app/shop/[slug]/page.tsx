/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { formatMoney } from "@/lib/commerce/money";
import { getStoreProduct } from "@/lib/commerce/queries";
import { availableStock } from "@/lib/commerce/stock";
export const dynamic = "force-dynamic";
export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  const { slug } = await params; const query = await searchParams; const product = await getStoreProduct(slug); if (!product) notFound(); const primary = product.images[0];
  return <PublicShell><section className="public-container commerce-product-detail"><div className="commerce-detail-media">{primary?<img alt={primary.altText||product.name} src={primary.url}/>:<span>HOLY LIFE</span>}</div><div className="commerce-detail-copy"><Link className="commerce-back-link" href="/shop">← Back to shop</Link><span className="commerce-kicker">{product.category.name}{product.brand?` · ${product.brand.name}`:""}</span><h1>{product.name}</h1><p>{product.description||product.shortDescription}</p>{query.error?<div className="form-alert error">{query.error}</div>:null}{query.success?<div className="form-alert success">{query.success}</div>:null}
    <form action="/api/commerce/cart/add" className="commerce-add-form" method="post"><input name="returnSlug" type="hidden" value={product.slug}/><label>Product option<select name="variantId" required>{product.variants.map((variant)=><option disabled={availableStock(variant.stockOnHand,variant.reservedStock)<=0} key={variant.id} value={variant.id}>{variant.name} · {formatMoney(variant.price.toString())} · {availableStock(variant.stockOnHand,variant.reservedStock)} available</option>)}</select></label><label>Quantity<input max="100" min="1" name="quantity" type="number" defaultValue="1"/></label><button className="public-primary-button" disabled={!product.variants.some((variant)=>availableStock(variant.stockOnHand,variant.reservedStock)>0)} type="submit">Add to cart</button></form>
    <div className="commerce-trust-list"><span>✓ Account-based secure checkout</span><span>✓ Stock verified during checkout</span><span>✓ Order price captured permanently</span></div></div></section>
    <section className="public-container commerce-review-section"><h2>Customer reviews</h2>{product.reviews.length?product.reviews.map((review)=><article key={review.id}><strong>{"★".repeat(review.rating)} · {review.user.name}</strong><h3>{review.title}</h3><p>{review.body}</p></article>):<p>No published reviews yet.</p>}</section></PublicShell>;
}
