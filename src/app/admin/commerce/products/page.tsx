import { AdminProductList } from "@/components/commerce/admin-product-list";
import { requirePermission } from "@/lib/auth/authorization";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    status?: string;
    categoryId?: string;
    brandId?: string;
    stock?: string;
    page?: string;
  }>;
}) {
  await requirePermission("commerce.catalog.product.view", "/admin/commerce/products");
  const query = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  return (
    <AdminProductList
      brandId={query.brandId ?? ""}
      categoryId={query.categoryId ?? ""}
      error={query.error}
      page={pageNum}
      query={query.q ?? ""}
      status={query.status ?? ""}
      stock={query.stock ?? ""}
      success={query.success}
    />
  );
}
