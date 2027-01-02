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
    <header className="page-header mb-5 flex flex-col gap-2">
      {breadcrumbs?.length ? (
        <nav className="breadcrumbs flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
          {breadcrumbs.map((item, index) => (
            <span className="breadcrumb-item inline-flex items-center gap-1.5" key={`${item.label}-${index}`}>
              {index > 0 ? <span className="breadcrumb-separator text-muted-foreground/50">/</span> : null}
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
        <div className="page-header-copy min-w-0">
          {eyebrow ? <span className="sr-only">{eyebrow}</span> : null}
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-foreground sm:text-[30px]">{title}</h1>
          {description ? (
            <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="page-header-actions flex flex-wrap items-center gap-2">{actions}</div> : null}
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
  const variantClasses =
    variant === "primary"
      ? "border border-[#0C2E28] bg-[#0C2E28] text-white shadow-2xs hover:bg-[#09241F] hover:text-white dark:border-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      : variant === "secondary"
        ? "border border-border bg-card text-foreground shadow-2xs hover:bg-secondary"
        : "border border-transparent bg-transparent text-muted-foreground shadow-none hover:bg-secondary hover:text-foreground";

  return (
    <Link
      className={cn(
        buttonVariants({ variant: shadcnVariant }),
        `ui-button ui-button-${variant}`,
        "h-10 rounded-xl px-4 text-[13.5px] font-semibold leading-none transition",
        variantClasses,
      )}
      href={href}
    >
      {icon ? <Icon name={icon} size={16} /> : null}
      <span>{children}</span>
    </Link>
  );
}

const METRIC_ICON_TONE_CLASSES = {
  neutral: "border-border bg-secondary/70 text-foreground",
  health:
    "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
  learning:
    "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300",
  commerce:
    "border-orange-200/80 bg-orange-50 text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/50 dark:text-orange-300",
  success:
    "border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/50 dark:text-teal-300",
  warning:
    "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
} as const;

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
    <Card
      className={cn(
        `metric-card metric-tone-${tone}`,
        "flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgb(15_23_42/4%),0_6px_18px_-6px_rgb(15_23_42/6%)] transition hover:border-border hover:shadow-xs",
      )}
    >
      <div className="metric-card-top flex items-center justify-between gap-2">
        <span
          className={cn(
            "metric-icon inline-flex size-10 shrink-0 items-center justify-center rounded-xl border",
            METRIC_ICON_TONE_CLASSES[tone],
          )}
        >
          <Icon name={icon} size={18} />
        </span>
        <span className="metric-helper truncate text-[12px] font-medium text-muted-foreground">
          {helper}
        </span>
      </div>
      <strong className="metric-value text-[28px] font-bold leading-none tracking-tight text-foreground tabular-nums">
        {value}
      </strong>
      <span className="metric-label text-[13.5px] font-medium text-muted-foreground">{label}</span>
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
    <div className="min-w-0">
      <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-foreground">{title}</h2>
      {description ? <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{description}</p> : null}
    </div>
  );

  return (
    <Card
      className={cn(
        "section-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-8px_rgb(15_23_42/6%)]",
        className,
      )}
      data-slot="section-card"
    >
      <CardHeader className="section-card-header flex flex-row flex-wrap items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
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
        {action ? <div className="section-card-action shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="section-card-body p-5">{children}</CardContent>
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
  return (
    <Badge
      className={cn(`status-badge status-${tone}`, "px-2.5 py-0.5 text-[12px] font-semibold")}
      variant={badgeVariant}
    >
      {children}
    </Badge>
  );
}

export type TabItem = {
  label: string;
  href: string;
  active?: boolean;
  count?: string;
};

export function TabBar({ items, ariaLabel = "Page sections" }: { items: TabItem[]; ariaLabel?: string }) {
  return (
    <nav
      className="tab-bar mb-5 inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/75 bg-muted/65 p-1"
      aria-label={ariaLabel}
    >
      {items.map((item) => (
        <Link
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "tab-link inline-flex items-center rounded-lg px-3.5 py-1.5 text-xs transition",
            item.active
              ? "is-active bg-card font-semibold text-foreground shadow-2xs"
              : "font-medium text-muted-foreground hover:bg-background/60 hover:text-foreground",
          )}
          href={item.href}
          key={item.href}
        >
          <span>{item.label}</span>
          {item.count ? (
            <span className="tab-count ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {item.count}
            </span>
          ) : null}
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
    "mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-border/80 bg-card p-3 shadow-2xs",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <AutoFilterForm action={action} className={className}>
      <label className="management-search-field flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-ring">
        <span className="sr-only">Search</span>
        <Icon name="search" size={16} />
        <input
          autoComplete="off"
          className="h-full w-full border-0 bg-transparent p-0 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          defaultValue={query}
          maxLength={120}
          name="q"
          placeholder={placeholder}
          type="search"
        />
      </label>
      {children ? <div className="management-search-filters flex flex-wrap items-center gap-2">{children}</div> : null}
      {query || hasActiveFilters ? (
        <Link
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "ui-button ui-button-quiet h-9 rounded-lg px-3 text-xs font-medium",
          )}
          href={action}
        >
          Clear
        </Link>
      ) : null}
      {resultLabel ? (
        <span className="management-search-result ml-auto text-xs font-medium text-muted-foreground tabular-nums">
          {resultLabel}
        </span>
      ) : null}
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
    <div className="empty-state rounded-2xl border border-dashed border-border bg-secondary/30 p-10 text-center">
      <span className="empty-state-icon mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-2xs">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const normalizedValue = Math.min(100, Math.max(0, value));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-muted-foreground">{label}</span>
        <strong className="font-semibold text-foreground tabular-nums">{normalizedValue}%</strong>
      </div>
      <Progress value={normalizedValue} />
    </div>
  );
}
