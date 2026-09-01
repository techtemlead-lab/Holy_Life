"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const PRESCRIPTION_STATUSES = ["DRAFT", "SIGNED", "VOIDED"] as const;

export function PrescriptionDirectoryFilters({
  initialQuery,
  initialStatus,
  initialDoctorId,
  doctors,
}: {
  initialQuery: string;
  initialStatus: string;
  initialDoctorId: string;
  doctors: Array<{ id: string; name: string }>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const active = Boolean(query.trim() || status || doctorId);

  const navigate = useCallback(
    (next: { query?: string; status?: string; doctorId?: string }) => {
      const nextQuery = next.query ?? query;
      const nextStatus = next.status ?? status;
      const nextDoctorId = next.doctorId ?? doctorId;
      const params = new URLSearchParams(searchParams.toString());

      params.delete("success");
      params.delete("error");

      const trimmed = nextQuery.trim();
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");

      if (nextStatus) params.set("status", nextStatus);
      else params.delete("status");
      if (nextDoctorId) params.set("doctorId", nextDoctorId); else params.delete("doctorId");

      const suffix = params.toString();
      startTransition(() => {
        router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
      });
    },
    [doctorId, pathname, query, router, searchParams, status],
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
      className="filter-inline-form healthcare-auto-filter healthcare-auto-filter-many prescription-auto-filter"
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

      <select aria-label="Filter prescriptions by doctor" onChange={(event) => { const value = event.currentTarget.value; setDoctorId(value); navigate({ doctorId: value }); }} value={doctorId}><option value="">All doctors</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select>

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
