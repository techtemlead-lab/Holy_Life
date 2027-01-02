import { isValidBangladeshPhone, isValidEmail, normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { addDaysToDateInput, compareDateInputs, isDateInput, isTimeValue, todayInDhaka } from "@/lib/appointments/time";
import type { ConsultationModeValue, ScheduleConsultationModeValue } from "@/lib/appointments/availability";

export type AppointmentFormInput = {
  doctorId: string;
  date: string;
  consultationMode: ConsultationModeValue;
  startTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string | null;
  serviceType: string;
  reason: string | null;
};

function cleanSingleLine(value: FormDataEntryValue | null, maxLength: number): string {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function cleanMultiline(value: FormDataEntryValue | null, maxLength: number): string {
  return String(value ?? "").trim().replace(/\r\n/g, "\n").slice(0, maxLength);
}

export function readConsultationMode(raw: string): ConsultationModeValue {
  return raw.trim().toUpperCase() === "ONLINE" ? "ONLINE" : "OFFLINE";
}

export function readScheduleConsultationMode(raw: string): ScheduleConsultationModeValue {
  const upper = raw.trim().toUpperCase();
  if (upper === "OFFLINE" || upper === "ONLINE") return upper;
  return "BOTH";
}

export function readAppointmentForm(form: FormData): AppointmentFormInput {
  const emailRaw = cleanSingleLine(form.get("patientEmail"), 254);
  return {
    doctorId: cleanSingleLine(form.get("doctorId"), 100),
    date: cleanSingleLine(form.get("date"), 10),
    consultationMode: readConsultationMode(cleanSingleLine(form.get("consultationMode"), 20)),
    startTime: cleanSingleLine(form.get("startTime"), 5),
    patientName: cleanSingleLine(form.get("patientName"), 100),
    patientPhone: normalizePhone(cleanSingleLine(form.get("patientPhone"), 30)),
    patientEmail: emailRaw ? normalizeEmail(emailRaw) : null,
    serviceType: cleanSingleLine(form.get("serviceType"), 80) || "Consultation",
    reason: cleanMultiline(form.get("reason"), 1000) || null,
  };
}

export function validateAppointmentForm(input: AppointmentFormInput, options?: { allowToday?: boolean; maxAdvanceDays?: number }): string | null {
  if (!input.doctorId) return "Select a doctor.";
  if (!isDateInput(input.date)) return "Select a valid appointment date.";
  if (input.consultationMode === "ONLINE" && !isTimeValue(input.startTime)) {
    return "Select an available online appointment time.";
  }
  if (input.consultationMode === "OFFLINE" && input.startTime && !isTimeValue(input.startTime)) {
    return "Select a valid chamber session.";
  }
  if (input.patientName.length < 2) return "Enter the patient name.";
  if (!isValidBangladeshPhone(input.patientPhone)) return "Enter a valid Bangladesh mobile number.";
  if (input.patientEmail && !isValidEmail(input.patientEmail)) return "Enter a valid email address.";
  const today = todayInDhaka();
  const minimum = options?.allowToday === false ? addDaysToDateInput(today, 1) : today;
  if (compareDateInputs(input.date, minimum) < 0) return "The appointment date cannot be in the past.";
  const maximum = addDaysToDateInput(today, options?.maxAdvanceDays ?? 90);
  if (compareDateInputs(input.date, maximum) > 0) return `Appointments can be booked up to ${options?.maxAdvanceDays ?? 90} days ahead.`;
  return null;
}

export const ONLINE_CONSULTATION_CHANNELS = [
  "IN_APP",
  "ZOOM",
  "GOOGLE_MEET",
  "WHATSAPP",
  "OTHER",
] as const;

export type OnlineConsultationChannel = (typeof ONLINE_CONSULTATION_CHANNELS)[number];

export function readOnlineConsultationChannel(raw: string): OnlineConsultationChannel | null {
  const upper = raw.trim().toUpperCase();
  return (ONLINE_CONSULTATION_CHANNELS as readonly string[]).includes(upper)
    ? (upper as OnlineConsultationChannel)
    : null;
}

export function consultationChannelLabel(channel: OnlineConsultationChannel): string {
  switch (channel) {
    case "IN_APP":
      return "In-App Video Call";
    case "ZOOM":
      return "Zoom";
    case "GOOGLE_MEET":
      return "Google Meet";
    case "WHATSAPP":
      return "WhatsApp";
    case "OTHER":
      return "Other Meeting Link";
  }
}

export function detectConsultationChannel(url: string | null | undefined): OnlineConsultationChannel {
  if (!url || !url.trim()) return "IN_APP";
  const lower = url.toLowerCase();
  if (lower.includes("zoom.us") || lower.includes("zoom.com")) return "ZOOM";
  if (lower.includes("meet.google.com")) return "GOOGLE_MEET";
  if (lower.includes("wa.me") || lower.includes("whatsapp.com")) return "WHATSAPP";
  return "OTHER";
}

export function validateMeetingUrl(
  raw: string,
  options?: { required?: boolean; channel?: OnlineConsultationChannel },
): { valid: boolean; value: string | null; error?: string } {
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) {
    if (options?.required) {
      const label =
        options.channel && options.channel !== "OTHER" && options.channel !== "IN_APP"
          ? consultationChannelLabel(options.channel)
          : "meeting";
      return {
        valid: false,
        value: null,
        error: `Please enter a valid https:// ${label} link before confirming.`,
      };
    }
    return { valid: true, value: null };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, value: null, error: "Meeting link cannot contain spaces." };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || !parsed.hostname || !parsed.hostname.includes(".")) {
      return {
        valid: false,
        value: null,
        error: "Enter a valid https:// Zoom, Google Meet, WhatsApp, or meeting link.",
      };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return {
      valid: false,
      value: null,
      error: "Enter a valid https:// Zoom, Google Meet, WhatsApp, or meeting link.",
    };
  }
}

export function meetingPlatformLabel(url: string | null | undefined): string {
  if (!url) return "Video Meeting";
  const lower = url.toLowerCase();
  if (lower.includes("zoom.us") || lower.includes("zoom.com")) return "Zoom";
  if (lower.includes("meet.google.com")) return "Google Meet";
  if (lower.includes("wa.me") || lower.includes("whatsapp.com")) return "WhatsApp";
  if (lower.includes("teams.microsoft.com") || lower.includes("teams.live.com")) return "Microsoft Teams";
  return "Video Meeting";
}

export function formText(form: FormData, key: string, maxLength = 255): string {
  return cleanSingleLine(form.get(key), maxLength);
}

export function formLongText(form: FormData, key: string, maxLength = 5000): string {
  return cleanMultiline(form.get(key), maxLength);
}

export function formInteger(form: FormData, key: string, fallback = 0, minimum = 0, maximum = 100000): number {
  const value = Number(form.get(key));
  if (!Number.isFinite(value)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.trunc(value)));
}

export function formMoney(form: FormData, key: string, fallback = 0): number {
  const value = Number(form.get(key));
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(10_000_000, Math.round(value * 100) / 100));
}

export function formCheckbox(form: FormData, key: string): boolean {
  return form.get(key) === "on" || form.get(key) === "true" || form.get(key) === "1";
}
