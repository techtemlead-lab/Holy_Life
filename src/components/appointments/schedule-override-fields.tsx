"use client";

import { useState } from "react";

type OverrideKind = "LEAVE" | "BLOCKED" | "AVAILABLE";
type ScheduleConsultationMode = "BOTH" | "OFFLINE" | "ONLINE";

export function ScheduleOverrideFields({
  initialConsultationMode = "BOTH",
  initialDate,
  initialEndTime,
  initialKind,
  initialMaxPatients,
  initialSlotMinutes,
  initialStartTime,
  minDate,
}: {
  initialConsultationMode?: ScheduleConsultationMode;
  initialDate: string;
  initialEndTime: string;
  initialKind: OverrideKind;
  initialMaxPatients: number;
  initialSlotMinutes: number;
  initialStartTime: string;
  minDate: string;
}) {
  const [kind, setKind] = useState<OverrideKind>(initialKind);
  const [consultationMode, setConsultationMode] = useState<ScheduleConsultationMode>(initialConsultationMode);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [slotMinutes, setSlotMinutes] = useState(String(initialSlotMinutes));
  const [maxPatients, setMaxPatients] = useState(String(initialMaxPatients));

  const showsTimeRange = kind === "BLOCKED" || kind === "AVAILABLE";
  const showsCapacity = kind === "AVAILABLE";

  return (
    <div className="schedule-override-fieldset">
      <div className="admin-form-grid schedule-override-primary-grid">
        <label className="form-field">
          <span>Date</span>
          <input defaultValue={initialDate} min={minDate} name="date" required type="date" />
        </label>
        <label className="form-field">
          <span>Override type</span>
          <select
            name="kind"
            onChange={(event) => setKind(event.currentTarget.value as OverrideKind)}
            value={kind}
          >
            <option value="LEAVE">Full-day leave</option>
            <option value="BLOCKED">Block full day or time range</option>
            <option value="AVAILABLE">Special available window</option>
          </select>
        </label>
      </div>

      <div className="schedule-override-mode-note" role="status">
        {kind === "LEAVE" ? (
          <span>Full-day leave needs only the date and an optional note.</span>
        ) : kind === "BLOCKED" ? (
          <span>Leave both times empty to block the full day, or enter a start and end time for a partial block.</span>
        ) : (
          <span>Special availability lets you open Offline chamber serials, Online video slots, or Both.</span>
        )}
      </div>

      {showsTimeRange ? (
        <div className={`admin-form-grid schedule-override-details-grid${showsCapacity ? " schedule-override-details-grid-available" : " schedule-override-details-grid-blocked"}`}>
          <label className="form-field">
            <span>Start time{kind === "BLOCKED" ? " (optional)" : ""}</span>
            <input
              name="startTime"
              onChange={(event) => setStartTime(event.currentTarget.value)}
              required={kind === "AVAILABLE"}
              type="time"
              value={startTime}
            />
          </label>
          <label className="form-field">
            <span>End time{kind === "BLOCKED" ? " (optional)" : ""}</span>
            <input
              name="endTime"
              onChange={(event) => setEndTime(event.currentTarget.value)}
              required={kind === "AVAILABLE"}
              type="time"
              value={endTime}
            />
          </label>
          {showsCapacity ? (
            <>
              <label className="form-field">
                <span>Consultation mode</span>
                <select
                  name="consultationMode"
                  onChange={(event) => setConsultationMode(event.currentTarget.value as ScheduleConsultationMode)}
                  value={consultationMode}
                >
                  <option value="BOTH">Both (Offline &amp; Online)</option>
                  <option value="OFFLINE">Offline Chamber only</option>
                  <option value="ONLINE">Online Video only</option>
                </select>
              </label>
              <label className="form-field">
                <span>Slot duration</span>
                <input
                  max="240"
                  min="5"
                  name="slotMinutes"
                  onChange={(event) => setSlotMinutes(event.currentTarget.value)}
                  required
                  type="number"
                  value={slotMinutes}
                />
              </label>
              <label className="form-field">
                <span>Capacity (slot / chamber)</span>
                <input
                  max="200"
                  min="1"
                  name="maxPatients"
                  onChange={(event) => setMaxPatients(event.currentTarget.value)}
                  required
                  type="number"
                  value={maxPatients}
                />
              </label>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
