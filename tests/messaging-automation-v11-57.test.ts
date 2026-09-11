import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.57 models automated messaging kind and delivery references additively", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260911213000_v11_57_messaging_automation_completion/migration.sql");
  for (const kind of [
    "APPOINTMENT_CONFIRMATION",
    "APPOINTMENT_REMINDER",
    "FOLLOW_UP_REMINDER",
    "PAYMENT_CONFIRMATION",
    "ORDER_STATUS",
    "COURSE_ENROLLMENT_CONFIRMATION",
    "PROGRAM_ENROLLMENT_CONFIRMATION",
  ]) {
    assert.match(schema, new RegExp(kind));
    assert.match(migration, new RegExp(kind));
  }
  assert.match(schema, /automationKind\s+MessagingAutomationKind\?/);
  assert.match(schema, /referenceType\s+String\?/);
  assert.match(schema, /referenceId\s+String\?/);
  assert.doesNotMatch(migration, /DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE|DELETE\s+FROM/i);
});

test("V11.57 schedules appointment and follow-up reminders in the dispatcher sweep", () => {
  const automation = read("src/lib/messaging/automation.ts");
  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  assert.match(automation, /APPOINTMENT_REMINDER/);
  assert.match(automation, /FOLLOW_UP_REMINDER/);
  assert.match(automation, /status:\s*"CONFIRMED"/);
  assert.match(automation, /followUpDate/);
  assert.match(automation, /appointmentReminderHours/);
  assert.match(automation, /followUpReminderDays/);
  assert.match(automation, /cancelQueuedAutomaticMessaging/);
  assert.match(dispatcher, /sweepMessagingAutomations\(\)/);
});

test("V11.57 classifies transactional confirmations from existing business notifications", () => {
  const notifications = read("src/lib/dashboard/notifications.ts");
  for (const kind of [
    "APPOINTMENT_CONFIRMATION",
    "PAYMENT_CONFIRMATION",
    "ORDER_STATUS",
    "COURSE_ENROLLMENT_CONFIRMATION",
    "PROGRAM_ENROLLMENT_CONFIRMATION",
  ]) {
    assert.match(notifications, new RegExp(kind));
  }
  assert.match(notifications, /appointment:\(\[\^:\]\+\):status:CONFIRMED/);
  assert.match(notifications, /gateway:\(\[\^:\]\+\):succeeded/);
  assert.match(notifications, /order:\(\[\^:\]\+\):status:/);
});

test("V11.57 adds program enrollment confirmation for member and admin assignment flows", () => {
  const member = read("src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts");
  const admin = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/route.ts");
  for (const source of [member, admin]) {
    assert.match(source, /createDashboardNotification/);
    assert.match(source, /wellness:\$\{enrollment\.id\}:enrollment/);
    assert.match(source, /Program enrollment confirmed/);
  }
});

test("V11.57 preserves scheduled campaigns and explicit bulk SMS/WhatsApp campaign UI", () => {
  const service = read("src/lib/messaging/service.ts");
  const page = read("src/app/admin/messages/page.tsx");
  assert.match(service, /scheduledAt: input\.scheduledAt \?\? null/);
  assert.match(service, /nextAttemptAt = input\.scheduledAt \?\? new Date\(\)/);
  assert.match(service, /audience === "USER"/);
  assert.match(page, /ALL_ACTIVE/);
  assert.match(page, /All eligible active users \(bulk\)/);
  assert.match(page, /value="SMS">SMS/);
  assert.match(page, /value="WHATSAPP">WhatsApp/);
  assert.match(page, /name="scheduledAt" type="datetime-local"/);
});

test("V11.57 exposes protected delivery CSV report and advanced analytics", () => {
  const report = read("src/app/api/admin/messages/reports/deliveries.csv/route.ts");
  const queries = read("src/lib/messaging/queries.ts");
  const page = read("src/app/admin/messages/page.tsx");
  assert.match(report, /system\.messaging\.delivery\.view/);
  assert.match(report, /maskedTarget/);
  assert.match(report, /text\/csv/);
  assert.match(queries, /by: \["channel", "status"\]/);
  assert.match(queries, /by: \["automationKind", "status"\]/);
  assert.match(queries, /deliveryRate/);
  assert.match(page, /Advanced message analytics/);
  assert.match(page, /Export delivery report/);
});

test("V11.57 sends automation metadata to provider webhook for approved provider-template mapping", () => {
  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  assert.match(dispatcher, /automationKind: delivery\.automationKind/);
  assert.match(dispatcher, /referenceType: delivery\.referenceType/);
  assert.match(dispatcher, /referenceId: delivery\.referenceId/);
  assert.match(dispatcher, /x-holy-life-signature/);
});

test("V11.57 adds bounded reminder configuration", () => {
  const config = read("src/lib/messaging/config.ts");
  assert.match(config, /MESSAGING_APPOINTMENT_REMINDER_HOURS/);
  assert.match(config, /MESSAGING_FOLLOW_UP_REMINDER_DAYS/);
  assert.match(config, /MESSAGING_AUTOMATION_LOOKAHEAD_DAYS/);
});

test("V11.57 does not introduce conflicting App Router dynamic sibling names", () => {
  const appRoot = join(root, "src", "app");
  const stack = [appRoot];
  const conflicts: string[] = [];
  while (stack.length) {
    const dir = stack.pop()!;
    const children = readdirSync(dir)
      .map((name) => join(dir, name))
      .filter((path) => statSync(path).isDirectory());
    const dynamicNames = children
      .filter((path) => {
        const pending = [path];
        while (pending.length) {
          const current = pending.pop()!;
          for (const name of readdirSync(current)) {
            const child = join(current, name);
            if (statSync(child).isFile()) return true;
            if (statSync(child).isDirectory()) pending.push(child);
          }
        }
        return false;
      })
      .map((path) => path.split(/[\\/]/).pop() ?? "")
      .filter((name) => /^\[[^\.][^\]]*\]$/.test(name));
    const unique = new Set(dynamicNames.map((name) => name.replace(/^\[|\]$/g, "")));
    if (unique.size > 1) conflicts.push(`${relative(appRoot, dir)}: ${dynamicNames.join(", ")}`);
    stack.push(...children);
  }
  assert.deepEqual(conflicts, []);
});
