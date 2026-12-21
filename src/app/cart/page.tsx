import Link from "next/link";
import { CartView } from "@/components/commerce/cart-view";
import { PublicShell } from "@/components/layout/public-shell";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { getCurrentSession } from "@/lib/auth/session";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [session, query, { locale }] = await Promise.all([
    getCurrentSession(),
    searchParams,
    getUiPreferences(),
  ]);

  if (!session) {
    return (
      <PublicShell>
        <div className="public-container commerce-public-account-page">
          <div className="dashboard-page commerce-dashboard-page">
            <PageHeader
              eyebrow={uiText(locale, "cart.eyebrow")}
              title={uiText(locale, "cart.title")}
              description={uiText(locale, "cart.description")}
              actions={
                <Link className="ui-button ui-button-secondary" href="/shop">
                  {uiText(locale, "cart.continueShopping")}
                </Link>
              }
            />
            <SectionCard title={uiText(locale, "cart.section")}>
              <EmptyState
                icon="cart"
                title={uiText(locale, "cart.emptyTitle")}
                description={
                  locale === "bn"
                    ? "শপ থেকে পণ্য ঘুরে দেখুন অথবা আপনার সেভ করা কার্ট দেখতে সাইন ইন করুন।"
                    : "Browse the shop to explore wellness products, or sign in to view your saved cart."
                }
                action={
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link className="ui-button ui-button-primary" href="/shop">
                      {uiText(locale, "cart.browseProducts")}
                    </Link>
                    <Link className="ui-button ui-button-secondary" href="/login?returnTo=/cart">
                      {locale === "bn"
                        ? "সেভ করা কার্ট দেখতে সাইন ইন করুন"
                        : "Sign in to view saved cart"}
                    </Link>
                  </div>
                }
              />
            </SectionCard>
          </div>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <div className="public-container commerce-public-account-page">
        <CartView userId={session.user.id} error={query.error} success={query.success} />
      </div>
    </PublicShell>
  );
}
