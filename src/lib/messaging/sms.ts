export const SMS_AUTOMATION_TEMPLATE_CODES = {
  APPOINTMENT_CONFIRMATION: "SMS_APPOINTMENT_CONFIRMATION",
  APPOINTMENT_REMINDER: "SMS_APPOINTMENT_REMINDER",
  FOLLOW_UP_REMINDER: "SMS_FOLLOW_UP_REMINDER",
  PAYMENT_CONFIRMATION: "SMS_PAYMENT_CONFIRMATION",
  ORDER_STATUS: "SMS_ORDER_STATUS",
  COURSE_ENROLLMENT_CONFIRMATION: "SMS_COURSE_ENROLLMENT_CONFIRMATION",
  PROGRAM_ENROLLMENT_CONFIRMATION: "SMS_PROGRAM_ENROLLMENT_CONFIRMATION",
} as const;

export const SMS_TRIGGER_TEMPLATE_CODES = {
  OTP_VERIFICATION: "SMS_OTP_VERIFICATION",
  APPOINTMENT_BOOKED: "SMS_APPOINTMENT_BOOKED",
  APPOINTMENT_CONFIRMED: "SMS_APPOINTMENT_CONFIRMATION",
  APPOINTMENT_REMINDER: "SMS_APPOINTMENT_REMINDER",
  PRESCRIPTION_READY: "SMS_PRESCRIPTION_READY",
  FOLLOW_UP_REMINDER: "SMS_FOLLOW_UP_REMINDER",
  PAYMENT_CONFIRMATION: "SMS_PAYMENT_CONFIRMATION",
  ORDER_PLACED: "SMS_ORDER_PLACED",
  ORDER_STATUS: "SMS_ORDER_STATUS",
  COURSE_AND_PROGRAM_ENROLLMENT: "SMS_COURSE_ENROLLMENT_CONFIRMATION",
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

export function smsTemplateCodeForTrigger(
  triggerKey: string | null | undefined,
  automationKind?: string | null,
): string | null {
  if (automationKind === "PROGRAM_ENROLLMENT_CONFIRMATION") {
    return SMS_AUTOMATION_TEMPLATE_CODES.PROGRAM_ENROLLMENT_CONFIRMATION;
  }
  if (triggerKey && triggerKey in SMS_TRIGGER_TEMPLATE_CODES) {
    return SMS_TRIGGER_TEMPLATE_CODES[triggerKey as keyof typeof SMS_TRIGGER_TEMPLATE_CODES];
  }
  return smsAutomationTemplateCode(automationKind);
}

const GSM7_BASIC_AND_EXT_REGEX = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;

export function estimateSmsSegments(text: string): {
  length: number;
  encoding: "GSM-7" | "UNICODE";
  perSegment: number;
  segments: number;
} {
  const length = text.length;
  const isGsm = GSM7_BASIC_AND_EXT_REGEX.test(text);
  const encoding: "GSM-7" | "UNICODE" = isGsm ? "GSM-7" : "UNICODE";
  const singleLimit = isGsm ? 160 : 70;
  const multiLimit = isGsm ? 153 : 67;
  if (length === 0) {
    return { length: 0, encoding, perSegment: singleLimit, segments: 0 };
  }
  if (length <= singleLimit) {
    return { length, encoding, perSegment: singleLimit, segments: 1 };
  }
  return {
    length,
    encoding,
    perSegment: multiLimit,
    segments: Math.ceil(length / multiLimit),
  };
}
