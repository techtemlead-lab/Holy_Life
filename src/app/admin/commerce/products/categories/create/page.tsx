import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePermission("commerce.catalog.category.manage", "/admin/commerce/products/categories/create");
  const query = await searchParams;

  return (
    <div className="admin-page">
      <PageHeader eyebrow="Catalog add" title="Add category" />
      <ManagementModeTabs
        addHref="/admin/commerce/products/categories/create"
        addLabel="Add category"
        baseHref="/admin/commerce/products/categories"
        dataLabel="Categories"
        mode="add"
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      <SectionCard title="Category information">
        <form action="/api/admin/commerce/categories" className="panel-form" encType="multipart/form-data" method="post">
          <div className="form-grid two">
            <label>Name (English)<input maxLength={100} name="name" required /></label>
            <label>নাম (বাংলা)<input maxLength={100} name="nameBn" /></label>
            <label>Slug<input maxLength={100} name="slug" placeholder="optional" /></label>
            <label>Display order<input defaultValue="100" min="0" name="displayOrder" type="number" /></label>
            <label className="span-2">Description (English)<textarea maxLength={500} name="description" rows={2} /></label>
            <label className="span-2">বিবরণ (বাংলা)<textarea maxLength={500} name="descriptionBn" rows={2} /></label>
            <label className="span-2">Category image URL<input maxLength={2000} name="imageUrl" placeholder="https://..." type="text" /></label>
            <label className="span-2">Upload category photo<input accept="image/jpeg,image/png,image/webp" name="imageFile" type="file" /><small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small></label>
          </div>
          <button className="ui-button ui-button-primary" type="submit">Add category</button>
        </form>
      </SectionCard>
    </div>
  );
}
