"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Globe,
  Laptop,
  Lock,
  Search,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/panel-ui";
import type { UserAuditEntry } from "@/lib/dashboard/activity-audit-utils";
import { cn } from "@/lib/utils";

type FilterBucket =
  | "ALL"
  | "PAGE_VIEW"
  | "ACTION"
  | "AUTH"
  | "HEALTHCARE"
  | "COMMERCE"
  | "LEARNING";

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Asia/Dhaka",
});

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}

function actionVariant(
  entry: UserAuditEntry,
): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info" {
  switch (entry.action) {
    case "PAGE_VIEW":
      return "info";
    case "CREATE":
    case "REGISTER":
    case "VERIFY":
      return "success";
    case "LOGIN":
    case "LOGOUT":
    case "SESSION_REVOKE":
    case "PASSWORD_CHANGE":
      return "secondary";
    case "STATUS_CHANGE":
    case "UPDATE":
    case "VIEW_SENSITIVE_DATA":
    case "EXPORT":
      return "warning";
    case "DELETE":
    case "LOGIN_FAILED":
    case "ACCOUNT_LOCKED":
      return "destructive";
    default:
      return "outline";
  }
}

function actionDisplayLabel(action: UserAuditEntry["action"]): string {
  switch (action) {
    case "PAGE_VIEW":
      return "Page visit";
    case "VIEW_SENSITIVE_DATA":
      return "Sensitive view";
    case "STATUS_CHANGE":
      return "Status change";
    case "PASSWORD_CHANGE":
      return "Password change";
    case "SESSION_REVOKE":
      return "Session revoke";
    case "LOGIN_FAILED":
      return "Failed login";
    case "ACCOUNT_LOCKED":
      return "Locked";
    case "RECORD":
      return "Record";
    default:
      return action
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/^\w/, (c) => c.toUpperCase());
  }
}

function EntryIcon({ entry }: { entry: UserAuditEntry }) {
  const className = "size-4";
  const boxTone =
    entry.category === "PAGE_VIEW"
      ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300"
      : entry.category === "AUTH"
        ? "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
        : entry.department === "HEALTHCARE"
          ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-300"
          : entry.department === "COMMERCE"
            ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
            : "border-border bg-secondary text-foreground";

  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg border",
        boxTone,
      )}
      aria-hidden="true"
    >
      {entry.category === "PAGE_VIEW" ? (
        <Eye className={className} />
      ) : entry.category === "AUTH" ? (
        <ShieldCheck className={className} />
      ) : entry.department === "HEALTHCARE" ? (
        <Stethoscope className={className} />
      ) : entry.department === "COMMERCE" ? (
        <ShoppingBag className={className} />
      ) : entry.department === "LEARNING" ? (
        <FileText className={className} />
      ) : (
        <Activity className={className} />
      )}
    </span>
  );
}

