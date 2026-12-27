import type { MessagingAutomationKind } from "@/generated/prisma/client";

export const AUTO_SMS_SETTINGS_KEY = "messaging.auto_sms.rules.v1";

export const AUTO_SMS_TRIGGER_KEYS = [
  "OTP_VERIFICATION",
  "APPOINTMENT_BOOKED",
  "APPOINTMENT_CONFIRMED",
  "APPOINTMENT_REMINDER",
  "PRESCRIPTION_READY",
  "FOLLOW_UP_REMINDER",
  "PAYMENT_CONFIRMATION",
  "ORDER_PLACED",
  "ORDER_STATUS",
  "COURSE_AND_PROGRAM_ENROLLMENT",
] as const;

export type AutoSmsTriggerKey = (typeof AUTO_SMS_TRIGGER_KEYS)[number];

export type AutoSmsTriggerDefinition = {
  key: AutoSmsTriggerKey;
  category: "Auth" | "Healthcare" | "Finance" | "Commerce" | "Learning";
  department: "HEALTHCARE" | "COMMERCE" | "LEARNING" | "WEBSITE" | "SYSTEM";
  timing: "Instant" | "Scheduled";
  titleEn: string;
  reasonBn: string;
  templateCode: string;
  defaultBody: string;
  variables: readonly string[];
  sampleSms: string;
  lockedByProvider?: boolean;
};

const SERVICE_SMS_VARIABLES = ["name", "title", "message", "link", "appUrl", "referenceId"] as const;
const OTP_SMS_VARIABLES = ["brand", "purpose", "code", "ttl"] as const;

