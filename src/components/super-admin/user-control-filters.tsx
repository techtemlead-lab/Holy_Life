"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";

type UserControlFiltersProps = {
  initialQuery: string;
  initialStatus: string;
  initialType: string;
};

function buildUrl(pathname: string, query: string, status: string, type: string): string {
  const params = new URLSearchParams();
  const trimmedQuery = query.trim();
  if (trimmedQuery) params.set("q", trimmedQuery);
  if (status !== "ALL") params.set("status", status);
  if (type !== "ALL") params.set("type", type);
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export function UserControlFilters({ initialQuery, initialStatus, initialType }: UserControlFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [type, setType] = useState(initialType);
  const [isPending, startTransition] = useTransition();

  const navigate = useCallback(
    (nextQuery: string, nextStatus: string, nextType: string) => {
      const url = buildUrl(pathname, nextQuery, nextStatus, nextType);
      startTransition(() => router.replace(url, { scroll: false }));
    },
    [pathname, router],
  );

  useEffect(() => {
    if (query === initialQuery) return;
    const timer = window.setTimeout(() => navigate(query, status, type), 350);
    return () => window.clearTimeout(timer);
  }, [initialQuery, navigate, query, status, type]);

  const hasFilters = useMemo(
    () => Boolean(query.trim()) || status !== "ALL" || type !== "ALL",
    [query, status, type],
  );

  return (
    <div className="user-control-filter" aria-busy={isPending}>
      <label className="user-control-search-field">
        <span>Search</span>
        <span className="user-control-search-input">
          <Icon name="search" size={17} />
          <input
            aria-label="Search users by name, email or phone"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email or phone"
            type="search"
            value={query}
          />
        </span>
      </label>

      <label>
        <span>Status</span>
        <select
          aria-label="Filter users by status"
          onChange={(event) => {
            const value = event.target.value;
            setStatus(value);
            navigate(query, value, type);
          }}
          value={status}
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="INVITED">Invited</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </label>

      <label>
        <span>Account type</span>
        <select
          aria-label="Filter users by account type"
          onChange={(event) => {
            const value = event.target.value;
            setType(value);
            navigate(query, status, value);
          }}
          value={type}
        >
          <option value="ALL">All account types</option>
          <option value="MEMBER">Member</option>
          <option value="PATIENT">Patient</option>
          <option value="DOCTOR">Doctor</option>
          <option value="INSTRUCTOR">Instructor</option>
          <option value="ADMIN">Admin</option>
        </select>
      </label>

      <div className="user-control-filter-meta" aria-live="polite">
        <span className={`user-control-filter-state ${isPending ? "is-loading" : ""}`}>
          {isPending ? "Updating…" : "Filters update automatically"}
        </span>
        {hasFilters ? (
          <button
            className="ui-button ui-button-quiet user-control-clear-filter"
            onClick={() => {
              setQuery("");
              setStatus("ALL");
              setType("ALL");
              navigate("", "ALL", "ALL");
            }}
            type="button"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
