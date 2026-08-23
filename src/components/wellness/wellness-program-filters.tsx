"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const WELLNESS_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;

export function WellnessProgramFilters({
  initialQuery,
  initialStatus,
  locale,
}: {
  initialQuery: string;
  initialStatus: string;
  locale: string;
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

  const bangla = locale === "bn";

  return (
    <div
      aria-busy={isPending}
      className="filter-inline-form healthcare-auto-filter wellness-auto-filter"
    >
      <div className="filter-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label={bangla ? "সুস্থতা প্রোগ্রাম খুঁজুন" : "Search wellness programs"}
          autoComplete="off"
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder={bangla ? "নাম, স্লাগ বা কোচ" : "Name, slug or coach"}
          type="search"
          value={query}
        />
      </div>

      <select
        aria-label={bangla ? "স্ট্যাটাস দিয়ে প্রোগ্রাম ফিল্টার করুন" : "Filter wellness programs by status"}
        onChange={(event) => {
          const value = event.currentTarget.value;
          setStatus(value);
          navigate({ status: value });
        }}
        value={status}
      >
        <option value="">{bangla ? "সব স্ট্যাটাস" : "All statuses"}</option>
        {WELLNESS_STATUSES.map((value) => (
          <option key={value} value={value}>
            {value}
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
          {bangla ? "ফিল্টার মুছুন" : "Clear filters"}
        </button>
      ) : null}

      <span aria-live="polite" className="healthcare-filter-state">
        {isPending ? (bangla ? "আপডেট হচ্ছে…" : "Updating…") : ""}
      </span>
    </div>
  );
}
