"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Save, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const FEE_PRESETS = [500, 800, 1000, 1200, 1500, 2000] as const;

type DoctorVisitingFeeCardProps = {
  doctorId: string;
  doctorName: string;
  departmentName?: string | null;
  initialConsultationFee: number;
  initialFollowUpFee: number;
  returnTo?: string;
  compact?: boolean;
};

function formatBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

export function DoctorVisitingFeeCard({
  doctorId,
  doctorName,
  departmentName,
  initialConsultationFee,
  initialFollowUpFee,
  returnTo,
  compact = false,
}: DoctorVisitingFeeCardProps) {
  const router = useRouter();
  const [savedConsultationFee, setSavedConsultationFee] = useState(initialConsultationFee);
  const [savedFollowUpFee, setSavedFollowUpFee] = useState(initialFollowUpFee);
  const [consultationFee, setConsultationFee] = useState(String(initialConsultationFee));
  const [followUpFee, setFollowUpFee] = useState(String(initialFollowUpFee));
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(
    null,
  );

  const numericConsultation = Number(consultationFee);
  const numericFollowUp = Number(followUpFee);
  const isDirty =
    consultationFee.trim() !== String(savedConsultationFee) ||
    followUpFee.trim() !== String(savedFollowUpFee);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (consultationFee.trim() === "" || !Number.isFinite(numericConsultation) || numericConsultation < 0) {
      setFeedback({ kind: "error", message: "Enter a valid non-negative visiting fee." });
      return;
    }
    if (followUpFee.trim() === "" || !Number.isFinite(numericFollowUp) || numericFollowUp < 0) {
      setFeedback({ kind: "error", message: "Enter a valid non-negative follow-up fee." });
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/admin/healthcare/doctors/${encodeURIComponent(doctorId)}/fees`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          consultationFee: numericConsultation,
          followUpFee: numericFollowUp,
          returnTo,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        consultationFee?: number;
        followUpFee?: number;
        message?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          message: payload?.error ?? "Could not update visiting fees. Please try again.",
        });
        return;
      }

      const nextConsultation = Number(payload.consultationFee ?? numericConsultation);
      const nextFollowUp = Number(payload.followUpFee ?? numericFollowUp);
      setSavedConsultationFee(nextConsultation);
      setSavedFollowUpFee(nextFollowUp);
      setConsultationFee(String(nextConsultation));
      setFollowUpFee(String(nextFollowUp));
      setFeedback({
        kind: "success",
        message: `Saved! New bookings will now charge ${formatBdt(nextConsultation)} (follow-up ${formatBdt(nextFollowUp)}).`,
      });
      router.refresh();
    } catch {
      setFeedback({
        kind: "error",
        message: "Network error while saving visiting fees.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card
      aria-label="Visiting and consultation fees"
      className={
        compact
          ? "border-emerald-200/70 bg-card p-4 shadow-xs dark:border-emerald-900/40"
          : "border-emerald-200/70 bg-card p-5 shadow-xs dark:border-emerald-900/40"
      }
      data-doctor-visiting-fee-card="true"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 pb-3.5">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Stethoscope className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Visiting &amp; consultation fees
              </h2>
              {departmentName ? (
                <Badge className="border-emerald-200/80 bg-emerald-50 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200" variant="outline">
                  {departmentName}
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Set the live booking fee for <strong>{doctorName}</strong> (online video &amp; chamber visits).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-emerald-900 tabular-nums dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200">
            <span className="font-normal text-emerald-700 dark:text-emerald-300">New visit</span>
            {formatBdt(savedConsultationFee)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold text-foreground tabular-nums">
            <span className="font-normal text-muted-foreground">Follow-up</span>
            {formatBdt(savedFollowUpFee)}
          </span>
        </div>
      </div>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
          <label className="block space-y-1.5 md:col-span-4">
            <span className="block text-xs font-semibold text-foreground">
              New consultation / visiting fee
            </span>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 text-xs font-semibold text-muted-foreground">
                ৳
              </span>
              <input
                aria-label="New consultation or visiting fee"
                className="h-10 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-sm font-semibold text-foreground tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                inputMode="decimal"
                max={100000}
                min={0}
                name="consultationFee"
                onChange={(event) => {
                  setConsultationFee(event.target.value);
                  setFeedback(null);
                }}
                placeholder="1000"
                required
                step="1"
                type="number"
                value={consultationFee}
              />
            </div>
          </label>

          <label className="block space-y-1.5 md:col-span-4">
            <span className="block text-xs font-semibold text-foreground">Follow-up visit fee</span>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 text-xs font-semibold text-muted-foreground">
                ৳
              </span>
              <input
                aria-label="Follow-up visit fee"
                className="h-10 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-sm font-semibold text-foreground tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                inputMode="decimal"
                max={100000}
                min={0}
                name="followUpFee"
                onChange={(event) => {
                  setFollowUpFee(event.target.value);
                  setFeedback(null);
                }}
                placeholder="500"
                required
                step="1"
                type="number"
                value={followUpFee}
              />
            </div>
          </label>

          <div className="flex items-center gap-2 md:col-span-4 md:justify-end">
            {isDirty ? (
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                disabled={isSaving}
                onClick={() => {
                  setConsultationFee(String(savedConsultationFee));
                  setFollowUpFee(String(savedFollowUpFee));
                  setFeedback(null);
                }}
                type="button"
              >
                Reset
              </button>
            ) : null}
            <button
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-xs font-semibold !text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
              disabled={isSaving}
              style={{ color: "#ffffff" }}
              type="submit"
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-3.5" />
                  Save visiting fees
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-muted-foreground">Quick presets:</span>
            {FEE_PRESETS.map((preset) => {
              const active = Number(consultationFee) === preset;
              return (
                <button
                  className={
                    active
                      ? "cursor-pointer rounded-full border border-emerald-700 bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold !text-white transition"
                      : "cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition hover:border-emerald-500/60 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30"
                  }
                  key={preset}
                  onClick={() => {
                    setConsultationFee(String(preset));
                    setFeedback(null);
                  }}
                  style={active ? { color: "#ffffff" } : undefined}
                  type="button"
                >
                  {formatBdt(preset)}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Applies immediately to new bookings. Existing appointments keep their original fee.
          </p>
        </div>

        {feedback ? (
          <div
            className={
              feedback.kind === "success"
                ? "flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                : "flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            }
            role="status"
          >
            {feedback.kind === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
            ) : (
              <AlertCircle className="size-4 shrink-0 text-rose-700 dark:text-rose-300" />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
