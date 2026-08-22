"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const PRESCRIPTION_STATUSES = ["DRAFT", "SIGNED", "VOIDED"] as const;

export function PrescriptionDirectoryFilters({
  initialQuery,
  initialStatus,
}: {
  initialQuery: string;
  initialStatus: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const active = Boolean(query.trim() || status);

  const navigate = useCallback(
    (next: { query?: string; status?: string }) => {
      const nextQuery = next.query ?? query;
      const nextStatus = next.status ?? status;
      const params = new URLSearchParams(searchParams.toString());

      params.delete("success");
      params.delete("error");

      const trimmed = nextQuery.trim();
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");

      if (nextStatus) params.set("status", nextStatus);
      else params.delete("status");

      const suffix = params.toString();
      startTransition(() => {
        router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
      });
    },
    [pathname, query, router, searchParams, status],
  );

  useEffect(() => {
    const next = query.trim();
    if (next === currentQuery) return;

    const timer = window.setTimeout(() => navigate({ query }), 320);
    return () => window.clearTimeout(timer);
  }, [currentQuery, navigate, query]);

  return (
    <div
      aria-busy={isPending}
      className="filter-inline-form healthcare-auto-filter prescription-auto-filter"
    >
      <div className="filter-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label="Search prescriptions"
          autoComplete="off"
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Code, patient, phone, doctor"
          value={query}
        />
      </div>

      <select
        aria-label="Filter prescriptions by status"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setStatus(value);
          navigate({ status: value });
        }}
        value={status}
      >
        <option value="">All statuses</option>
        {PRESCRIPTION_STATUSES.map((value) => (
          <option key={value} value={value}>
            {value[0] + value.slice(1).toLowerCase()}
          </option>
        ))}
      </select>

      {active ? (
        <button
          className="ui-button ui-button-quiet healthcare-clear-filter"
          onClick={() => {
            setQuery("");
            setStatus("");
            navigate({ query: "", status: "" });
          }}
          type="button"
        >
          Clear filters
        </button>
      ) : null}

      <span aria-live="polite" className="healthcare-filter-state">
        {isPending ? "Updating…" : ""}
      </span>
    </div>
  );
}
