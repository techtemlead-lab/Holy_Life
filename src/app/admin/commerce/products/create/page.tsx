import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CommercePageHero } from "@/components/commerce/commerce-ui";
import { ProductCreateStudio } from "@/components/commerce/product-create-studio";
import { PageHeader } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requirePermission("commerce.catalog.product.create", "/admin/commerce/products/create");
  const canManageTaxonomy = hasPermission(session.user, "commerce.catalog.category.manage");
  const query = await searchParams;
  const [categories, brands] = await Promise.all([
    db.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, nameBn: true },
    }),
    db.productBrand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameBn: true },
    }),
  ]);

  return (
    <div className="admin-page space-y-5 pb-10">
      <CommercePageHero>
        <PageHeader
          actions={
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/commerce/products"
            >
              <ArrowLeft className="size-3.5" />
              Back to products
            </Link>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/commerce/products" },
            { label: "Create product" },
          ]}
          description="Create a storefront product with live shop preview, bilingual copy, drag-and-drop photo, pricing, SKU, and opening stock."
          eyebrow="Catalog studio"
          title="Create product"
        />
      </CommercePageHero>

      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      <ProductCreateStudio brands={brands} canManageTaxonomy={canManageTaxonomy} categories={categories} />
    </div>
  );
}
