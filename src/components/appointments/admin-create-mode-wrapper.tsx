"use client";

import { useState, type ReactNode } from "react";
import type { ConsultationModeValue, OfflineChamberSession } from "@/lib/appointments/availability";
import { formatDisplayTime } from "@/lib/appointments/time";

export function AdminCreateModeWrapper({
  offlineSessions,
  nextSerial,
  onlineCount,
  children,
}: {
  offlineSessions: OfflineChamberSession[];
  nextSerial: number;
  onlineCount: number;
  children: ReactNode;
}) {
  const defaultMode: ConsultationModeValue =
    offlineSessions.some((session) => session.remaining > 0) || onlineCount === 0
      ? "OFFLINE"
      : "ONLINE";
  const [mode, setMode] = useState<ConsultationModeValue>(defaultMode);
  const [chamberStart, setChamberStart] = useState<string>(
    offlineSessions.find((session) => session.remaining > 0)?.startTime ??
      offlineSessions[0]?.startTime ??
      "",
  );
  const activeChamber =
    offlineSessions.find((session) => session.startTime === chamberStart) ??
    offlineSessions[0] ??
    null;

  return (
    <div className="space-y-4">
      <label className="form-field">
        <span>Consultation mode</span>
        <select
          name="consultationMode"
          onChange={(event) => setMode(event.currentTarget.value as ConsultationModeValue)}
          value={mode}
        >
          <option value="OFFLINE">Offline Chamber (Serial queue #{nextSerial})</option>
          <option value="ONLINE">Online Video (Select time slot · {onlineCount} open)</option>
        </select>
      </label>

      {mode === "OFFLINE" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20">
          {activeChamber ? (
            <>
              {offlineSessions.length > 1 ? (
                <label className="form-field mb-2">
                  <span>Chamber session</span>
                  <select
                    name="startTime"
                    onChange={(event) => setChamberStart(event.currentTarget.value)}
                    value={chamberStart}
                  >
                    {offlineSessions.map((session) => (
                      <option key={session.startTime} value={session.startTime}>
                        {formatDisplayTime(session.startTime)} – {formatDisplayTime(session.endTime)} ({session.remaining} spots left)
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <input name="startTime" type="hidden" value={activeChamber.startTime} />
              )}
              <strong className="block font-semibold text-emerald-900 dark:text-emerald-200">
                Chamber hours: {formatDisplayTime(activeChamber.startTime)} – {formatDisplayTime(activeChamber.endTime)}
              </strong>
              <span className="mt-1 block text-emerald-800/90 dark:text-emerald-300/90">
                Queue serial #{nextSerial} will be assigned automatically upon creation.
              </span>
            </>
          ) : (
            <span className="text-amber-800 dark:text-amber-200">
              No offline chamber session configured for this date. Switch to Online Video if available.
            </span>
          )}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
