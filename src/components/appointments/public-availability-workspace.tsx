"use client";

import { Children, type FormEvent, type ReactNode, useState } from "react";
import { Icon } from "@/components/ui/icon";

export function PublicAvailabilityWorkspace({
  children,
  dirtyTitle,
  dirtyDescription,
}: {
  children: ReactNode;
  dirtyTitle: string;
  dirtyDescription?: string;
}) {
  const [selectionDirty, setSelectionDirty] = useState(false);
  const items = Children.toArray(children);
  const selector = items[0] ?? null;
  const currentResult = items.slice(1);

  function handleSelectionChange(event: FormEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement) && !(target instanceof HTMLInputElement)) return;
    if (!target.closest(".appointment-selector-card")) return;
    if (target instanceof HTMLInputElement && target.type !== "date") return;
    setSelectionDirty(true);
  }

  return (
    <div className="appointment-booking-layout appointment-booking-layout-sticky" onChange={handleSelectionChange}>
      {selector}
      {selectionDirty ? (
        <div className="appointment-booking-card" aria-live="polite">
          <div className="appointment-empty-inline">
            <Icon name="calendar" size={21} />
            <div>
              <strong>{dirtyTitle}</strong>
              {dirtyDescription ? <span>{dirtyDescription}</span> : null}
            </div>
          </div>
        </div>
      ) : (
        currentResult
      )}
    </div>
  );
}
