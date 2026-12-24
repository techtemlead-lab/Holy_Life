import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ConfigurableNavigationSurface } from "@/lib/navigation/runtime";

export type VisibilityRow = { label: string; href: string; depth?: number };

type VisibilityFilter = "ALL" | "VISIBLE" | "HIDDEN" | "REQUIRED";

const SURFACE_HREFS: Record<ConfigurableNavigationSurface, string> = {
  PUBLIC_SITE: "/super-admin/control/public-site",
  USER_DASHBOARD: "/super-admin/control/dashboard",
  ADMIN_PANEL: "/super-admin/control/admin-panel",
};

function isProtectedEntry(href: string) {
  return href === "/" || href === "/dashboard" || href === "/admin";
}

function normalizeVisibility(value: string): VisibilityFilter {
  return value === "VISIBLE" || value === "HIDDEN" || value === "REQUIRED" ? value : "ALL";
}

function uniqueRows(rows: VisibilityRow[]): VisibilityRow[] {
  const unique = new Map<string, VisibilityRow>();

  for (const row of rows) {
    if (!unique.has(row.href)) unique.set(row.href, row);
  }

  return [...unique.values()];
}

export function NavigationVisibilityTable({
  surface,
  rows,
  hidden,
  query = "",
  visibility = "ALL",
}: {
  surface: ConfigurableNavigationSurface;
  rows: VisibilityRow[];
  hidden: ReadonlySet<string>;
  query?: string;
  visibility?: string;
}) {
  const normalizedRows = uniqueRows(rows);
  const normalizedQuery = query.trim().slice(0, 120);
  const normalizedVisibility = normalizeVisibility(visibility);
  const needle = normalizedQuery.toLowerCase();

  const counts = {
    total: normalizedRows.length,
    visible: normalizedRows.filter((row) => !hidden.has(row.href)).length,
    hidden: normalizedRows.filter((row) => hidden.has(row.href)).length,
    required: normalizedRows.filter((row) => isProtectedEntry(row.href)).length,
  };

  const filteredRows = normalizedRows.filter((row) => {
    const visible = !hidden.has(row.href);
    const protectedEntry = isProtectedEntry(row.href);

    if (normalizedVisibility === "VISIBLE" && !visible) return false;
    if (normalizedVisibility === "HIDDEN" && visible) return false;
    if (normalizedVisibility === "REQUIRED" && !protectedEntry) return false;

    if (!needle) return true;

    return (
      row.label.toLowerCase().includes(needle) ||
      row.href.toLowerCase().includes(needle)
    );
  });

  const baseHref = SURFACE_HREFS[surface];
  const hasFilters = Boolean(normalizedQuery || normalizedVisibility !== "ALL");

  const returnParams = new URLSearchParams();
  if (normalizedQuery) returnParams.set("q", normalizedQuery);
  if (normalizedVisibility !== "ALL") returnParams.set("visibility", normalizedVisibility);
  const returnQuery = returnParams.toString();
  const returnTo = returnQuery ? `${baseHref}?${returnQuery}` : baseHref;

  return (
    <div className="navigation-control-workspace">
      <div className="navigation-control-summary" aria-label="Navigation visibility summary">
        <div className="navigation-summary-item">
          <span>Total</span>
          <strong>{counts.total}</strong>
        </div>
        <div className="navigation-summary-item">
          <span>Visible</span>
          <strong>{counts.visible}</strong>
        </div>
        <div className="navigation-summary-item">
          <span>Hidden</span>
          <strong>{counts.hidden}</strong>
        </div>
        <div className="navigation-summary-item">
          <span>Required</span>
          <strong>{counts.required}</strong>
        </div>
      </div>

      {counts.hidden > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-100"
          role="status"
        >
          <span>
            <strong>{counts.hidden}</strong> navigation {counts.hidden === 1 ? "route is" : "routes are"} currently hidden on this surface.
          </span>
          <form action="/api/super-admin/navigation/visibility" method="post">
            <input name="surface" type="hidden" value={surface} />
            <input name="action" type="hidden" value="show-all" />
            <input name="returnTo" type="hidden" value={returnTo} />
            <button className="ui-button ui-button-primary" type="submit">
              Show all hidden ({counts.hidden})
            </button>
          </form>
        </div>
      ) : null}

      <AutoFilterForm action={baseHref} className="navigation-control-toolbar">
        <label className="navigation-search-field">
          <span className="sr-only">Search navigation items</span>
          <input
            defaultValue={normalizedQuery}
            maxLength={120}
            name="q"
            placeholder="Search item or path"
            type="search"
          />
        </label>

        <label className="navigation-filter-field">
          <span className="sr-only">Filter by visibility</span>
          <select defaultValue={normalizedVisibility} name="visibility">
            <option value="ALL">All visibility</option>
            <option value="VISIBLE">Visible</option>
            <option value="HIDDEN">Hidden</option>
            <option value="REQUIRED">Required</option>
          </select>
        </label>

        {hasFilters ? (
          <Link className="ui-button ui-button-quiet" href={baseHref}>
            Clear
          </Link>
        ) : null}

        <span className="navigation-result-count">
          {filteredRows.length} shown
        </span>
      </AutoFilterForm>

      <div className="data-table-wrap navigation-control-table">
        <Table className="data-table">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Item</TableHead>
              <TableHead>Path</TableHead>
              <TableHead>Visibility</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => {
              const visible = !hidden.has(row.href);
              const protectedEntry =
                row.href === "/" || row.href === "/dashboard" || row.href === "/admin";

              return (
                <TableRow key={`${surface}:${row.href}`}>
                  <TableCell>
                    <strong
                      className="navigation-item-label"
                      style={{ paddingInlineStart: `${Math.min(row.depth ?? 0, 3) * 14}px` }}
                    >
                      {row.label}
                    </strong>
                  </TableCell>
                  <TableCell className="navigation-path-cell">
                    <code>{row.href}</code>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={visible ? "success" : "neutral"}>
                      {visible ? "VISIBLE" : "HIDDEN"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="navigation-action-cell">
                    {protectedEntry ? (
                      <span className="muted-copy navigation-required-label">Required</span>
                    ) : (
                      <form action="/api/super-admin/navigation/visibility" method="post">
                        <input name="surface" type="hidden" value={surface} />
                        <input name="href" type="hidden" value={row.href} />
                        <input name="visible" type="hidden" value={visible ? "false" : "true"} />
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <button
                          className={`ui-button ${
                            visible ? "ui-button-quiet" : "ui-button-secondary"
                          }`}
                          type="submit"
                        >
                          {visible ? "Hide" : "Show"}
                        </button>
                      </form>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}

            {normalizedRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell className="navigation-empty-result" colSpan={4}>
                  No configurable navigation items found.
                </TableCell>
              </TableRow>
            ) : null}

            {normalizedRows.length > 0 && filteredRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell className="navigation-empty-result" colSpan={4}>
                  No navigation items match the current search or visibility filter.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
