/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { ButtonLink, EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { listSavedDashboardItems } from "@/lib/dashboard/queries";
import { titleCaseStatus } from "@/lib/dashboard/status";

export const dynamic = "force-dynamic";

export default async function SavedItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const query = await searchParams;
  const session = await requireAuthenticatedSession("/dashboard/saved");
  const items = await listSavedDashboardItems(session.user.id);
  const doctorCount = items.filter((item) => item.itemType === "DOCTOR").length;
  const productCount = items.filter((item) => item.itemType === "PRODUCT").length;
  const courseCount = items.filter((item) => item.itemType === "COURSE").length;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Saved items" }]}
        eyebrow="Personal collection"
        title="Saved items"
        description="Keep doctors, products, and courses together for faster access later."
        actions={<ButtonLink href="/our-expertise" icon="doctor" variant="secondary">Browse doctors</ButtonLink>}
      />
      <MemberStatStrip
        ariaLabel="Saved items summary"
        items={[
          { label: "Total saved", value: String(items.length), helper: "Across all sections", icon: "heart", tone: "neutral" },
          { label: "Doctors", value: String(doctorCount), helper: "Saved specialists", icon: "doctor", tone: "health", href: "/our-expertise" },
          { label: "Products", value: String(productCount), helper: "Wellness shop", icon: "shop", tone: "commerce", href: "/shop" },
          { label: "Courses", value: String(courseCount), helper: "Academy picks", icon: "learning", tone: "learning", href: "/courses" },
        ]}
      />
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      <SectionCard title="Your saved collection" description={`${items.length} saved item${items.length === 1 ? "" : "s"}.`}>
        {items.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-secondary/15 transition hover:border-emerald-700/30 hover:shadow-sm"
                key={item.id}
              >
                <Link
                  className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-secondary/40 text-sm font-bold text-muted-foreground"
                  href={item.href}
                >
                  {item.imageUrl ? <img alt="" className="h-full w-full object-cover" src={item.imageUrl} /> : <span>HL</span>}
                </Link>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <StatusBadge tone="info">{titleCaseStatus(item.itemType)}</StatusBadge>
                  <h2 className="text-base font-bold leading-snug text-foreground">
                    <Link className="transition hover:text-[#0d9488]" href={item.href}>{item.title}</Link>
                  </h2>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    <Link className="ui-button ui-button-primary" href={item.href}>Open</Link>
                    <form action="/api/dashboard/saved/toggle" method="post">
                      <input name="itemType" type="hidden" value={item.itemType} />
                      <input name="referenceId" type="hidden" value={item.referenceId} />
                      <input name="returnTo" type="hidden" value="/dashboard/saved" />
                      <button className="ui-button ui-button-secondary" type="submit">Remove</button>
                    </form>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            action={<ButtonLink href="/courses" variant="secondary">Explore courses</ButtonLink>}
            description="Use Save for later on a doctor, product, or course page."
            icon="heart"
            title="Nothing saved yet"
          />
        )}
      </SectionCard>
    </div>
  );
}
