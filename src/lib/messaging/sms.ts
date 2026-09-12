export const SMS_AUTOMATION_TEMPLATE_CODES = {
  APPOINTMENT_CONFIRMATION: "SMS_APPOINTMENT_CONFIRMATION",
  APPOINTMENT_REMINDER: "SMS_APPOINTMENT_REMINDER",
  FOLLOW_UP_REMINDER: "SMS_FOLLOW_UP_REMINDER",
  PAYMENT_CONFIRMATION: "SMS_PAYMENT_CONFIRMATION",
  ORDER_STATUS: "SMS_ORDER_STATUS",
  COURSE_ENROLLMENT_CONFIRMATION: "SMS_COURSE_ENROLLMENT_CONFIRMATION",
  PROGRAM_ENROLLMENT_CONFIRMATION: "SMS_PROGRAM_ENROLLMENT_CONFIRMATION",
} as const;

export type SmsAutomationKind = keyof typeof SMS_AUTOMATION_TEMPLATE_CODES;

export const SMS_AUTOMATION_TEMPLATE_GUIDE = [
  { context: "Appointment confirmation", code: SMS_AUTOMATION_TEMPLATE_CODES.APPOINTMENT_CONFIRMATION },
  { context: "Appointment reminder", code: SMS_AUTOMATION_TEMPLATE_CODES.APPOINTMENT_REMINDER },
  { context: "Follow-up reminder", code: SMS_AUTOMATION_TEMPLATE_CODES.FOLLOW_UP_REMINDER },
  { context: "Payment confirmation", code: SMS_AUTOMATION_TEMPLATE_CODES.PAYMENT_CONFIRMATION },
  { context: "Order status", code: SMS_AUTOMATION_TEMPLATE_CODES.ORDER_STATUS },
  { context: "Course enrollment", code: SMS_AUTOMATION_TEMPLATE_CODES.COURSE_ENROLLMENT_CONFIRMATION },
  { context: "Program enrollment", code: SMS_AUTOMATION_TEMPLATE_CODES.PROGRAM_ENROLLMENT_CONFIRMATION },
].map((item) => ({
  ...item,
  variables: "{{name}}, {{title}}, {{message}}, {{appUrl}}, {{link}}, {{referenceType}}, {{referenceId}}",
})) as ReadonlyArray<{ context: string; code: string; variables: string }>;

function normalizedDigits(value: string): { raw: string; digits: string } | null {
  const raw = value.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  return { raw, digits };
}

export function normalizeSmsPhone(value: string): string | null {
  const parsed = normalizedDigits(value);
  if (!parsed) return null;

  let digits = parsed.digits;
  if (digits.startsWith("0")) {
    if (!/^01[3-9]\d{8}$/.test(digits)) return null;
    digits = `88${digits}`;
  } else if (!parsed.raw.startsWith("+") && /^1[3-9]\d{8}$/.test(digits)) {
    digits = `880${digits}`;
  }

  if (digits.startsWith("880") && !/^8801[3-9]\d{8}$/.test(digits)) return null;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;

  return `+${digits}`;
}

export function smsPhoneLookupCandidates(value: string): string[] {
  const parsed = normalizedDigits(value);
  if (!parsed) return [];

  const candidates = new Set<string>();
  const normalized = normalizeSmsPhone(value);
  const compactOriginal = parsed.raw.replace(/[\s()-]/g, "");

  candidates.add(parsed.raw);
  candidates.add(compactOriginal);
  candidates.add(parsed.digits);

  if (normalized) {
    candidates.add(normalized);
    const e164Digits = normalized.slice(1);
    candidates.add(e164Digits);
    if (e164Digits.startsWith("8801")) {
      candidates.add(`0${e164Digits.slice(3)}`);
      candidates.add(e164Digits.slice(3));
    }
  }

  return [...candidates].filter(Boolean);
}

export function smsAutomationTemplateCode(kind: string | null | undefined): string | null {
  if (!kind || !(kind in SMS_AUTOMATION_TEMPLATE_CODES)) return null;
  return SMS_AUTOMATION_TEMPLATE_CODES[kind as SmsAutomationKind];
}
