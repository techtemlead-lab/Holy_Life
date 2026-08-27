import { AdminProductList } from "@/components/commerce/admin-product-list";
import { requirePermission } from "@/lib/auth/authorization";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string }>;
}) {
  await requirePermission("commerce.catalog.product.view", "/admin/commerce/products");
  const query = await searchParams;
  return <AdminProductList error={query.error} success={query.success} query={query.q ?? ""} />;
}
