"use client";

import React, { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type FilterableGridItem = {
  id: string;
  searchText: string;
  tags: string[];
  content: React.ReactNode;
};

export type FilterableGridTab = {
  id: string;
  label: string;
  count: number;
};

export function FilterableCardGrid({
  items,
  filters,
  searchable = false,
  searchPlaceholder = "Search...",
  gridClassName = "grid grid-cols-1 gap-4 xl:grid-cols-2",
  emptyMessage,
}: {
  items: FilterableGridItem[];
  filters: FilterableGridTab[];
  searchable?: boolean;
  searchPlaceholder?: string;
  gridClassName?: string;
  emptyMessage: string;
}) {
  const [activeFilter, setActiveFilter] = useState<string>(filters[0]?.id ?? "all");
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesTab = activeFilter === "all" || item.tags.includes(activeFilter);
      if (!matchesTab) return false;
      if (!q) return true;
      return item.searchText.toLowerCase().includes(q);
    });
  }, [activeFilter, items, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
          role="tablist"
        >
          {filters.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                role="tab"
                type="button"
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-teal-100 text-teal-900 dark:bg-teal-900/60 dark:text-teal-200"
                      : "bg-background/80 text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {searchable ? (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              className="h-9 w-full rounded-xl border border-border bg-card pr-8 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              type="search"
              value={query}
            />
            {query ? (
              <button
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setQuery("")}
                type="button"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/25 px-5 py-10 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </div>
      ) : (
        <div className={gridClassName}>{filteredItems.map((item) => item.content)}</div>
      )}
    </div>
  );
}