export const AUTO_SMS_TRIGGERS: readonly AutoSmsTriggerDefinition[] = [
  {
    key: "OTP_VERIFICATION",
    category: "Auth",
    department: "SYSTEM",
    timing: "Instant",
    titleEn: "OTP & password reset",
    reasonBn: "রেজিস্ট্রেশন, ফোন ভেরিফিকেশন ও পাসওয়ার্ড রিসেটের সময় ৬-ডিজিট OTP কোড যাবে।",
    templateCode: "SMS_OTP_VERIFICATION",
    defaultBody: "Your {{brand}} {{purpose}} code is {{code}}. It expires in {{ttl}} minutes. Never share this code.",
    variables: OTP_SMS_VARIABLES,
    sampleSms: "Your Holy Life verification code is 482910. It expires in 10 minutes. Never share this code.",
  },
  {
    key: "APPOINTMENT_BOOKED",
    category: "Healthcare",
    department: "HEALTHCARE",
    timing: "Instant",
    titleEn: "Appointment request submitted",
    reasonBn: "রোগী নতুন অ্যাপয়েন্টমেন্ট বুক করলেই বুকিং কোড ও ডাক্তারের নামসহ SMS যাবে।",
    templateCode: "SMS_APPOINTMENT_BOOKED",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Appointment request submitted. Dr. Sadia Rahman · HL-20261223-1024 · Online Video.",
  },
  {
    key: "APPOINTMENT_CONFIRMED",
    category: "Healthcare",
    department: "HEALTHCARE",
    timing: "Instant",
    titleEn: "Appointment confirmed, rescheduled, link or cancelled",
    reasonBn: "অ্যাপয়েন্টমেন্ট কনফার্ম, সময় পরিবর্তন, ভিডিও মিটিং লিংক অ্যাড বা ক্যান্সেল হলে সাথে সাথে SMS যাবে।",
    templateCode: "SMS_APPOINTMENT_CONFIRMATION",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Appointment confirmed. Dr. Sadia Rahman · 24 Dec at 10:30 AM · Link ready in dashboard.",
  },
  {
    key: "APPOINTMENT_REMINDER",
    category: "Healthcare",
    department: "HEALTHCARE",
    timing: "Scheduled",
    titleEn: "Upcoming appointment reminder",
    reasonBn: "কনফার্ম করা অ্যাপয়েন্টমেন্টের নির্ধারিত ঘণ্টা আগে (ডিফল্ট ২৪ ঘণ্টা) অটো রিমাইন্ডার SMS যাবে।",
    templateCode: "SMS_APPOINTMENT_REMINDER",
    defaultBody: "Reminder for {{name}}: {{title}} - {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Appointment reminder: Dr. Sadia Rahman · 24 Dec at 10:30 AM · HL-20261223-1024.",
  },
  {
    key: "PRESCRIPTION_READY",
    category: "Healthcare",
    department: "HEALTHCARE",
    timing: "Instant",
    titleEn: "Signed prescription ready",
    reasonBn: "ডাক্তার প্রেসক্রিপশন সাইন ও পাবলিশ করলেই রোগীর ফোনে ডাউনলোড নোটিফিকেশন SMS যাবে।",
    templateCode: "SMS_PRESCRIPTION_READY",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "New prescription available: HLP-RX-20261223-1042 from Dr. Sadia Rahman is ready in your dashboard.",
  },
  {
    key: "FOLLOW_UP_REMINDER",
    category: "Healthcare",
    department: "HEALTHCARE",
    timing: "Scheduled",
    titleEn: "Doctor follow-up reminder",
    reasonBn: "প্রেসক্রিপশনে দেওয়া ফলো-আপ তারিখের আগে (ডিফল্ট ১ দিন আগে সকাল ৯টায়) অটো SMS যাবে।",
    templateCode: "SMS_FOLLOW_UP_REMINDER",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Follow-up reminder: Dr. Sadia Rahman recommended a follow-up visit on 30 Dec.",
  },
  {
    key: "PAYMENT_CONFIRMATION",
    category: "Finance",
    department: "SYSTEM",
    timing: "Instant",
    titleEn: "Payment verified / confirmed",
    reasonBn: "অনলাইন গেটওয়ে (bKash/SSLCommerz) বা ম্যানুয়াল পেমেন্ট ভেরিফাই হলেই কনফার্মেশন SMS যাবে।",
    templateCode: "SMS_PAYMENT_CONFIRMATION",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Payment confirmed! Your transaction for HL-20261223-1024 has been verified.",
  },
  {
    key: "ORDER_PLACED",
    category: "Commerce",
    department: "COMMERCE",
    timing: "Instant",
    titleEn: "New shop order placed",
    reasonBn: "কাস্টমার শপ থেকে অর্ডার করলেই অর্ডার কোড ও মোট টাকার পরিমাণসহ SMS যাবে।",
    templateCode: "SMS_ORDER_PLACED",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Order submitted: HLO-20261223-3391 · BDT 1,490. Track live status from your dashboard.",
  },
  {
    key: "ORDER_STATUS",
    category: "Commerce",
    department: "COMMERCE",
    timing: "Instant",
    titleEn: "Order status & courier tracking updated",
    reasonBn: "অর্ডার কনফার্ম, শিপড, কুরিয়ার ট্র্যাকিং অ্যাড, ডেলিভার্ড বা ক্যান্সেল হলে SMS যাবে।",
    templateCode: "SMS_ORDER_STATUS",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Order shipped: HLO-20261223-3391 · Pathao Courier · Tracking #PT-998822.",
  },
  {
    key: "COURSE_AND_PROGRAM_ENROLLMENT",
    category: "Learning",
    department: "LEARNING",
    timing: "Instant",
    titleEn: "Course & wellness program enrollment",
    reasonBn: "কোর্স বা ওয়েলনেস প্রোগ্রামে এনরোলমেন্ট কনফার্ম হলেই স্বাগত SMS যাবে।",
    templateCode: "SMS_COURSE_ENROLLMENT_CONFIRMATION",
    defaultBody: "Hello {{name}}, {{title}}. {{message}} {{link}}",
    variables: SERVICE_SMS_VARIABLES,
    sampleSms: "Enrollment confirmed! Your Holy Life course or wellness program is now active.",
  },
];

export type AutoSmsSettings = {
  enabled: boolean;
  allowUnverifiedServicePhone: boolean;
  appointmentReminderHours: number;
  followUpReminderDays: number;
  triggers: Record<AutoSmsTriggerKey, boolean>;
  updatedAt?: string | null;
};

