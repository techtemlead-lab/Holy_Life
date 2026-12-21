import { hasPermission, isAdminUser, type AuthenticatedUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { GatewayScope } from "@/lib/payments/gateway/vault";

export type PaymentGatewayManagerAccess =
  | {
      scope: "platform";
      vaultScope: GatewayScope;
      canWrite: boolean;
      label: string;
    }
  | {
      scope: "doctor";
      vaultScope: GatewayScope;
      doctorProfileId: string;
      doctorName: string;
      doctorSlug: string;
      canWrite: boolean;
      label: string;
    };

export async function resolvePaymentGatewayManagerAccess(
  user: AuthenticatedUser | null | undefined,
): Promise<PaymentGatewayManagerAccess | null> {
  if (!user || !isAdminUser(user)) return null;

  const canManagePlatform =
    user.isSuperAdmin ||
    hasPermission(user, "system.finance.gateway.manage") ||
    hasPermission(user, "system.settings.setting.manage");
  const canViewPlatform = canManagePlatform || hasPermission(user, "system.finance.gateway.view");

  if (canViewPlatform) {
    return {
      scope: "platform",
      vaultScope: { scope: "platform" },
      canWrite: canManagePlatform,
      label: "Platform Billing & Shop",
    };
  }

  const doctor = await db.doctorProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, name: true, slug: true, status: true },
  });

  if (doctor && doctor.status === "ACTIVE") {
    return {
      scope: "doctor",
      vaultScope: {
        scope: "doctor",
        doctorProfileId: doctor.id,
        doctorSlug: doctor.slug,
      },
      doctorProfileId: doctor.id,
      doctorName: doctor.name,
      doctorSlug: doctor.slug,
      canWrite: true,
      label: doctor.name,
    };
  }

  return null;
}
