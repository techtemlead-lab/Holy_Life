import { addMinutes, timeToMinutes, weekdayForDateInput } from "@/lib/appointments/time";

export type ConsultationModeValue = "OFFLINE" | "ONLINE";
export type ScheduleConsultationModeValue = "BOTH" | "OFFLINE" | "ONLINE";

export type ScheduleWindow = {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  maxPatients: number;
  consultationMode?: ScheduleConsultationModeValue;
  breakStart?: string | null;
  breakEnd?: string | null;
  isActive: boolean;
};

export type AvailabilityOverride = {
  kind: "AVAILABLE" | "BLOCKED" | "LEAVE";
  startTime?: string | null;
  endTime?: string | null;
  slotMinutes?: number | null;
  maxPatients?: number | null;
  consultationMode?: ScheduleConsultationModeValue | null;
};

export type AppointmentCapacityStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type ExistingBooking = {
  startTime: string;
  status: AppointmentCapacityStatus;
  consultationMode?: ConsultationModeValue;
  serialNumber?: number | null;
};

export type AppointmentSlot = {
  startTime: string;
  endTime: string;
  capacity: number;
  booked: number;
  available: number;
};

export type OfflineChamberSession = {
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
  capacity: number;
  confirmedCount: number;
  totalBooked: number;
  remaining: number;
  nextSerial: number;
};

const OCCUPYING_STATUSES = new Set<AppointmentCapacityStatus>([
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
]);

const ACTIVE_QUEUE_STATUSES = new Set<AppointmentCapacityStatus>([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
]);

export function scheduleSupportsMode(
  scheduleMode: ScheduleConsultationModeValue | null | undefined,
  targetMode: ConsultationModeValue,
): boolean {
  if (!scheduleMode || scheduleMode === "BOTH") return true;
  return scheduleMode === targetMode;
}

export function appointmentConsumesCapacity(status: AppointmentCapacityStatus): boolean {
  return OCCUPYING_STATUSES.has(status);
}

export function nextCapacitySlotNumber(
  appointments: Array<{ slotNumber: number; status: AppointmentCapacityStatus }>,
  capacity: number,
): number | null {
  const normalizedCapacity = normalizeCapacity(capacity);
  const occupied = new Set(
    appointments
      .filter((appointment) => appointmentConsumesCapacity(appointment.status))
      .map((appointment) => appointment.slotNumber)
      .filter((slotNumber) => slotNumber > 0 && slotNumber <= normalizedCapacity),
  );
  for (let slotNumber = 1; slotNumber <= normalizedCapacity; slotNumber += 1) {
    if (!occupied.has(slotNumber)) return slotNumber;
  }
  return null;
}

export function nextFreePositiveSlotNumber(appointments: Array<{ slotNumber: number }>): number {
  const used = new Set(appointments.map((appointment) => appointment.slotNumber));
  let slotNumber = 1;
  while (used.has(slotNumber)) slotNumber += 1;
  return slotNumber;
}

export function nextNonCapacitySlotNumber(appointments: Array<{ slotNumber: number }>): number {
  const used = new Set(appointments.map((appointment) => appointment.slotNumber));
  let slotNumber = -1;
  while (used.has(slotNumber)) slotNumber -= 1;
  return slotNumber;
}

function overlapsBreak(start: number, end: number, breakStart?: string | null, breakEnd?: string | null): boolean {
  if (!breakStart || !breakEnd) return false;
  const breakStartMinutes = timeToMinutes(breakStart);
  const breakEndMinutes = timeToMinutes(breakEnd);
  return start < breakEndMinutes && end > breakStartMinutes;
}

function normalizeCapacity(value: number | null | undefined): number {
  return Math.max(1, Math.min(200, Math.trunc(value ?? 1)));
}

function normalizeSlotMinutes(value: number | null | undefined): number {
  return Math.max(5, Math.min(240, Math.trunc(value ?? 30)));
}