export const DEFAULT_AUTO_SMS_SETTINGS: AutoSmsSettings = {
  enabled: true,
  allowUnverifiedServicePhone: true,
  appointmentReminderHours: 24,
  followUpReminderDays: 1,
  triggers: {
    OTP_VERIFICATION: true,
    APPOINTMENT_BOOKED: true,
    APPOINTMENT_CONFIRMED: true,
    APPOINTMENT_REMINDER: true,
    PRESCRIPTION_READY: true,
    FOLLOW_UP_REMINDER: true,
    PAYMENT_CONFIRMATION: true,
    ORDER_PLACED: true,
    ORDER_STATUS: true,
    COURSE_AND_PROGRAM_ENROLLMENT: true,
  },
  updatedAt: null,
};

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(num)));
}

export function normalizeAutoSmsSettings(raw: unknown): AutoSmsSettings {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const rawTriggers = obj.triggers && typeof obj.triggers === "object" && !Array.isArray(obj.triggers)
    ? (obj.triggers as Record<string, unknown>)
    : {};

  const triggers: Record<AutoSmsTriggerKey, boolean> = {
    OTP_VERIFICATION:
      typeof rawTriggers.OTP_VERIFICATION === "boolean"
        ? rawTriggers.OTP_VERIFICATION
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.OTP_VERIFICATION,
    APPOINTMENT_BOOKED:
      typeof rawTriggers.APPOINTMENT_BOOKED === "boolean"
        ? rawTriggers.APPOINTMENT_BOOKED
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.APPOINTMENT_BOOKED,
    APPOINTMENT_CONFIRMED:
      typeof rawTriggers.APPOINTMENT_CONFIRMED === "boolean"
        ? rawTriggers.APPOINTMENT_CONFIRMED
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.APPOINTMENT_CONFIRMED,
    APPOINTMENT_REMINDER:
      typeof rawTriggers.APPOINTMENT_REMINDER === "boolean"
        ? rawTriggers.APPOINTMENT_REMINDER
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.APPOINTMENT_REMINDER,
    PRESCRIPTION_READY:
      typeof rawTriggers.PRESCRIPTION_READY === "boolean"
        ? rawTriggers.PRESCRIPTION_READY
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.PRESCRIPTION_READY,
    FOLLOW_UP_REMINDER:
      typeof rawTriggers.FOLLOW_UP_REMINDER === "boolean"
        ? rawTriggers.FOLLOW_UP_REMINDER
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.FOLLOW_UP_REMINDER,
    PAYMENT_CONFIRMATION:
      typeof rawTriggers.PAYMENT_CONFIRMATION === "boolean"
        ? rawTriggers.PAYMENT_CONFIRMATION
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.PAYMENT_CONFIRMATION,
    ORDER_PLACED:
      typeof rawTriggers.ORDER_PLACED === "boolean"
        ? rawTriggers.ORDER_PLACED
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.ORDER_PLACED,
    ORDER_STATUS:
      typeof rawTriggers.ORDER_STATUS === "boolean"
        ? rawTriggers.ORDER_STATUS
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.ORDER_STATUS,
    COURSE_AND_PROGRAM_ENROLLMENT:
      typeof rawTriggers.COURSE_AND_PROGRAM_ENROLLMENT === "boolean"
        ? rawTriggers.COURSE_AND_PROGRAM_ENROLLMENT
        : DEFAULT_AUTO_SMS_SETTINGS.triggers.COURSE_AND_PROGRAM_ENROLLMENT,
  };

  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_AUTO_SMS_SETTINGS.enabled,
    allowUnverifiedServicePhone:
      typeof obj.allowUnverifiedServicePhone === "boolean"
        ? obj.allowUnverifiedServicePhone
        : DEFAULT_AUTO_SMS_SETTINGS.allowUnverifiedServicePhone,
    appointmentReminderHours: clampInt(
      obj.appointmentReminderHours,
      DEFAULT_AUTO_SMS_SETTINGS.appointmentReminderHours,
      1,
      168,
    ),
    followUpReminderDays: clampInt(
      obj.followUpReminderDays,
      DEFAULT_AUTO_SMS_SETTINGS.followUpReminderDays,
      0,
      30,
    ),
    triggers,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : null,
  };
}

