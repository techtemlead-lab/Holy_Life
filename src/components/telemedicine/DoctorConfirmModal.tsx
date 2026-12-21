"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type DoctorConfirmAppointmentSummary = {
  id: string;
  code: string;
  patientName: string;
  serviceType: string;
};

export function DoctorConfirmModal({
  appointment,
  onClose,
}: {
  appointment: DoctorConfirmAppointmentSummary | null;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!appointment) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appointment, onClose]);

  if (!appointment || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card
        aria-label={`Confirm ${appointment.code}`}
        aria-modal="true"
        className="w-full max-w-lg border-border bg-card p-5 shadow-xl sm:p-6"
        role="dialog"
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1">
            <span className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {appointment.code} · {appointment.serviceType}
            </span>
            <h3 className="text-lg font-semibold tracking-tight text-foreground">Confirm appointment</h3>
            <p className="text-sm text-muted-foreground">Patient: {appointment.patientName}</p>
          </div>
          <button
            aria-label="Close modal"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form
          action={`/api/admin/healthcare/appointments/${encodeURIComponent(appointment.id)}/status`}
          className="admin-form-stack"
          method="post"
        >
          <input name="status" type="hidden" value="CONFIRMED" />
          <label className="form-field">
            <span>Internal note (optional)</span>
            <textarea
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional instructions before clinic arrival"
              rows={2}
              value={note}
            />
          </label>
          <div className="admin-form-actions">
            <button className={cn(buttonVariants({ variant: "outline" }))} onClick={onClose} type="button">
              Cancel
            </button>
            <button className={cn(buttonVariants())} type="submit">
              Confirm appointment
            </button>
          </div>
        </form>
      </Card>
    </div>,
    document.body,
  );
}
