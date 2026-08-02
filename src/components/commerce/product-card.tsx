/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { formatMoney } from "@/lib/commerce/money";
import { availableStock } from "@/lib/commerce/stock";

type StoreProduct = {
  id: string; slug: string; name: string; shortDescription: string | null;
  category: { name: string }; brand: { name: string } | null;
  images: Array<{ url: string; altText: string | null }>;
  variants: Array<{ id: string; name: string; price: { toString(): string }; compareAtPrice: { toString(): string } | null; stockOnHand: number; reservedStock: number }>;
  reviews: Array<{ rating: number }>;
};

export function ProductCard({ product }: { product: StoreProduct }) {
  const variant = product.variants[0];
  if (!variant) return null;
  const image = product.images[0];
  const average = product.reviews.length ? product.reviews.reduce((sum, item) => sum + item.rating, 0) / product.reviews.length : 0;
  const stock = availableStock(variant.stockOnHand, variant.reservedStock);
  return (
    <article className="commerce-product-card">
      <Link className="commerce-product-media" href={`/shop/${product.slug}`}>
        {image ? <img alt={image.altText || product.name} src={image.url} /> : <span>HL</span>}
        {stock <= 0 ? <em>Out of stock</em> : null}
      </Link>
      <div className="commerce-product-copy">
        <span className="commerce-kicker">{product.category.name}{product.brand ? ` · ${product.brand.name}` : ""}</span>
        <h2><Link href={`/shop/${product.slug}`}>{product.name}</Link></h2>
        <p>{product.shortDescription || "Trusted wellness product from Holy Life."}</p>
        <div className="commerce-rating" aria-label={`${average.toFixed(1)} out of 5`}>{average ? `★ ${average.toFixed(1)} (${product.reviews.length})` : "New product"}</div>
        <div className="commerce-price-row">
          <strong>{formatMoney(variant.price.toString())}</strong>
          {variant.compareAtPrice ? <del>{formatMoney(variant.compareAtPrice.toString())}</del> : null}
        </div>
        <Link className="public-primary-button" href={`/shop/${product.slug}`}>View product</Link>
      </div>
    </article>
  );
}
