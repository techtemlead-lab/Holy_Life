import {
  adminNavigation,
  superAdminOperationalNavigation,
  superAdminOwnerBottomNavigation,
  superAdminOwnerTopNavigation,
  type NavigationItem,
} from "@/config/navigation";
import { configuredNavigation } from "@/lib/navigation/runtime";

export async function configuredSuperAdminNavigation(): Promise<NavigationItem[]> {
  const configuredAdmin = await configuredNavigation("ADMIN_PANEL", adminNavigation);

  return [
    ...superAdminOwnerTopNavigation,
    ...superAdminOperationalNavigation(configuredAdmin),
    ...superAdminOwnerBottomNavigation,
  ];
}
