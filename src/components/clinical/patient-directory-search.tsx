"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function PatientDirectorySearch({
  initialQuery,
  label = "Search patients",
  placeholder = "Name, phone, patient code",
}: {
  initialQuery: string;
  label?: string;
  placeholder?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const active = Boolean(query.trim());

  const navigate = useCallback(
    (nextQuery: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("success");
      params.delete("error");

      const trimmed = nextQuery.trim();
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");

      const suffix = params.toString();
      startTransition(() => router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false }));
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const next = query.trim();
    if (next === currentQuery) return;
    const timer = window.setTimeout(() => navigate(query), 320);
    return () => window.clearTimeout(timer);
  }, [currentQuery, navigate, query]);

  return (
    <div className="filter-inline-form healthcare-auto-filter" aria-busy={isPending}>
      <div className="filter-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label={label}
          autoComplete="off"
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder={placeholder}
          value={query}
        />
      </div>
      {active ? (
        <button
          className="ui-button ui-button-quiet healthcare-clear-filter"
          onClick={() => {
            setQuery("");
            navigate("");
          }}
          type="button"
        >
          Clear filters
        </button>
      ) : null}
      <span className="healthcare-filter-state" aria-live="polite">
        {isPending ? "Updating…" : ""}
      </span>
    </div>
  );
}
