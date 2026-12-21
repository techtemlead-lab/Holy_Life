import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

export type LowStockAlertItem = {
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  stockOnHand: number;
  lowStockAt: number;
};

export async function notifyLowStockVariants(items: LowStockAlertItem[]): Promise<void> {
  const alerts = items.filter((item) => item.stockOnHand <= item.lowStockAt);
  if (alerts.length === 0) return;

  try {
    const recipients = await db.user.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { isSuperAdmin: true },
          {
            roles: {
              some: {
                role: {
                  status: "ACTIVE",
                  permissions: {
                    some: {
                      allowed: true,
                      permission: {
                        key: { in: ["commerce.inventory.stock.view", "commerce.inventory.stock.update"] },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
      select: { id: true },
      take: 30,
    });
    if (recipients.length === 0) return;

    const today = new Date().toISOString().slice(0, 10);
    for (const item of alerts) {
      const isOut = item.stockOnHand <= 0;
      for (const recipient of recipients) {
        await createDashboardNotification({
          userId: recipient.id,
          dedupeKey: `low-stock:${item.variantId}:${isOut ? "out" : "low"}:${today}`,
          kind: isOut ? "ACTION" : "WARNING",
          department: "COMMERCE",
          title: isOut ? "Out of stock alert" : "Low stock alert",
          message: `${item.productName} (${item.variantName} · ${item.sku}) has ${item.stockOnHand} left (threshold: ${item.lowStockAt}).`,
          href: isOut
            ? "/admin/commerce/products/inventory?stock=OUT"
            : "/admin/commerce/products/inventory?stock=LOW",
        });
      }
    }
  } catch (error) {
    // Low-stock notifications are supplemental and must never fail checkout or stock adjustments.
    console.error("Low stock alert notification failed", error);
  }
}
