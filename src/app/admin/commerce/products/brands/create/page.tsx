import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePermission("commerce.catalog.category.manage", "/admin/commerce/products/brands/create");
  const query = await searchParams;

  return (
    <div className="admin-page">
      <PageHeader eyebrow="Catalog add" title="Add brand" />
      <ManagementModeTabs
        addHref="/admin/commerce/products/brands/create"
        addLabel="Add brand"
        baseHref="/admin/commerce/products/brands"
        dataLabel="Brands"
        mode="add"
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      <SectionCard title="Brand information">
        <form action="/api/admin/commerce/brands" className="panel-form" encType="multipart/form-data" method="post">
          <div className="form-grid two">
            <label>Name (English)<input maxLength={100} name="name" required /></label>
            <label>নাম (বাংলা)<input maxLength={100} name="nameBn" /></label>
            <label>Slug<input maxLength={100} name="slug" placeholder="optional" /></label>
            <label className="span-2">Logo URL<input maxLength={2000} name="logoUrl" placeholder="https://..." type="text" /></label><label className="span-2">Upload logo/photo<input accept="image/jpeg,image/png,image/webp" name="logoFile" type="file" /><small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small></label>
            <label className="span-2">Description (English)<textarea maxLength={500} name="description" rows={2} /></label>
            <label className="span-2">বিবরণ (বাংলা)<textarea maxLength={500} name="descriptionBn" rows={2} /></label>
          </div>
          <button className="ui-button ui-button-primary" type="submit">Add brand</button>
        </form>
      </SectionCard>
    </div>
  );
}