export function AuditActivityLog({ entries }: { entries: UserAuditEntry[] }) {
  const [bucket, setBucket] = useState<FilterBucket>("ALL");
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const availableActions = useMemo(() => {
    const unique = new Set(entries.map((entry) => entry.action));
    return Array.from(unique);
  }, [entries]);

  const counts = useMemo(
    () => ({
      ALL: entries.length,
      PAGE_VIEW: entries.filter((e) => e.category === "PAGE_VIEW").length,
      ACTION: entries.filter((e) => e.category === "ACTION").length,
      AUTH: entries.filter((e) => e.category === "AUTH").length,
      HEALTHCARE: entries.filter((e) => e.department === "HEALTHCARE").length,
      COMMERCE: entries.filter((e) => e.department === "COMMERCE").length,
      LEARNING: entries.filter((e) => e.department === "LEARNING").length,
    }),
    [entries],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (bucket === "PAGE_VIEW" || bucket === "ACTION" || bucket === "AUTH") {
        if (entry.category !== bucket) return false;
      } else if (bucket === "HEALTHCARE" || bucket === "COMMERCE" || bucket === "LEARNING") {
        if (entry.department !== bucket) return false;
      }

      if (actionFilter !== "ALL" && entry.action !== actionFilter) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        entry.title,
        entry.description,
        entry.pagePath ?? "",
        entry.href ?? "",
        entry.targetType,
        entry.targetId ?? "",
        entry.action,
        entry.department,
        entry.ipAddress ?? "",
        entry.device ?? "",
        ...entry.details.map((d) => `${d.key} ${d.value}`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [actionFilter, bucket, entries, search]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pills: Array<{ id: FilterBucket; label: string; count: number }> = [
    { id: "ALL", label: "All activity", count: counts.ALL },
    { id: "PAGE_VIEW", label: "Page visits", count: counts.PAGE_VIEW },
    { id: "ACTION", label: "Actions taken", count: counts.ACTION },
    { id: "AUTH", label: "Auth & security", count: counts.AUTH },
    { id: "HEALTHCARE", label: "Healthcare", count: counts.HEALTHCARE },
    { id: "COMMERCE", label: "Shopping", count: counts.COMMERCE },
    { id: "LEARNING", label: "Learning", count: counts.LEARNING },
  ];

  const hasFilters = bucket !== "ALL" || actionFilter !== "ALL" || search.trim().length > 0;

  return (
    <div className="flex flex-col gap-4" data-audit-explorer="true">
      <div className="flex flex-wrap items-center gap-2">
        {pills.map((pill) => {
          const active = bucket === pill.id;
          return (
            <button
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "!border-zinc-900 !bg-zinc-900 !text-white dark:!border-zinc-100 dark:!bg-zinc-100 dark:!text-zinc-900"
                  : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
              key={pill.id}
              onClick={() => setBucket(pill.id)}
              type="button"
            >
              <span>{pill.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                  active
                    ? "bg-white/20 !text-white dark:bg-black/15 dark:!text-zinc-900"
                    : "bg-secondary text-muted-foreground",
                )}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_210px_auto]">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label="Search audit log"
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:focus:border-zinc-300"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search visited pages, actions, target codes, IP, or device..."
            type="search"
            value={search}
          />
        </div>

        <select
          aria-label="Filter by audit action"
          className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:focus:border-zinc-300"
          onChange={(event) => setActionFilter(event.target.value)}
          value={actionFilter}
        >
          <option value="ALL">All actions</option>
          {availableActions.map((action) => (
            <option key={action} value={action}>
              {actionDisplayLabel(action)}
            </option>
          ))}
        </select>

        {hasFilters ? (
          <Button
            onClick={() => {
              setBucket("ALL");
              setActionFilter("ALL");
              setSearch("");
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <X className="size-3.5" />
            Clear
          </Button>
        ) : null}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing <strong className="font-semibold text-foreground">{filtered.length}</strong> of{" "}
          {entries.length} logged audit events
        </span>
        <span className="hidden items-center gap-1 sm:inline-flex">
          <Lock className="size-3" />
          Asia/Dhaka timestamps · immutable ledger
        </span>
      </div>

      {filtered.length ? (
        <div className="flex flex-col gap-2.5" data-audit-list="true">
          {filtered.map((entry) => {
            const expanded = Boolean(expandedIds[entry.id]);
            const hasDetails =
              entry.details.length > 0 ||
              Boolean(entry.ipAddress) ||
              Boolean(entry.device) ||
              Boolean(entry.targetId);

            return (
              <article
                className="rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-zinc-300 dark:hover:border-zinc-700"
                data-audit-entry="true"
                key={entry.id}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <EntryIcon entry={entry} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={actionVariant(entry)}>
                          {actionDisplayLabel(entry.action)}
                        </Badge>
                        <Badge variant="outline">{entry.department}</Badge>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {entry.targetType}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-sm font-semibold text-foreground">
                        {entry.title}
                      </h3>
                      <p className="mt-0.5 break-words text-xs text-muted-foreground">
                        {entry.description}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        {entry.href ? (
                          <Link
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:bg-secondary"
                            href={entry.href}
                          >
                            <Globe className="size-3 text-teal-600 dark:text-teal-400" />
                            <span>{entry.pagePath ?? entry.href}</span>
                          </Link>
                        ) : entry.pagePath ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[11px] text-foreground">
                            <Globe className="size-3" />
                            <span>{entry.pagePath}</span>
                          </span>
                        ) : null}

                        {entry.device ? (
                          <span className="inline-flex items-center gap-1">
                            <Laptop className="size-3" />
                            <span>{entry.device}</span>
                          </span>
                        ) : null}

                        {entry.ipAddress ? (
                          <span className="font-mono">IP: {entry.ipAddress}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                    <time
                      className="text-xs font-medium text-muted-foreground tabular-nums"
                      dateTime={entry.occurredAt}
                    >
                      {formatTimestamp(entry.occurredAt)}
                    </time>
                    {hasDetails ? (
                      <button
                        aria-expanded={expanded}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        onClick={() => toggleExpanded(entry.id)}
                        type="button"
                      >
                        <span>{expanded ? "Hide details" : "Details"}</span>
                        {expanded ? (
                          <ChevronUp className="size-3" />
                        ) : (
                          <ChevronDown className="size-3" />
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>

                {expanded ? (
                  <div className="mt-3 rounded-lg border border-border bg-secondary/35 p-3">
                    <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="font-medium text-muted-foreground">Event ID</dt>
                        <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground">
                          {entry.id}
                        </dd>
                      </div>
                      {entry.targetId ? (
                        <div>
                          <dt className="font-medium text-muted-foreground">Target Reference</dt>
                          <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground">
                            {entry.targetId}
                          </dd>
                        </div>
                      ) : null}
                      {entry.details.map((item) => (
                        <div key={`${entry.id}-${item.key}`}>
                          <dt className="font-medium text-muted-foreground">{item.key}</dt>
                          <dd className="mt-0.5 break-words text-foreground">{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          description="Try clearing the search query or selecting All activity to inspect every page visit and action."
          icon="activity"
          title="No matching audit events"
        />
      )}
    </div>
  );
}
