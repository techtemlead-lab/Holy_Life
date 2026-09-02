import { TabBar } from "@/components/ui/panel-ui";

export function BlogAdminTabs({
  active,
}: {
  active: "posts" | "create" | "categories" | "tags";
}) {
  return (
    <TabBar
      ariaLabel="Blog management"
      items={[
        { label: "Posts", href: "/admin/website/blog", active: active === "posts" },
        { label: "Add post", href: "/admin/website/blog/create", active: active === "create" },
        { label: "Categories", href: "/admin/website/blog/categories", active: active === "categories" },
        { label: "Tags", href: "/admin/website/blog/tags", active: active === "tags" },
      ]}
    />
  );
}