export function isAutoSmsTriggerEnabled(
  settings: AutoSmsSettings,
  triggerKey: AutoSmsTriggerKey | null,
): boolean {
  if (!settings.enabled) return false;
  if (!triggerKey) return true;
  return settings.triggers[triggerKey] !== false;
}

export type ClassifiedAutoSmsEvent = {
  triggerKey: AutoSmsTriggerKey | null;
  automationKind: MessagingAutomationKind | null;
  referenceType: string | null;
  referenceId: string | null;
  skipAutoSms: boolean;
};

export function classifyAutoSmsEvent(
  dedupeKey: string,
  explicitAutomationKind?: MessagingAutomationKind | null,
): ClassifiedAutoSmsEvent {
  // Never spam internal staff/owner alert broadcasts as patient transactional SMS
  if (
    /:(owner|doctor|admin)-created$/.test(dedupeKey) ||
    /:doctor-verified$/.test(dedupeKey) ||
    dedupeKey.startsWith("admin:") ||
    dedupeKey.startsWith("chat:")
  ) {
    return {
      triggerKey: null,
      automationKind: explicitAutomationKind ?? null,
      referenceType: null,
      referenceId: null,
      skipAutoSms: true,
    };
  }

  // Explicit scheduled automation kinds
  if (explicitAutomationKind === "APPOINTMENT_REMINDER") {
    return {
      triggerKey: "APPOINTMENT_REMINDER",
      automationKind: "APPOINTMENT_REMINDER",
      referenceType: "Appointment",
      referenceId: null,
      skipAutoSms: false,
    };
  }
  if (explicitAutomationKind === "FOLLOW_UP_REMINDER") {
    return {
      triggerKey: "FOLLOW_UP_REMINDER",
      automationKind: "FOLLOW_UP_REMINDER",
      referenceType: "ClinicalEncounter",
      referenceId: null,
      skipAutoSms: false,
    };
  }

  const appointmentCreated = /^appointment:([^:]+):created$/.exec(dedupeKey);
  if (appointmentCreated) {
    return {
      triggerKey: "APPOINTMENT_BOOKED",
      automationKind: explicitAutomationKind ?? "APPOINTMENT_CONFIRMATION",
      referenceType: "Appointment",
      referenceId: appointmentCreated[1],
      skipAutoSms: false,
    };
  }

  const appointmentConfirmed = /^appointment:([^:]+):status:CONFIRMED$/.exec(dedupeKey);
  if (appointmentConfirmed) {
    return {
      triggerKey: "APPOINTMENT_CONFIRMED",
      automationKind: "APPOINTMENT_CONFIRMATION",
      referenceType: "Appointment",
      referenceId: appointmentConfirmed[1],
      skipAutoSms: false,
    };
  }

  const appointmentLifecycle = /^appointment:([^:]+):(status:(?:CANCELLED|CHECKED_IN|COMPLETED|RESCHEDULED)|rescheduled:|meeting-link:)/.exec(dedupeKey);
  if (appointmentLifecycle) {
    return {
      triggerKey: "APPOINTMENT_CONFIRMED",
      automationKind: explicitAutomationKind ?? "APPOINTMENT_CONFIRMATION",
      referenceType: "Appointment",
      referenceId: appointmentLifecycle[1],
      skipAutoSms: false,
    };
  }

  const appointmentReminder = /^appointment:([^:]+):reminder:/.exec(dedupeKey);
  if (appointmentReminder) {
    return {
      triggerKey: "APPOINTMENT_REMINDER",
      automationKind: "APPOINTMENT_REMINDER",
      referenceType: "Appointment",
      referenceId: appointmentReminder[1],
      skipAutoSms: false,
    };
  }

  const prescriptionSigned = /^prescription:([^:]+):signed$/.exec(dedupeKey);
  if (prescriptionSigned) {
    return {
      triggerKey: "PRESCRIPTION_READY",
      automationKind: explicitAutomationKind ?? null,
      referenceType: "Prescription",
      referenceId: prescriptionSigned[1],
      skipAutoSms: false,
    };
  }

  const followUpReminder = /^follow-up:([^:]+):reminder:/.exec(dedupeKey);
  if (followUpReminder) {
    return {
      triggerKey: "FOLLOW_UP_REMINDER",
      automationKind: "FOLLOW_UP_REMINDER",
      referenceType: "ClinicalEncounter",
      referenceId: followUpReminder[1],
      skipAutoSms: false,
    };
  }

  const gateway = /^gateway:([^:]+):(?:succeeded|review)$/.exec(dedupeKey);
  if (gateway) {
    return {
      triggerKey: "PAYMENT_CONFIRMATION",
      automationKind: "PAYMENT_CONFIRMATION",
      referenceType: "PaymentGatewayAttempt",
      referenceId: gateway[1],
      skipAutoSms: false,
    };
  }

  const gatewayExternal = /^gateway:ext:([^:]+):verified$/.exec(dedupeKey);
  if (gatewayExternal) {
    return {
      triggerKey: "PAYMENT_CONFIRMATION",
      automationKind: "PAYMENT_CONFIRMATION",
      referenceType: "PaymentTransaction",
      referenceId: gatewayExternal[1],
      skipAutoSms: false,
    };
  }

  const paymentVerified = /^payment:([^:]+):(verified|review:VERIFIED)$/.exec(dedupeKey);
  if (paymentVerified) {
    return {
      triggerKey: "PAYMENT_CONFIRMATION",
      automationKind: "PAYMENT_CONFIRMATION",
      referenceType: "PaymentTransaction",
      referenceId: paymentVerified[1],
      skipAutoSms: false,
    };
  }

  const orderCreated = /^order:([^:]+):created$/.exec(dedupeKey);
  if (orderCreated) {
    return {
      triggerKey: "ORDER_PLACED",
      automationKind: explicitAutomationKind ?? "ORDER_STATUS",
      referenceType: "CommerceOrder",
      referenceId: orderCreated[1],
      skipAutoSms: false,
    };
  }

  const orderStatus = /^order:([^:]+):(status:|tracking:|auto-cancelled$)/.exec(dedupeKey);
  if (orderStatus) {
    return {
      triggerKey: "ORDER_STATUS",
      automationKind: "ORDER_STATUS",
      referenceType: "CommerceOrder",
      referenceId: orderStatus[1],
      skipAutoSms: false,
    };
  }

  const commerceRefund = /^commerce-refund:([^:]+):completed$/.exec(dedupeKey);
  if (commerceRefund) {
    return {
      triggerKey: "ORDER_STATUS",
      automationKind: "ORDER_STATUS",
      referenceType: "CommerceRefund",
      referenceId: commerceRefund[1],
      skipAutoSms: false,
    };
  }

  const course = /^course:[^:]+:enrollment:([^:]+)(?::.*)?$/.exec(dedupeKey);
  if (course) {
    return {
      triggerKey: "COURSE_AND_PROGRAM_ENROLLMENT",
      automationKind: "COURSE_ENROLLMENT_CONFIRMATION",
      referenceType: "CourseEnrollment",
      referenceId: course[1],
      skipAutoSms: false,
    };
  }

  const program = /^wellness:([^:]+):enrollment$/.exec(dedupeKey);
  if (program) {
    return {
      triggerKey: "COURSE_AND_PROGRAM_ENROLLMENT",
      automationKind: "PROGRAM_ENROLLMENT_CONFIRMATION",
      referenceType: "WellnessEnrollment",
      referenceId: program[1],
      skipAutoSms: false,
    };
  }

  return {
    triggerKey: null,
    automationKind: explicitAutomationKind ?? null,
    referenceType: null,
    referenceId: null,
    skipAutoSms: false,
  };
}
