import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  AUTO_SMS_TRIGGER_KEYS,
  AUTO_SMS_TRIGGERS,
  classifyAutoSmsEvent,
  DEFAULT_AUTO_SMS_SETTINGS,
  isAutoSmsTriggerEnabled,
  normalizeAutoSmsSettings,
} from "../src/lib/messaging/auto-sms-catalog";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("auto-sms catalog defines all 10 triggers with Bangla reasons and sample SMS copy", () => {
  assert.equal(AUTO_SMS_TRIGGERS.length, 10);
  assert.deepEqual(
    AUTO_SMS_TRIGGERS.map((item) => item.key),
    [...AUTO_SMS_TRIGGER_KEYS],
  );
  for (const item of AUTO_SMS_TRIGGERS) {
    assert.ok(item.titleEn.length > 4);
    assert.ok(item.reasonBn.length > 10);
    assert.ok(item.sampleSms.length > 10);
  }
});

test("classifyAutoSmsEvent maps platform dedupeKeys accurately and skips internal alerts", () => {
  assert.equal(classifyAutoSmsEvent("appointment:apt1:created").triggerKey, "APPOINTMENT_BOOKED");
  assert.equal(classifyAutoSmsEvent("appointment:apt1:status:CONFIRMED").triggerKey, "APPOINTMENT_CONFIRMED");
  assert.equal(classifyAutoSmsEvent("appointment:apt1:status:CANCELLED").triggerKey, "APPOINTMENT_CONFIRMED");
  assert.equal(classifyAutoSmsEvent("appointment:apt1:rescheduled:2026-12-24:10:00").triggerKey, "APPOINTMENT_CONFIRMED");
  assert.equal(classifyAutoSmsEvent("appointment:apt1:meeting-link:12345").triggerKey, "APPOINTMENT_CONFIRMED");
  assert.equal(classifyAutoSmsEvent("appointment:apt1:reminder:2026-12-24:10:00").triggerKey, "APPOINTMENT_REMINDER");
  assert.equal(classifyAutoSmsEvent("prescription:rx1:signed").triggerKey, "PRESCRIPTION_READY");
  assert.equal(classifyAutoSmsEvent("follow-up:enc1:reminder:2026-12-30").triggerKey, "FOLLOW_UP_REMINDER");
  assert.equal(classifyAutoSmsEvent("gateway:gw1:succeeded").triggerKey, "PAYMENT_CONFIRMATION");
  assert.equal(classifyAutoSmsEvent("payment:pay1:review:VERIFIED").triggerKey, "PAYMENT_CONFIRMATION");
  assert.equal(classifyAutoSmsEvent("order:ord1:created").triggerKey, "ORDER_PLACED");
  assert.equal(classifyAutoSmsEvent("order:ord1:status:SHIPPED").triggerKey, "ORDER_STATUS");
  assert.equal(classifyAutoSmsEvent("order:ord1:tracking:PT123").triggerKey, "ORDER_STATUS");
  assert.equal(classifyAutoSmsEvent("course:c1:enrollment:enr1").triggerKey, "COURSE_AND_PROGRAM_ENROLLMENT");
  assert.equal(classifyAutoSmsEvent("wellness:w1:enrollment").triggerKey, "COURSE_AND_PROGRAM_ENROLLMENT");

  // Internal staff alerts should never trigger patient auto-SMS
  assert.equal(classifyAutoSmsEvent("appointment:apt1:owner-created").skipAutoSms, true);
  assert.equal(classifyAutoSmsEvent("appointment:apt1:doctor-created").skipAutoSms, true);
  assert.equal(classifyAutoSmsEvent("order:ord1:owner-created").skipAutoSms, true);
  assert.equal(classifyAutoSmsEvent("chat:thread1:new").skipAutoSms, true);
});

test("normalizeAutoSmsSettings clamps timing bounds and respects master and trigger toggles", () => {
  const normalized = normalizeAutoSmsSettings({
    enabled: true,
    allowUnverifiedServicePhone: false,
    appointmentReminderHours: 999,
    followUpReminderDays: -5,
    triggers: {
      ORDER_PLACED: false,
    },
  });

  assert.equal(normalized.enabled, true);
  assert.equal(normalized.allowUnverifiedServicePhone, false);
  assert.equal(normalized.appointmentReminderHours, 168);
  assert.equal(normalized.followUpReminderDays, 0);
  assert.equal(isAutoSmsTriggerEnabled(normalized, "ORDER_PLACED"), false);
  assert.equal(isAutoSmsTriggerEnabled(normalized, "PAYMENT_CONFIRMATION"), true);

  const disabledAll = normalizeAutoSmsSettings({ ...DEFAULT_AUTO_SMS_SETTINGS, enabled: false });
  assert.equal(isAutoSmsTriggerEnabled(disabledAll, "PAYMENT_CONFIRMATION"), false);
});

test("auto-SMS API, vault dispatch, instant send, and UI wiring are complete and guarded", () => {
  const api = read("src/app/api/admin/messages/auto-sms/route.ts");
  assert.match(api, /assertSameOrigin\(request\)/);
  assert.match(api, /getCurrentSession\(\)/);
  assert.match(api, /hasPermission\(session\.user,\s*"system\.messaging\.template\.manage"\)/);
  assert.match(api, /isSuperAdmin/);
  assert.match(api, /writeAuditLog\(/);
  assert.match(api, /save_rules/);
  assert.match(api, /run_dispatch/);
  assert.match(api, /send_test_sms/);

  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  assert.match(dispatcher, /getRuntimeSmsProviderConfig/);
  assert.match(dispatcher, /dispatchSingleMessagingDelivery/);
  assert.match(dispatcher, /deliverViaRuntimeProvider/);

  const service = read("src/lib/messaging/service.ts");
  assert.match(service, /getAutoSmsSettings/);
  assert.match(service, /classifyAutoSmsEvent/);
  assert.match(service, /dispatchSingleMessagingDelivery/);
  assert.match(service, /allowUnverifiedServicePhone/);

  const vault = read("src/lib/messaging/provider-vault.ts");
  assert.match(vault, /testSmsProviderConfiguration\(testPhone\?: string\)/);
  assert.match(vault, /deliverSmsViaProvider\(/);

  const messagesPage = read("src/app/admin/messages/page.tsx");
  assert.match(messagesPage, /AutoSmsPanel/);
  assert.match(messagesPage, /getAutoSmsSettings/);

  const providerPanel = read("src/components/super-admin/messaging-provider-panel.tsx");
  assert.match(providerPanel, /testPhone/);
  assert.match(providerPanel, /Send Test SMS/);
});
