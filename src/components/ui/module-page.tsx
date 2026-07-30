import { ButtonLink, EmptyState, PageHeader, SectionCard, TabBar } from "@/components/ui/panel-ui";

type ModulePageProps = {
  title: string;
  description: string;
  breadcrumbs: Array<{ label: string; href?: string }>;
  baseHref: string;
  activePath: string;
  tabs: Array<{ label: string; href: string }>;
  actionLabel?: string;
  actionHref?: string;
  emptyTitle?: string;
  emptyDescription?: string;
};

export function ModulePage({
  title,
  description,
  breadcrumbs,
  baseHref,
  activePath,
  tabs,
  actionLabel = "Create new",
  actionHref = `${baseHref}/create`,
  emptyTitle = "No live records in Phase 1",
  emptyDescription = "The layout, navigation, responsive states, and reusable UI system are ready. Business CRUD and workflows are scheduled for their implementation phase.",
}: ModulePageProps) {
  const normalizedPath = activePath.replace(/\/$/, "");

  return (
    <>
      <PageHeader
        breadcrumbs={breadcrumbs}
        description={description}
        title={title}
        actions={<ButtonLink href={actionHref} icon="arrow-right">{actionLabel}</ButtonLink>}
      />

      {tabs.length > 1 ? (
        <TabBar
          items={tabs.map((tab, index) => ({
            ...tab,
            active:
              normalizedPath === tab.href ||
              (index === 0 && normalizedPath === baseHref) ||
              normalizedPath.startsWith(`${tab.href}/`),
          }))}
        />
      ) : null}

      <section className="filter-panel" aria-label="Filters">
        <div className="filter-search-field">
          <span aria-hidden="true">⌕</span>
          <input aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}`} />
        </div>
        <select aria-label="Status filter" defaultValue="all">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="archived">Archived</option>
        </select>
        <select aria-label="Date filter" defaultValue="30-days">
          <option value="30-days">Last 30 days</option>
          <option value="7-days">Last 7 days</option>
          <option value="today">Today</option>
        </select>
        <button className="ui-button ui-button-secondary" type="button">Reset</button>
      </section>

      <SectionCard
        title={title}
        description="This page demonstrates the approved section, subsection, tab, filter, and data-area pattern."
      >
        <EmptyState
          action={<ButtonLink href={actionHref} variant="secondary">{actionLabel}</ButtonLink>}
          description={emptyDescription}
          icon="file"
          title={emptyTitle}
        />
      </SectionCard>
    </>
  );
}
