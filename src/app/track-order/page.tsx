import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { OrderTracker } from "@/components/commerce/order-tracker";
import { getCurrentSession } from "@/lib/auth/session";
import {
  listRecentUserOrdersForTracking,
  lookupOrderTracking,
} from "@/lib/commerce/queries";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Order",
  description:
    "Track your Holy Life medicine and wellness product orders with live status and courier updates.",
};

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; phone?: string }>;
}) {
  const [params, { locale }, session] = await Promise.all([
    searchParams,
    getUiPreferences(),
    getCurrentSession(),
  ]);

  const rawCode = (params.code ?? "").trim();
  const rawPhone = (params.phone ?? "").trim();

  const [initialResult, recentOrderRows] = await Promise.all([
    rawCode
      ? lookupOrderTracking({
          code: rawCode,
          phone: rawPhone || null,
          authenticatedUserId: session?.user.id ?? null,
        })
      : Promise.resolve(null),
    session ? listRecentUserOrdersForTracking(session.user.id) : Promise.resolve([]),
  ]);

  const recentOrders = recentOrderRows.map((item) => ({
    id: item.id,
    code: item.code,
    status: item.status,
    paymentStatus: item.paymentStatus,
    grandTotal: item.grandTotal.toString(),
    currency: item.currency,
    courierName: item.courierName,
    trackingNumber: item.trackingNumber,
    createdAt: item.createdAt.toISOString(),
    itemCount: item._count.items,
  }));

  return (
    <PublicShell>
      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <OrderTracker
          initialCode={rawCode}
          initialPhone={rawPhone}
          initialResult={initialResult}
          isBn={locale === "bn"}
          recentOrders={recentOrders}
          signedIn={Boolean(session)}
        />
      </section>
    </PublicShell>
  );
}