function resolveWindows(input: {
  date: string;
  schedules: ScheduleWindow[];
  overrides: AvailabilityOverride[];
  mode?: ConsultationModeValue;
}): ScheduleWindow[] {
  const availableOverrides = input.overrides.filter(
    (item): item is AvailabilityOverride & { startTime: string; endTime: string } =>
      item.kind === "AVAILABLE" &&
      Boolean(item.startTime && item.endTime) &&
      (!input.mode || scheduleSupportsMode(item.consultationMode, input.mode)),
  );
  if (availableOverrides.length) {
    return availableOverrides.map((item, index) => ({
      id: `override-${index}`,
      weekday: weekdayForDateInput(input.date),
      startTime: item.startTime,
      endTime: item.endTime,
      slotMinutes: normalizeSlotMinutes(item.slotMinutes),
      maxPatients: normalizeCapacity(item.maxPatients),
      consultationMode: item.consultationMode ?? "BOTH",
      breakStart: null,
      breakEnd: null,
      isActive: true,
    }));
  }

  return input.schedules.filter(
    (item) =>
      item.isActive &&
      item.weekday === weekdayForDateInput(input.date) &&
      (!input.mode || scheduleSupportsMode(item.consultationMode, input.mode)),
  );
}

export function buildAppointmentSlots(input: {
  date: string;
  schedules: ScheduleWindow[];
  overrides?: AvailabilityOverride[];
  bookings?: ExistingBooking[];
  mode?: ConsultationModeValue;
  nowDate?: string;
  nowMinutes?: number;
}): AppointmentSlot[] {
  const overrides = input.overrides ?? [];
  const blockingOverride = overrides.find(
    (item) => item.kind === "LEAVE" || (item.kind === "BLOCKED" && !item.startTime),
  );
  if (blockingOverride) return [];

  const windows = resolveWindows({
    date: input.date,
    schedules: input.schedules,
    overrides,
    mode: input.mode,
  });

  const blockedRanges = overrides
    .filter(
      (item): item is AvailabilityOverride & { startTime: string; endTime: string } =>
        item.kind === "BLOCKED" && Boolean(item.startTime && item.endTime),
    )
    .map((item) => ({ start: timeToMinutes(item.startTime), end: timeToMinutes(item.endTime) }));

  const bookingCounts = new Map<string, number>();
  for (const booking of input.bookings ?? []) {
    if (!appointmentConsumesCapacity(booking.status)) continue;
    if (input.mode === "ONLINE" && booking.consultationMode === "OFFLINE") continue;
    bookingCounts.set(booking.startTime, (bookingCounts.get(booking.startTime) ?? 0) + 1);
  }

  const filterPastToday = Boolean(
    input.nowDate && input.nowMinutes !== undefined && input.date === input.nowDate,
  );
  const nowMinutes = input.nowMinutes ?? 0;

  const slots = new Map<string, AppointmentSlot>();
  for (const window of windows) {
    const start = timeToMinutes(window.startTime);
    const end = timeToMinutes(window.endTime);
    const slotMinutes = normalizeSlotMinutes(window.slotMinutes);
    const capacity = normalizeCapacity(window.maxPatients);
    if (end <= start) continue;

    for (let cursor = start; cursor + slotMinutes <= end; cursor += slotMinutes) {
      const slotEnd = cursor + slotMinutes;
      if (filterPastToday && cursor < nowMinutes) continue;
      if (overlapsBreak(cursor, slotEnd, window.breakStart, window.breakEnd)) continue;
      if (blockedRanges.some((range) => cursor < range.end && slotEnd > range.start)) continue;
      const startTime = addMinutes("00:00", cursor);
      const endTime = addMinutes("00:00", slotEnd);
      const booked = bookingCounts.get(startTime) ?? 0;
      const existing = slots.get(startTime);
      const nextCapacity = Math.max(existing?.capacity ?? 0, capacity);
      slots.set(startTime, {
        startTime,
        endTime,
        capacity: nextCapacity,
        booked,
        available: Math.max(0, nextCapacity - booked),
      });
    }
  }

  return [...slots.values()].sort((left, right) => left.startTime.localeCompare(right.startTime));
}

