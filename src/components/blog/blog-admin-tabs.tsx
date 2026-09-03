import { TabBar } from "@/components/ui/panel-ui";

export function BlogAdminTabs({
  active,
  canCreate = true,
  canManageTaxonomy = true,
}: {
  active: "posts" | "create" | "categories" | "tags";
  canCreate?: boolean;
  canManageTaxonomy?: boolean;
}) {
  const items = [
    { label: "Posts", href: "/admin/blog", active: active === "posts" },
    ...(canCreate ? [{ label: "Add post", href: "/admin/blog/create", active: active === "create" }] : []),
    ...(canManageTaxonomy
      ? [
          { label: "Categories", href: "/admin/blog/categories", active: active === "categories" },
          { label: "Tags", href: "/admin/blog/tags", active: active === "tags" },
        ]
      : []),
  ];
  return <TabBar ariaLabel="Blog management" items={items} />;
}
