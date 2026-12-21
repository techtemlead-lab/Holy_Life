"use client";

import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type PatientHistorySummary = {
  patientId: string;
  patientName: string;
  patientCode: string;
  phone: string;
  bloodGroup?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  currentMedications?: string | null;
};

export function PatientHistoryModal({
  patient,
  onClose,
}: {
  patient: PatientHistorySummary | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!patient) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [patient, onClose]);

  if (!patient || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card
        aria-label={`Clinical summary for ${patient.patientName}`}
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto border-border bg-card p-5 shadow-xl sm:p-6"
        role="dialog"
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1">
            <span className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {patient.patientCode} · {patient.phone}
            </span>
            <h3 className="text-lg font-semibold tracking-tight text-foreground">{patient.patientName}</h3>
            <p className="text-sm text-muted-foreground">
              {patient.bloodGroup ? `Blood group: ${patient.bloodGroup}` : "Clinical summary"}
            </p>
          </div>
          <button
            aria-label="Close clinical history modal"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div className="rx-pad-allergy-alert flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
            <Icon name="shield" size={17} />
            <div>
              <strong className="block font-semibold">Drug Allergies</strong>
              <span>{patient.allergies || "None reported"}</span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <strong className="block font-semibold text-foreground">Chronic conditions</strong>
            <p className="mt-0.5 text-muted-foreground">{patient.chronicConditions || "Not recorded"}</p>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <strong className="block font-semibold text-foreground">Current medications</strong>
            <p className="mt-0.5 text-muted-foreground">{patient.currentMedications || "Not recorded"}</p>
          </div>

          <div className="admin-form-actions pt-2">
            <button className={cn(buttonVariants({ variant: "outline" }))} onClick={onClose} type="button">
              Close
            </button>
            <Link
              className={cn(buttonVariants())}
              href={`/admin/healthcare/patients/${encodeURIComponent(patient.patientId)}`}
            >
              Open full record
            </Link>
          </div>
        </div>
      </Card>
    </div>,
    document.body,
  );
}
