"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  DoctorPrescriptionPad,
  type PadAppointmentOption,
  type PadDoctorInfo,
  type PadPatientInfo,
} from "@/components/telemedicine/DoctorPrescriptionPad";
import { Icon } from "@/components/ui/icon";
import type { PrescriptionFormLibrary } from "@/lib/clinical/prescription-library";

export function PrescriptionPadModal({
  open,
  onClose,
  library,
  appointments,
  defaultDoctor,
  defaultPatient,
  todayLabel,
  canCreatePrescription,
  initialAppointmentId,
  returnTo,
}: {
  open: boolean;
  onClose: () => void;
  library: PrescriptionFormLibrary;
  appointments: PadAppointmentOption[];
  defaultDoctor: PadDoctorInfo;
  defaultPatient?: PadPatientInfo;
  todayLabel: string;
  canCreatePrescription: boolean;
  initialAppointmentId?: string;
  returnTo?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="rx-pad-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        aria-label="Prescription Pad Mode"
        aria-modal="true"
        className="rx-pad-modal"
        role="dialog"
      >
        <div className="rx-pad-modal-topbar no-print">
          <div className="rx-pad-modal-title">
            <span className="clinical-stat-icon clinical-stat-tone-health" aria-hidden="true">
              <Icon name="clipboard" size={17} />
            </span>
            <div>
              <strong>Digital Prescription Pad Mode</strong>
              <span>A4 2-column clinical notepad connected to Holy Life medicine &amp; template library</span>
            </div>
          </div>
          <button
            aria-label="Close prescription pad modal"
            className="ui-button ui-button-quiet"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="rx-pad-modal-body">
          <DoctorPrescriptionPad
            appointments={appointments}
            canCreatePrescription={canCreatePrescription}
            defaultDoctor={defaultDoctor}
            defaultPatient={defaultPatient}
            initialAppointmentId={initialAppointmentId}
            library={library}
            returnTo={returnTo}
            todayLabel={todayLabel}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function PrescriptionPadModalTrigger({
  library,
  appointments,
  defaultDoctor,
  defaultPatient,
  todayLabel,
  canCreatePrescription,
  initialAppointmentId,
  returnTo,
  variant = "primary",
  label = "Fullscreen Pad Mode",
}: {
  library: PrescriptionFormLibrary;
  appointments: PadAppointmentOption[];
  defaultDoctor: PadDoctorInfo;
  defaultPatient?: PadPatientInfo;
  todayLabel: string;
  canCreatePrescription: boolean;
  initialAppointmentId?: string;
  returnTo?: string;
  variant?: "primary" | "secondary";
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        className={`ui-button ui-button-${variant}`}
        onClick={() => setOpen(true)}
        type="button"
      >
        <Icon name="clipboard" size={variant === "secondary" ? 14 : 16} />
        {label}
      </button>

      <PrescriptionPadModal
        appointments={appointments}
        canCreatePrescription={canCreatePrescription}
        defaultDoctor={defaultDoctor}
        defaultPatient={defaultPatient}
        initialAppointmentId={initialAppointmentId}
        library={library}
        onClose={() => setOpen(false)}
        open={open}
        returnTo={returnTo}
        todayLabel={todayLabel}
      />
    </>
  );
}
