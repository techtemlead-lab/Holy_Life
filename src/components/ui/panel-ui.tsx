import Link from "next/link";
import type { ReactNode } from "react";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  breadcrumbs,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: Array<{ label: string; href?: string }>;
}) {
  return (
    <header className="page-header mb-1">
      {breadcrumbs?.length ? (
        <nav className="breadcrumbs flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
          {breadcrumbs.map((item, index) => (
            <span className="breadcrumb-item inline-flex items-center gap-1.5" key={`${item.label}-${index}`}>
              {index > 0 ? <span className="breadcrumb-separator text-muted-foreground/60">/</span> : null}
              {item.href ? (
                <Link className="transition-colors hover:text-foreground" href={item.href}>
                  {item.label}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{item.label}</span>
              )}
            </span>
          ))}
        </nav>
      ) : null}
      <div className="page-header-row flex flex-wrap items-center justify-between gap-4">
        <div className="page-header-copy">
          {eyebrow ? <span className="sr-only">{eyebrow}</span> : null}
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          {description ? <p className="sr-only">{description}</p> : null}
        </div>
        {actions ? <div className="page-header-actions flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </header>
  );
}

export function ButtonLink({
  href,
  children,
  icon,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  icon?: IconName;
  variant?: "primary" | "secondary" | "quiet";
}) {
  const shadcnVariant =
    variant === "primary" ? "default" : variant === "secondary" ? "outline" : "ghost";
  return (
    <Link
      className={cn(
        buttonVariants({ variant: shadcnVariant }),
        `ui-button ui-button-${variant}`,
      )}
      href={href}
    >
      {icon ? <Icon name={icon} size={17} /> : null}
      <span>{children}</span>
    </Link>
  );
}

export function MetricCard({
  label,
  value,
  helper,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  helper: string;
  icon: IconName;
  tone?: "neutral" | "health" | "learning" | "commerce" | "success" | "warning";
}) {
  return (
    <Card className={cn(`metric-card metric-tone-${tone}`, "transition-shadow hover:shadow-sm")}>
      <div className="metric-card-top">
        <span className="metric-icon">
          <Icon name={icon} size={20} />
        </span>
        <span className="metric-helper">{helper}</span>
      </div>
      <strong className="metric-value tabular-nums">{value}</strong>
      <span className="metric-label">{label}</span>
    </Card>
  );
}

const SECTION_ICON_TONE_CLASSES = {
  slate:
    "border-zinc-200/80 bg-zinc-100/90 text-zinc-700 dark:border-zinc-700/70 dark:bg-zinc-800/80 dark:text-zinc-200",
  teal:
    "border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/60 dark:text-teal-300",
  amber:
    "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
  violet:
    "border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/60 dark:text-violet-300",
  sky:
    "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300",
  cyan:
    "border-cyan-200/80 bg-cyan-50 text-cyan-700 dark:border-cyan-800/60 dark:bg-cyan-950/60 dark:text-cyan-300",
  emerald:
    "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
} as const;

export type SectionIconTone = keyof typeof SECTION_ICON_TONE_CLASSES;

export function SectionCard({
  title,
  description,
  icon,
  iconTone = "slate",
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon?: IconName;
  iconTone?: SectionIconTone;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const titleBlock = (
    <div>
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </div>
  );

  return (
    <Card className={cn("section-card", className)} data-slot="section-card">
      <CardHeader className="section-card-header flex-row flex-wrap items-start justify-between gap-3">
        {icon ? (
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border",
                SECTION_ICON_TONE_CLASSES[iconTone],
              )}
            >
              <Icon name={icon} size={17} />
            </span>
            {titleBlock}
          </div>
        ) : (
          titleBlock
        )}
        {action ? <div className="section-card-action">{action}</div> : null}
      </CardHeader>
      <CardContent className="section-card-body">{children}</CardContent>
    </Card>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
}) {
  const badgeVariant =
    tone === "success"
      ? "success"
      : tone === "warning"
        ? "warning"
        : tone === "danger"
          ? "destructive"
          : tone === "info"
            ? "info"
            : "secondary";
  return <Badge className={cn(`status-badge status-${tone}`)} variant={badgeVariant}>{children}</Badge>;
}

export type TabItem = {
  label: string;
  href: string;
  active?: boolean;
  count?: string;
};

export function TabBar({ items, ariaLabel = "Page sections" }: { items: TabItem[]; ariaLabel?: string }) {
  return (
    <nav className="tab-bar" aria-label={ariaLabel}>
      {items.map((item) => (
        <Link
          aria-current={item.active ? "page" : undefined}
          className={cn("tab-link", item.active && "is-active")}
          href={item.href}
          key={item.href}
        >
          <span>{item.label}</span>
          {item.count ? <span className="tab-count">{item.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function ManagementModeTabs({
  baseHref,
  mode,
  dataLabel = "Data",
  addLabel = "Add",
  dataHref,
  addHref,
}: {
  baseHref: string;
  mode: "data" | "add";
  dataLabel?: string;
  addLabel?: string;
  dataHref?: string;
  addHref?: string;
}) {
  const resolvedDataHref = dataHref ?? baseHref;
  const resolvedAddHref = addHref ?? `${baseHref}?view=add`;

  return (
    <TabBar
      ariaLabel="Management mode"
      items={[
        { label: dataLabel, href: resolvedDataHref, active: mode === "data" },
        { label: addLabel, href: resolvedAddHref, active: mode === "add" },
      ]}
    />
  );
}

export function ManagementSearch({
  action,
  query,
  placeholder = "Search data",
  resultLabel,
  children,
  filterCount = 0,
  hasActiveFilters = false,
}: {
  action: string;
  query: string;
  placeholder?: string;
  resultLabel?: string;
  children?: ReactNode;
  filterCount?: number;
  hasActiveFilters?: boolean;
}) {
  const normalizedFilterCount = Math.max(0, Math.min(4, filterCount));
  const className = [
    "management-search",
    normalizedFilterCount ? "management-search-with-filters" : "",
    normalizedFilterCount ? `management-search-filter-count-${normalizedFilterCount}` : "",
  ].filter(Boolean).join(" ");

  return (
    <AutoFilterForm action={action} className={className}>
      <label className="management-search-field">
        <span className="sr-only">Search</span>
        <Icon name="search" size={17} />
        <input
          autoComplete="off"
          defaultValue={query}
          maxLength={120}
          name="q"
          placeholder={placeholder}
          type="search"
        />
      </label>
      {children ? <div className="management-search-filters">{children}</div> : null}
      {query || hasActiveFilters ? (
        <Link className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "ui-button ui-button-quiet")} href={action}>
          Clear
        </Link>
      ) : null}
      {resultLabel ? <span className="management-search-result">{resultLabel}</span> : null}
    </AutoFilterForm>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state rounded-xl border border-dashed border-border bg-secondary/30 p-8 text-center">
      <span className="empty-state-icon mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
        <Icon name={icon} size={23} />
      </span>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const normalizedValue = Math.min(100, Math.max(0, value));
  return (
    <div className="progress-block">
      <div className="progress-label-row">
        <span>{label}</span>
        <strong className="tabular-nums">{normalizedValue}%</strong>
      </div>
      <Progress className="progress-track" value={normalizedValue} />
    </div>
  );
}
