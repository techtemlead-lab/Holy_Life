import { renderMessageTemplate } from "@/lib/messaging/template";

export const QUICK_WHATSAPP_TEMPLATE_CODES = {
  PATIENT: "WA_PATIENT_QUICK",
  APPOINTMENT: "WA_APPOINTMENT_QUICK",
  PRESCRIPTION: "WA_PRESCRIPTION_QUICK",
  ORDER: "WA_ORDER_QUICK",
  PROGRAM: "WA_PROGRAM_QUICK",
} as const;

export type QuickWhatsAppContext = keyof typeof QUICK_WHATSAPP_TEMPLATE_CODES;

export const QUICK_WHATSAPP_TEMPLATE_GUIDE = [
  {
    context: "Patient profile",
    code: QUICK_WHATSAPP_TEMPLATE_CODES.PATIENT,
    variables: "{{name}}, {{patientCode}}",
  },
  {
    context: "Appointment",
    code: QUICK_WHATSAPP_TEMPLATE_CODES.APPOINTMENT,
    variables: "{{name}}, {{appointmentCode}}, {{appointmentDate}}, {{appointmentTime}}, {{doctorName}}",
  },
  {
    context: "Prescription",
    code: QUICK_WHATSAPP_TEMPLATE_CODES.PRESCRIPTION,
    variables: "{{name}}, {{prescriptionCode}}, {{doctorName}}",
  },
  {
    context: "Commerce order",
    code: QUICK_WHATSAPP_TEMPLATE_CODES.ORDER,
    variables: "{{name}}, {{orderCode}}, {{orderStatus}}",
  },
  {
    context: "Wellness program",
    code: QUICK_WHATSAPP_TEMPLATE_CODES.PROGRAM,
    variables: "{{name}}, {{programName}}, {{programStatus}}",
  },
] as const;

const DEFAULT_BODIES: Record<QuickWhatsAppContext, string> = {
  PATIENT: "Hello {{name}}, this is Holy Life. We are contacting you regarding patient profile {{patientCode}}.",
  APPOINTMENT: "Hello {{name}}, this is Holy Life regarding appointment {{appointmentCode}} on {{appointmentDate}} at {{appointmentTime}} with {{doctorName}}.",
  PRESCRIPTION: "Hello {{name}}, your Holy Life prescription {{prescriptionCode}} from {{doctorName}} is ready. Please use your patient portal for the secure prescription document.",
  ORDER: "Hello {{name}}, your Holy Life order {{orderCode}} is currently {{orderStatus}}.",
  PROGRAM: "Hello {{name}}, this is Holy Life regarding your {{programName}} wellness program. Current status: {{programStatus}}.",
};

export function normalizeWhatsAppPhone(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;

  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  let normalized = digits;
  if (raw.startsWith("+")) {
    normalized = digits;
  } else if (digits.startsWith("880")) {
    normalized = digits;
  } else if (digits.startsWith("0")) {
    normalized = `88${digits}`;
  }

  if (!/^[1-9]\d{7,14}$/.test(normalized)) return null;
  return normalized;
}

export function renderQuickWhatsAppMessage(
  context: QuickWhatsAppContext,
  variables: Record<string, string | null | undefined>,
  templateBody?: string | null,
): string {
  return renderMessageTemplate(templateBody?.trim() || DEFAULT_BODIES[context], variables);
}

export function buildWhatsAppClickToChatUrl(phone: string, message: string): URL {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) throw new Error("A valid recipient phone number is required for WhatsApp.");
  const url = new URL(`https://wa.me/${normalized}`);
  url.searchParams.set("text", message.trim());
  return url;
}
