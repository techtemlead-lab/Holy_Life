"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Loader2,
  Pencil,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type DoctorStatusValue = "ACTIVE" | "INACTIVE" | "ARCHIVED";

export function DoctorIndexControl({
  doctorId,
  doctorName,
  initialOrder,
  canEdit,
}: {
  doctorId: string;
  doctorName: string;
  initialOrder: number;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canEdit) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-lg border border-border bg-secondary/50 px-2 font-mono text-[13px] font-semibold tabular-nums text-foreground">
        #{initialOrder}
      </span>
    );
  }

  const value = draft ?? String(initialOrder);
  const trimmed = value.trim();
  const parsed = trimmed === "" ? Number.NaN : Number(trimmed);
  const isValid = Number.isInteger(parsed) && parsed >= 0 && parsed <= 10000;
  const isDirty = isValid && parsed !== initialOrder;

  async function saveOrder() {
    if (saving) return;
    if (!isValid) {
      setError("0–10000");
      setDraft(null);
      return;
    }
    if (parsed === initialOrder) {
      setError(null);
      setDraft(null);
      return;
    }

    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(`/api/admin/healthcare/doctors/${doctorId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayOrder: parsed }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Failed to update index.");
        return;
      }
      setDraft(null);
      setSaved(true);
      router.refresh();
      window.setTimeout(() => setSaved(false), 1800);
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-0.5">
      <div className="flex items-center gap-1">
        <input
          aria-label={`Display index for ${doctorName}`}
          className="h-8 w-16 rounded-lg border border-border bg-background px-2 text-center font-mono text-[13px] font-semibold tabular-nums text-foreground transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
          disabled={saving}
          inputMode="numeric"
          max={10000}
          min={0}
          onBlur={() => {
            if (isDirty) void saveOrder();
            else if (draft !== null && isValid) setDraft(null);
          }}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            if (error) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void saveOrder();
            } else if (event.key === "Escape") {
              setDraft(null);
              setError(null);
            }
          }}
          title="Lower number appears first on the Appointment page"
          type="number"
          value={value}
        />
        {saving ? (
          <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
        ) : isDirty ? (
          <button
            aria-label={`Save index for ${doctorName}`}
            className="inline-flex size-7 items-center justify-center rounded-lg border border-emerald-600 bg-emerald-600 text-white transition hover:bg-emerald-700"
            onClick={() => void saveOrder()}
            title="Save index"
            type="button"
          >
            <Check className="size-3.5" />
          </button>
        ) : saved ? (
          <span
            aria-label="Saved"
            className="inline-flex size-7 items-center justify-center text-emerald-600 dark:text-emerald-400"
            title="Saved"
          >
            <Check className="size-3.5" />
          </span>
        ) : null}
      </div>
      {error ? <span className="text-[11px] font-medium text-rose-600">{error}</span> : null}
    </div>
  );
}

export function DoctorRowActions({
  doctor,
  canEdit,
  canDelete,
  compact = false,
}: {
  doctor: {
    id: string;
    name: string;
    code: string;
    status: DoctorStatusValue;
    linkedRecordsCount: number;
    counts: {
      appointments: number;
      clinicalEncounters: number;
      prescriptions: number;
      payouts: number;
    };
  };
  canEdit: boolean;
  canDelete: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [busyStatus, setBusyStatus] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isActive = doctor.status === "ACTIVE";
  const hasLinkedRecords = doctor.linkedRecordsCount > 0;

  async function updateStatus(nextStatus: DoctorStatusValue, closeDialog = false) {
    if (busyStatus || busyDelete) return;
    setBusyStatus(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/admin/healthcare/doctors/${doctor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setActionError(payload?.error ?? "Could not update doctor status.");
        return;
      }
      if (closeDialog) setDeleteOpen(false);
      router.refresh();
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setBusyStatus(false);
    }
  }

  async function handleDelete() {
    if (busyDelete || busyStatus) return;
    setBusyDelete(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/admin/healthcare/doctors/${doctor.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setActionError(payload?.error ?? "Could not delete doctor profile.");
        return;
      }
      setDeleteOpen(false);
      router.refresh();
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setBusyDelete(false);
    }
  }

  const linkedBreakdown = [
    doctor.counts.appointments > 0
      ? `${doctor.counts.appointments} appointment${doctor.counts.appointments === 1 ? "" : "s"}`
      : null,
    doctor.counts.prescriptions > 0
      ? `${doctor.counts.prescriptions} prescription${doctor.counts.prescriptions === 1 ? "" : "s"}`
      : null,
    doctor.counts.clinicalEncounters > 0
      ? `${doctor.counts.clinicalEncounters} clinical encounter${doctor.counts.clinicalEncounters === 1 ? "" : "s"}`
      : null,
    doctor.counts.payouts > 0
      ? `${doctor.counts.payouts} payout${doctor.counts.payouts === 1 ? "" : "s"}`
      : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <>
      <div
        className={
          compact ? "flex w-full items-center gap-2" : "flex items-center justify-end gap-1.5"
        }
      >
        <Link
          className={
            compact
              ? "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-[13px] font-semibold text-foreground transition hover:bg-secondary"
              : "inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
          }
          href={`/admin/healthcare/doctors/${doctor.id}`}
          title="Edit / update doctor profile"
        >
          <Pencil className="size-3.5" />
          Edit
        </Link>

        {canEdit ? (
          <button
            aria-label={isActive ? `Disable ${doctor.name}` : `Enable ${doctor.name}`}
            className={
              compact
                ? `inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition disabled:opacity-60 ${
                    isActive
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  }`
                : `inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12.5px] font-semibold transition disabled:opacity-60 ${
                    isActive
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  }`
            }
            disabled={busyStatus || busyDelete}
            onClick={() => void updateStatus(isActive ? "INACTIVE" : "ACTIVE")}
            title={isActive ? "Disable doctor from public pages" : "Enable doctor publicly"}
            type="button"
          >
            {busyStatus ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : isActive ? (
              <PowerOff className="size-3.5" />
            ) : (
              <Power className="size-3.5" />
            )}
            {isActive ? "Disable" : "Enable"}
          </button>
        ) : null}

        {canDelete ? (
          <button
            aria-label={`Delete ${doctor.name}`}
            className={
              compact
                ? "inline-flex h-9 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                : "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            }
            onClick={() => {
              setActionError(null);
              setDeleteOpen(true);
            }}
            title="Delete doctor"
            type="button"
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : null}
      </div>

      {actionError && !deleteOpen ? (
        <p className="mt-1 text-right text-[11px] font-medium text-rose-600">{actionError}</p>
      ) : null}

      <Dialog onOpenChange={setDeleteOpen} open={deleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {hasLinkedRecords ? "Disable or archive doctor" : "Delete doctor permanently?"}
            </DialogTitle>
            <DialogDescription>
              <strong className="text-foreground">{doctor.name}</strong> (
              <code className="font-mono text-xs">{doctor.code}</code>) · Current status:{" "}
              <span className="font-semibold text-foreground">{doctor.status}</span>
            </DialogDescription>
          </DialogHeader>

          {hasLinkedRecords ? (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-semibold">
                Permanent deletion is locked to protect medical and billing history.
              </p>
              <p>Linked records found: {linkedBreakdown.join(", ")}.</p>
              <p className="text-[12.5px] opacity-90">
                Disable or archive this doctor to hide them from the public Appointment page while
                keeping all records intact.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-[13px] text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
              This will permanently remove the doctor profile, profile photo, and weekly schedules.
              This action cannot be undone.
            </div>
          )}

          {actionError ? (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
              {actionError}
            </div>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-2">
            <button
              className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-background px-4 text-[13px] font-semibold text-foreground transition hover:bg-secondary"
              disabled={busyStatus || busyDelete}
              onClick={() => setDeleteOpen(false)}
              type="button"
            >
              Cancel
            </button>

            {hasLinkedRecords ? (
              <>
                {canEdit && doctor.status !== "INACTIVE" ? (
                  <button
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-500 px-4 text-[13px] font-semibold text-white transition hover:bg-amber-600 disabled:opacity-60"
                    disabled={busyStatus}
                    onClick={() => void updateStatus("INACTIVE", true)}
                    type="button"
                  >
                    {busyStatus ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <PowerOff className="size-3.5" />
                    )}
                    Disable doctor
                  </button>
                ) : null}
                {doctor.status !== "ARCHIVED" ? (
                  <button
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-[13px] font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    disabled={busyStatus}
                    onClick={() => void updateStatus("ARCHIVED", true)}
                    type="button"
                  >
                    {busyStatus ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Archive className="size-3.5" />
                    )}
                    Archive doctor
                  </button>
                ) : null}
              </>
            ) : (
              <button
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-[13px] font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                disabled={busyDelete}
                onClick={() => void handleDelete()}
                type="button"
              >
                {busyDelete ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="size-3.5" />
                )}
                Delete permanently
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
