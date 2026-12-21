"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  PrescriptionPrintSheet,
  type PrescriptionPrintViewData,
} from "@/components/clinical/prescription-print-view";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export function DirectPrintPrescriptionButton({
  prescriptionId,
  initialData,
  label = "Print",
  className,
  showIcon = false,
}: {
  prescriptionId: string;
  initialData?: PrescriptionPrintViewData;
  label?: string;
  className?: string;
  showIcon?: boolean;
}) {
  const [printData, setPrintData] = useState<PrescriptionPrintViewData | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);

  useEffect(() => {
    if (!printData) return;

    let cancelled = false;
    let rafId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const handleAfterPrint = () => {
      if (!cancelled) setPrintData(null);
    };

    window.addEventListener("afterprint", handleAfterPrint, { once: true });

    const triggerPrint = () => {
      if (cancelled) return;
      timerId = setTimeout(() => {
        if (!cancelled) {
          window.print();
        }
      }, 80);
    };

    rafId = window.requestAnimationFrame(() => {
      if (typeof document !== "undefined" && document.fonts?.ready) {
        document.fonts.ready.then(triggerPrint).catch(triggerPrint);
      } else {
        triggerPrint();
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", handleAfterPrint);
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, [printData]);

  const handleClick = async () => {
    if (isPreparing) return;

    if (initialData) {
      setPrintData(initialData);
      return;
    }

    setIsPreparing(true);
    try {
      const response = await fetch(
        `/api/dashboard/healthcare/prescriptions/${encodeURIComponent(prescriptionId)}/print-data`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as { prescription?: PrescriptionPrintViewData };
      if (payload.prescription) {
        setPrintData(payload.prescription);
      }
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <>
      <button
        className={cn("cursor-pointer", className)}
        disabled={isPreparing}
        onClick={handleClick}
        type="button"
      >
        {showIcon ? <Icon name="file" size={14} /> : null}
        {isPreparing ? "Preparing..." : label}
      </button>

      {printData && typeof document !== "undefined"
        ? createPortal(
            <div aria-hidden="true" className="rx-direct-print-portal">
              <style>{`@media print { @page { size: A4 portrait; margin: 0; } body > *:not(.rx-direct-print-portal) { display: none !important; } .rx-direct-print-portal { display: block !important; position: static !important; width: 100% !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; } }`}</style>
              <PrescriptionPrintSheet prescription={printData} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
