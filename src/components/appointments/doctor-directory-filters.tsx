"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

const CONTROL_CLASS =
  "h-9 rounded-xl border border-border bg-background px-2.5 text-[12.5px] font-medium text-foreground shadow-2xs transition-colors hover:border-border/90 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15";

export function DoctorDirectoryFilters({
  initialQuery,
  initialStatus,
  initialDepartmentId,
  initialSchedule,
  initialSort = "index",
  initialPageSize = 10,
  departments,
  totalCount,
}: {
  initialQuery: string;
  initialStatus?: string;
  initialDepartmentId: string;
  initialSchedule: string;
  initialSort?: string;
  initialPageSize?: number;
  departments: Array<{ id: string; name: string }>;
  totalCount: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus ?? "");
  const [departmentId, setDepartmentId] = useState(initialDepartmentId);
  const [schedule, setSchedule] = useState(initialSchedule);
  const [sort, setSort] = useState(initialSort || "index");
  const [pageSize, setPageSize] = useState(String(initialPageSize || 10));
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const active = Boolean(
    query.trim() || status || departmentId || schedule || (sort && sort !== "index"),
  );

  const navigate = useCallback(
    (next: {
      query?: string;
      status?: string;
      departmentId?: string;
      schedule?: string;
      sort?: string;
      pageSize?: string;
    }) => {
      const nextQuery = next.query ?? query;
      const nextStatus = next.status ?? status;
      const nextDepartment = next.departmentId ?? departmentId;
      const nextSchedule = next.schedule ?? schedule;
      const nextSort = next.sort ?? sort;
      const nextPageSize = next.pageSize ?? pageSize;

      const params = new URLSearchParams(searchParams.toString());
      params.delete("success");
      params.delete("error");
      params.delete("page");

      const trimmed = nextQuery.trim();
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");

      if (nextStatus) params.set("status", nextStatus);
      else params.delete("status");

      if (nextDepartment) params.set("departmentId", nextDepartment);
      else params.delete("departmentId");

      if (nextSchedule) params.set("schedule", nextSchedule);
      else params.delete("schedule");

      if (nextSort && nextSort !== "index") params.set("sort", nextSort);
      else params.delete("sort");

      if (nextPageSize && nextPageSize !== "10") params.set("pageSize", nextPageSize);
      else params.delete("pageSize");

      const suffix = params.toString();
      startTransition(() =>
        router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false }),
      );
    },
    [departmentId, pageSize, pathname, query, router, schedule, searchParams, sort, status],
  );

  useEffect(() => {
    const next = query.trim();
    if (next === currentQuery) return;
    const timer = window.setTimeout(() => navigate({ query }), 320);
    return () => window.clearTimeout(timer);
  }, [query, currentQuery, navigate]);

  const statusOptions = useMemo(
    () => [
      { value: "", label: "All statuses" },
      { value: "ACTIVE", label: "Active" },
      { value: "INACTIVE", label: "Inactive" },
      { value: "ARCHIVED", label: "Archived" },
    ],
    [],
  );

  return (
    <div
      aria-busy={isPending}
      className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"
    >
      <div className="flex shrink-0 items-center gap-2.5">
        <h2 className="whitespace-nowrap text-[16.5px] font-bold tracking-[-0.015em] text-foreground">
          Doctor directory
        </h2>
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-border bg-secondary/70 px-2 font-mono text-[12px] font-semibold tabular-nums text-foreground">
          {totalCount}
        </span>
        {isPending ? (
          <span
            aria-live="polite"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground"
          >
            <Loader2 className="size-3.5 animate-spin" />
            Updating…
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 xl:flex-nowrap xl:justify-end">
        <div className="relative min-w-[170px] flex-1 xl:max-w-[250px]">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label="Search doctors"
            autoComplete="off"
            className={`${CONTROL_CLASS} w-full pr-7 pl-8`}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Search name, code, specialization"
            value={query}
          />
          {query ? (
            <button
              aria-label="Clear search query"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              onClick={() => {
                setQuery("");
                navigate({ query: "" });
              }}
              type="button"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <select
          aria-label="Filter doctors by status"
          className={`${CONTROL_CLASS} shrink-0`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setStatus(value);
            navigate({ status: value });
          }}
          value={status}
        >
          {statusOptions.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter doctors by department"
          className={`${CONTROL_CLASS} max-w-[155px] shrink-0`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setDepartmentId(value);
            navigate({ departmentId: value });
          }}
          value={departmentId}
        >
          <option value="">All departments</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter doctors by schedule availability"
          className={`${CONTROL_CLASS} shrink-0`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setSchedule(value);
            navigate({ schedule: value });
          }}
          value={schedule}
        >
          <option value="">Any schedule</option>
          <option value="WITH">Has schedule</option>
          <option value="WITHOUT">No schedule</option>
        </select>

        <select
          aria-label="Sort doctors"
          className={`${CONTROL_CLASS} shrink-0`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setSort(value);
            navigate({ sort: value });
          }}
          value={sort}
        >
          <option value="index">Index (0→9)</option>
          <option value="name">Name (A–Z)</option>
          <option value="fee_asc">Fee (Low–High)</option>
          <option value="fee_desc">Fee (High–Low)</option>
          <option value="visits">Most visits</option>
        </select>

        <select
          aria-label="Doctors per page"
          className={`${CONTROL_CLASS} shrink-0`}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setPageSize(value);
            navigate({ pageSize: value });
          }}
          value={pageSize}
        >
          <option value="10">10 / page</option>
          <option value="20">20 / page</option>
          <option value="50">50 / page</option>
        </select>

        {active ? (
          <button
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-border bg-secondary/60 px-2.5 text-[12px] font-semibold text-foreground transition hover:bg-secondary"
            onClick={() => {
              setQuery("");
              setStatus("");
              setDepartmentId("");
              setSchedule("");
              setSort("index");
              navigate({
                query: "",
                status: "",
                departmentId: "",
                schedule: "",
                sort: "index",
              });
            }}
            type="button"
          >
            <X className="size-3.5" />
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
