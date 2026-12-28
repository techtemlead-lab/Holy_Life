import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  normalizeSmsPhone,
  SMS_AUTOMATION_TEMPLATE_CODES,
  smsAutomationTemplateCode,
  smsPhoneLookupCandidates,
} from "../src/lib/messaging/sms";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.59 normalizes Bangladesh SMS numbers to E.164 and preserves valid international numbers", () => {
  assert.equal(normalizeSmsPhone("01712-345678"), "+8801712345678");
  assert.equal(normalizeSmsPhone("+880 1712 345678"), "+8801712345678");
  assert.equal(normalizeSmsPhone("8801712345678"), "+8801712345678");
  assert.equal(normalizeSmsPhone("1712345678"), "+8801712345678");
  assert.equal(normalizeSmsPhone("+1 (415) 555-0100"), "+14155550100");
  assert.equal(normalizeSmsPhone("01234567890"), null);
  assert.equal(normalizeSmsPhone("abc"), null);
});

test("V11.59 resolves common stored Bangladesh phone variants for registered-user manual SMS", () => {
  const candidates = smsPhoneLookupCandidates("+880 1712 345678");
  assert.ok(candidates.includes("+8801712345678"));
  assert.ok(candidates.includes("8801712345678"));
  assert.ok(candidates.includes("01712345678"));
  assert.ok(candidates.includes("1712345678"));
});

test("V11.59 defines managed SMS template codes for all seven transactional automations", () => {
  assert.deepEqual(Object.keys(SMS_AUTOMATION_TEMPLATE_CODES), [
    "APPOINTMENT_CONFIRMATION",
    "APPOINTMENT_REMINDER",
    "FOLLOW_UP_REMINDER",
    "PAYMENT_CONFIRMATION",
    "ORDER_STATUS",
    "COURSE_ENROLLMENT_CONFIRMATION",
    "PROGRAM_ENROLLMENT_CONFIRMATION",
  ]);
  for (const code of Object.values(SMS_AUTOMATION_TEMPLATE_CODES)) assert.match(code, /^SMS_[A-Z_]+$/);
  assert.equal(smsAutomationTemplateCode("ORDER_STATUS"), "SMS_ORDER_STATUS");
  assert.equal(smsAutomationTemplateCode("UNKNOWN"), null);
});

test("V11.59 normalizes SMS delivery targets and accepts phone-format variants when resolving users", () => {
  const service = read("src/lib/messaging/service.ts");
  assert.match(service, /channel === "SMS"\) return user\.phone && user\.phoneVerifiedAt \? normalizeSmsPhone\(user\.phone\) : null/);
  assert.match(service, /smsPhoneLookupCandidates\(normalized\)/);
  assert.match(service, /\.\.\.phoneCandidates\.map\(\(phone\) => \(\{ phone \}\)\)/);
});

test("V11.59 uses active managed SMS automation templates with fallback transactional copy", () => {
  const service = read("src/lib/messaging/service.ts");
  assert.match(service, /smsTemplateCodeForTrigger\(classified\.triggerKey, resolvedAutomationKind\)/);
  assert.match(service, /channel: "SMS", status: "ACTIVE"/);
  assert.match(service, /templateId: channel === "SMS" \? smsTemplate\?\.id \?\? null : null/);
  assert.match(service, /renderSmsTemplateSafe\(smsTemplate\?\.body \?\? triggerDefaultBody \?\? body, smsVariables, body\)/);
});

test("V11.59 preserves manual, bulk, scheduled, retry, reporting, and provider-ready SMS workflows", () => {
  const page = read("src/app/admin/messages/page.tsx");
  const send = read("src/app/api/admin/messages/send/route.ts");
  const retry = read("src/app/api/admin/messages/deliveries/[deliveryId]/retry/route.ts");
  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  const report = read("src/app/api/admin/messages/reports/deliveries.csv/route.ts");

  assert.match(page, /value="SMS">SMS/);
  assert.match(page, /ALL_ACTIVE/);
  assert.match(page, /name="scheduledAt" type="datetime-local"/);
  assert.match(page, /SMS automation templates/);
  assert.match(page, /SMS_AUTOMATION_TEMPLATE_GUIDE/);
  assert.match(send, /queueMessagingCampaign/);
  assert.match(retry, /retryMessagingDelivery/);
  assert.match(dispatcher, /channel: delivery\.channel/);
  assert.match(dispatcher, /x-holy-life-signature/);
  assert.match(report, /system\.messaging\.delivery\.view/);
});

test("V11.59 requires verified phones and keeps marketing opt-in enforcement", () => {
  const service = read("src/lib/messaging/service.ts");
  assert.match(service, /user\.phoneVerifiedAt/);
  assert.match(service, /purpose === "MARKETING" && preference\?\.marketingEnabled !== true/);
  assert.match(service, /preference\?\.smsEnabled \?\? true/);
});

test("V11.59 requires no Prisma migration because existing messaging schema already models SMS", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /enum MessagingChannel\s*\{[\s\S]*SMS[\s\S]*\}/);
  assert.match(schema, /model MessagingTemplate/);
  assert.match(schema, /model MessagingCampaign/);
  assert.match(schema, /model MessagingDelivery/);
});
