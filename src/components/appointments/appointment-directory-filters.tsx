"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const STATUS_VALUES = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

export function AppointmentDirectoryFilters({
  doctors,
  initialDate,
  initialDoctorId,
  initialMode = "",
  initialQuery,
  initialStatus,
}: {
  doctors: Array<{ id: string; name: string }>;
  initialDate: string;
  initialDoctorId: string;
  initialMode?: string;
  initialQuery: string;
  initialStatus: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [mode, setMode] = useState(initialMode);
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [date, setDate] = useState(initialDate);
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const active = Boolean(query.trim() || status || mode || doctorId || date);

  const navigate = useCallback(
    (next: { query?: string; status?: string; mode?: string; doctorId?: string; date?: string }) => {
      const nextQuery = next.query ?? query;
      const nextStatus = next.status ?? status;
      const nextMode = next.mode ?? mode;
      const nextDoctorId = next.doctorId ?? doctorId;
      const nextDate = next.date ?? date;
      const params = new URLSearchParams(searchParams.toString());
      params.delete("success");
      params.delete("error");

      const trimmed = nextQuery.trim();
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");
      if (nextStatus) params.set("status", nextStatus);
      else params.delete("status");
      if (nextMode) params.set("mode", nextMode);
      else params.delete("mode");
      if (nextDoctorId) params.set("doctorId", nextDoctorId);
      else params.delete("doctorId");
      if (nextDate) params.set("date", nextDate);
      else params.delete("date");

      const suffix = params.toString();
      startTransition(() => router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false }));
    },
    [date, doctorId, mode, pathname, query, router, searchParams, status],
  );

  useEffect(() => {
    const next = query.trim();
    if (next === currentQuery) return;
    const timer = window.setTimeout(() => navigate({ query }), 320);
    return () => window.clearTimeout(timer);
  }, [query, currentQuery, navigate]);

  return (
    <div className="filter-inline-form healthcare-auto-filter healthcare-auto-filter-appointments" aria-busy={isPending}>
      <div className="filter-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label="Search appointments"
          autoComplete="off"
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Code, patient, phone"
          value={query}
        />
      </div>
      <select
        aria-label="Filter appointments by status"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setStatus(value);
          navigate({ status: value });
        }}
        value={status}
      >
        <option value="">Active queue</option>
        <option value="ALL">All history (incl. done)</option>
        {STATUS_VALUES.map((value) => (
          <option key={value} value={value}>
            {value.replaceAll("_", " ")}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter appointments by consultation mode"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setMode(value);
          navigate({ mode: value });
        }}
        value={mode}
      >
        <option value="">All modes</option>
        <option value="ONLINE">Online (Video)</option>
        <option value="OFFLINE">Offline (Chamber)</option>
      </select>
      <select
        aria-label="Filter appointments by doctor"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setDoctorId(value);
          navigate({ doctorId: value });
        }}
        value={doctorId}
      >
        <option value="">All doctors</option>
        {doctors.map((doctor) => (
          <option key={doctor.id} value={doctor.id}>
            {doctor.name}
          </option>
        ))}
      </select>
      <input
        aria-label="Filter appointments by date"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setDate(value);
          navigate({ date: value });
        }}
        type="date"
        value={date}
      />
      {active ? (
        <button
          className="ui-button ui-button-quiet healthcare-clear-filter"
          onClick={() => {
            setQuery("");
            setStatus("");
            setMode("");
            setDoctorId("");
            setDate("");
            navigate({ query: "", status: "", mode: "", doctorId: "", date: "" });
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
