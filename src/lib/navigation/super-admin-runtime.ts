import { adminNavigation, superAdminNavigation, type NavigationItem } from "@/config/navigation";
import { configuredNavigation } from "@/lib/navigation/runtime";

export async function configuredSuperAdminNavigation(): Promise<NavigationItem[]> {
  const configuredAdmin = await configuredNavigation("ADMIN_PANEL", adminNavigation);

  return superAdminNavigation.map((item) =>
    item.id === "super-admin-master-operations"
      ? { ...item, children: configuredAdmin }
      : item,
  );
}