export function buildOfflineChamberSessions(input: {
  date: string;
  schedules: ScheduleWindow[];
  overrides?: AvailabilityOverride[];
  bookings?: ExistingBooking[];
  nowDate?: string;
  nowMinutes?: number;
}): OfflineChamberSession[] {
  const overrides = input.overrides ?? [];
  const blockingOverride = overrides.find(
    (item) => item.kind === "LEAVE" || (item.kind === "BLOCKED" && !item.startTime),
  );
  if (blockingOverride) return [];

  const windows = resolveWindows({
    date: input.date,
    schedules: input.schedules,
    overrides,
    mode: "OFFLINE",
  });

  const filterPastToday = Boolean(
    input.nowDate && input.nowMinutes !== undefined && input.date === input.nowDate,
  );
  const nowMinutes = input.nowMinutes ?? 0;

  const bookings = input.bookings ?? [];
  let maxSerial = 0;
  for (const booking of bookings) {
    if (typeof booking.serialNumber === "number" && booking.serialNumber > maxSerial) {
      maxSerial = booking.serialNumber;
    }
  }
  const nextSerial = maxSerial + 1;

  const sessionMap = new Map<string, OfflineChamberSession>();
  for (const window of windows) {
    const start = timeToMinutes(window.startTime);
    const end = timeToMinutes(window.endTime);
    if (end <= start) continue;
    if (filterPastToday && end <= nowMinutes) continue;

    // For a chamber serial session, capacity represents total chamber serials in the window rather than 1 per slot.
    const slotCountInWindow = Math.max(1, Math.floor((end - start) / normalizeSlotMinutes(window.slotMinutes)));
    const configuredMax = normalizeCapacity(window.maxPatients);
    const chamberCapacity =
      window.consultationMode === "OFFLINE" && configuredMax > 1
        ? configuredMax
        : Math.min(200, Math.max(configuredMax, slotCountInWindow * configuredMax, 30));

    let confirmedCount = 0;
    let totalBooked = 0;
    for (const booking of bookings) {
      if (booking.startTime !== window.startTime) continue;
      if (booking.consultationMode && booking.consultationMode !== "OFFLINE") continue;
      if (ACTIVE_QUEUE_STATUSES.has(booking.status)) totalBooked += 1;
      if (appointmentConsumesCapacity(booking.status)) confirmedCount += 1;
    }

    const key = `${window.startTime}-${window.endTime}`;
    const existing = sessionMap.get(key);
    const mergedCapacity = Math.max(existing?.capacity ?? 0, chamberCapacity);
    sessionMap.set(key, {
      startTime: window.startTime,
      endTime: window.endTime,
      breakStart: window.breakStart ?? null,
      breakEnd: window.breakEnd ?? null,
      capacity: mergedCapacity,
      confirmedCount,
      totalBooked,
      remaining: Math.max(0, mergedCapacity - confirmedCount),
      nextSerial,
    });
  }

  return [...sessionMap.values()].sort((left, right) => left.startTime.localeCompare(right.startTime));
}

export function findOfflineChamberSession(
  sessions: OfflineChamberSession[],
  startTime?: string | null,
): OfflineChamberSession | null {
  if (startTime) {
    const exact = sessions.find((session) => session.startTime === startTime);
    if (exact) return exact;
  }
  return sessions.find((session) => session.remaining > 0) ?? sessions[0] ?? null;
}

export function findSlot(slots: AppointmentSlot[], startTime: string): AppointmentSlot | null {
  return slots.find((slot) => slot.startTime === startTime) ?? null;
}
