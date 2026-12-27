import type { DepartmentCode } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  AUTO_SMS_TRIGGERS,
  type AutoSmsTriggerKey,
} from "@/lib/messaging/auto-sms-catalog";
import { SMS_AUTOMATION_TEMPLATE_CODES } from "@/lib/messaging/sms";

export type SuperAdminSmsTemplateItem = {
  triggerKey: AutoSmsTriggerKey;
  code: string;
  name: string;
  category: "Auth" | "Healthcare" | "Finance" | "Commerce" | "Learning";
  department: DepartmentCode;
  timing: "Instant" | "Scheduled";
  reasonBn: string;
  sampleSms: string;
  defaultBody: string;
  body: string;
  variables: readonly string[];
  isCustomized: boolean;
  updatedAt: string | null;
};

const KNOWN_TEMPLATE_CODES = new Set<string>([
  ...AUTO_SMS_TRIGGERS.map((item) => item.templateCode),
  SMS_AUTOMATION_TEMPLATE_CODES.PROGRAM_ENROLLMENT_CONFIRMATION,
]);

function resolveTriggerMetaByCode(code: string) {
  const exact = AUTO_SMS_TRIGGERS.find((item) => item.templateCode === code);
  if (exact) {
    return exact;
  }
  if (code === SMS_AUTOMATION_TEMPLATE_CODES.PROGRAM_ENROLLMENT_CONFIRMATION) {
    return AUTO_SMS_TRIGGERS.find((item) => item.key === "COURSE_AND_PROGRAM_ENROLLMENT") ?? null;
  }
  return null;
}

export async function listSuperAdminSmsTemplates(): Promise<SuperAdminSmsTemplateItem[]> {
  const codes = AUTO_SMS_TRIGGERS.map((item) => item.templateCode);
  let rows: Array<{
    code: string;
    body: string;
    updatedAt: Date;
  }> = [];

  try {
    rows = await db.messagingTemplate.findMany({
      where: {
        channel: "SMS",
        code: { in: codes },
        status: "ACTIVE",
      },
      select: {
        code: true,
        body: true,
        updatedAt: true,
      },
    });
  } catch {
    rows = [];
  }

  const byCode = new Map(rows.map((row) => [row.code, row]));

  return AUTO_SMS_TRIGGERS.map((trigger) => {
    const saved = byCode.get(trigger.templateCode);
    const hasCustom = Boolean(saved && saved.body.trim().length > 0);
    return {
      triggerKey: trigger.key,
      code: trigger.templateCode,
      name: trigger.titleEn,
      category: trigger.category,
      department: trigger.department,
      timing: trigger.timing,
      reasonBn: trigger.reasonBn,
      sampleSms: trigger.sampleSms,
      defaultBody: trigger.defaultBody,
      body: hasCustom ? saved!.body : trigger.defaultBody,
      variables: trigger.variables,
      isCustomized: hasCustom,
      updatedAt: saved ? saved.updatedAt.toISOString() : null,
    };
  });
}

export async function saveSuperAdminSmsTemplate(input: {
  code: string;
  body: string;
  actorId: string;
}): Promise<SuperAdminSmsTemplateItem[]> {
  const code = input.code.trim().toUpperCase();
  if (!KNOWN_TEMPLATE_CODES.has(code)) {
    throw new Error("Unsupported SMS template code.");
  }

  const meta = resolveTriggerMetaByCode(code);
  if (!meta) {
    throw new Error("SMS template definition was not found.");
  }

  const body = input.body.trim();
  if (!body) {
    throw new Error("SMS message body cannot be empty.");
  }
  if (body.length > 1000) {
    throw new Error("SMS message body must be 1000 characters or fewer.");
  }

  await db.messagingTemplate.upsert({
    where: { code },
    update: {
      name: meta.titleEn,
      channel: "SMS",
      department: meta.department,
      subject: null,
      body,
      status: "ACTIVE",
      updatedById: input.actorId,
    },
    create: {
      code,
      name: meta.titleEn,
      channel: "SMS",
      department: meta.department,
      subject: null,
      body,
      status: "ACTIVE",
      createdById: input.actorId,
      updatedById: input.actorId,
    },
  });

  return listSuperAdminSmsTemplates();
}

export async function resetSuperAdminSmsTemplate(input: {
  code: string;
  actorId: string;
}): Promise<SuperAdminSmsTemplateItem[]> {
  const code = input.code.trim().toUpperCase();
  if (!KNOWN_TEMPLATE_CODES.has(code)) {
    throw new Error("Unsupported SMS template code.");
  }

  await db.messagingTemplate.updateMany({
    where: { code, channel: "SMS" },
    data: {
      status: "ARCHIVED",
      updatedById: input.actorId,
    },
  });

  return listSuperAdminSmsTemplates();
}
