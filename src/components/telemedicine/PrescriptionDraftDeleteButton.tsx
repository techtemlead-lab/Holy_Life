"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";

export function PrescriptionDraftDeleteButton({
  prescriptionId,
  prescriptionCode,
}: {
  prescriptionId: string;
  prescriptionCode: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        className="rx-pad-rail-delete-btn"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Icon name="close" size={14} />
        Delete draft
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
              onClick={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                aria-labelledby="rx-delete-modal-title"
                aria-modal="true"
                className="w-full max-w-md rounded-2xl border border-rose-200 bg-card p-6 shadow-2xl dark:border-rose-900"
                role="dialog"
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      Permanent action
                    </span>
                    <h3 className="text-lg font-bold tracking-tight text-foreground" id="rx-delete-modal-title">
                      Delete draft {prescriptionCode}?
                    </h3>
                  </div>
                  <button
                    aria-label="Close delete confirmation"
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={() => setOpen(false)}
                    type="button"
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>

                <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
                  This permanently removes the unsigned draft prescription and its medicines. Signed prescriptions cannot be deleted and must be voided instead.
                </p>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
                    onClick={() => setOpen(false)}
                    type="button"
                  >
                    Cancel
                  </button>
                  <form
                    action={`/api/admin/healthcare/prescriptions/${encodeURIComponent(prescriptionId)}/delete`}
                    method="post"
                  >
                    <button
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700"
                      type="submit"
                    >
                      <Icon name="close" size={14} />
                      Confirm delete
                    </button>
                  </form>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
