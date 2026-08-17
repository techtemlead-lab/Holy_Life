"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function DoctorDirectoryFilters({ initialQuery, initialStatus }: { initialQuery: string; initialStatus?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus ?? "");
  const [isPending, startTransition] = useTransition();

  const active = Boolean(query.trim() || status);
  const currentQuery = searchParams.get("q") ?? "";
  const currentStatus = searchParams.get("status") ?? "";

  const navigate = useCallback((nextQuery: string, nextStatus: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("success");
    params.delete("error");

    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    else params.delete("q");

    if (nextStatus) params.set("status", nextStatus);
    else params.delete("status");

    const suffix = params.toString();
    startTransition(() => router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false }));
  }, [pathname, router, searchParams]);

  useEffect(() => {
    const next = query.trim();
    if (next === currentQuery) return;
    const timer = window.setTimeout(() => navigate(query, status), 320);
    return () => window.clearTimeout(timer);
  }, [query, currentQuery, navigate, status]);

  const statusOptions = useMemo(() => [
    { value: "", label: "All statuses" },
    { value: "ACTIVE", label: "Active" },
    { value: "INACTIVE", label: "Inactive" },
    { value: "ARCHIVED", label: "Archived" },
  ], []);

  return (
    <div className="filter-inline-form healthcare-auto-filter" aria-busy={isPending}>
      <div className="filter-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label="Search doctors"
          autoComplete="off"
          name="q"
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Search name, code, specialization"
          value={query}
        />
      </div>
      <select
        aria-label="Filter doctors by status"
        name="status"
        onChange={(event) => {
          const next = event.currentTarget.value;
          setStatus(next);
          if (next !== currentStatus || query.trim() !== currentQuery) navigate(query, next);
        }}
        value={status}
      >
        {statusOptions.map((option) => <option key={option.value || "all"} value={option.value}>{option.label}</option>)}
      </select>
      {active ? (
        <button
          className="ui-button ui-button-quiet healthcare-clear-filter"
          onClick={() => {
            setQuery("");
            setStatus("");
            navigate("", "");
          }}
          type="button"
        >
          Clear filters
        </button>
      ) : null}
      <span className="healthcare-filter-state" aria-live="polite">{isPending ? "Updating…" : ""}</span>
    </div>
  );
}
