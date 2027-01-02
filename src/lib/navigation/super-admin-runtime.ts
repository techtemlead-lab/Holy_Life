import {
  superAdminNavigation,
  type NavigationItem,
} from "@/config/navigation";

export async function configuredSuperAdminNavigation(): Promise<NavigationItem[]> {
  return superAdminNavigation;
}
