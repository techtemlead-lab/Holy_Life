import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  inferSmtpDefaultsFromEmail,
  isValidSmtpHost,
  normalizeSmtpHost,
  normalizeSmtpPassword,
  resolveSmtpSecureFlag,
} from "../src/lib/messaging/provider-vault";

test("normalizeSmtpHost accepts valid mail server hostnames and rejects email addresses", () => {
  assert.equal(normalizeSmtpHost("smtp.gmail.com"), "smtp.gmail.com");
  assert.equal(normalizeSmtpHost("  SMTP://smtp.gmail.com:587/  "), "smtp.gmail.com");
  assert.equal(normalizeSmtpHost("smtps://smtp.zoho.com:465"), "smtp.zoho.com");
  assert.equal(normalizeSmtpHost("127.0.0.1"), "127.0.0.1");

  assert.throws(
    () => normalizeSmtpHost("holylifehealth@gmail.com"),
    /smtp\.gmail\.com/,
  );
  assert.throws(
    () => normalizeSmtpHost("info@clinic.com"),
    /not an email address/i,
  );
  assert.throws(() => normalizeSmtpHost("not a host"), /valid SMTP server hostname/i);
  assert.throws(() => normalizeSmtpHost(""), /valid SMTP server hostname/i);

  assert.equal(isValidSmtpHost("smtp.gmail.com"), true);
  assert.equal(isValidSmtpHost("holylifehealth@gmail.com"), false);
});

test("normalizeSmtpPassword strips spaces from 16-char Gmail App Passwords only", () => {
  assert.equal(
    normalizeSmtpPassword("abcd efgh ijkl ywsg", "smtp.gmail.com"),
    "abcdefghijklywsg",
  );
  assert.equal(
    normalizeSmtpPassword("  my secret pass 123  ", "smtp.office365.com"),
    "my secret pass 123",
  );
  assert.equal(
    normalizeSmtpPassword("short pass", "smtp.gmail.com"),
    "short pass",
  );
});

test("resolveSmtpSecureFlag aligns standard SMTP ports with TLS mode", () => {
  assert.equal(resolveSmtpSecureFlag(465, false), true);
  assert.equal(resolveSmtpSecureFlag(587, true), false);
  assert.equal(resolveSmtpSecureFlag(25, true), false);
  assert.equal(resolveSmtpSecureFlag(2525, true), true);
  assert.equal(resolveSmtpSecureFlag(2525, false), false);
});

test("messaging provider panel includes SMTP presets, email-in-host warning, and draft test payload", () => {
  const panel = readFileSync(
    "src/components/super-admin/messaging-provider-panel.tsx",
    "utf8",
  );
  assert.match(panel, /Gmail \(smtp\.gmail\.com/);
  assert.match(panel, /Use smtp\.gmail\.com/);
  assert.match(panel, /host\.includes\("@"\)/);
  assert.match(panel, /callApi\("test_email",\s*\{[\s\S]*host,/);
  assert.match(panel, /Test recipient email \(e\.g\. you@gmail\.com\)/);
});

test("compose.yaml forwards SMTP environment variables and runtime email supports env SMTP without log override", () => {
  const compose = readFileSync("compose.yaml", "utf8");
  for (const key of [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "SMTP_FROM_NAME",
    "SMTP_FROM_EMAIL",
    "SMTP_REPLY_TO",
    "MESSAGING_AUTO_CHANNELS",
  ]) {
    assert.match(compose, new RegExp(`${key}:`), `compose.yaml must forward ${key}`);
  }

  const vault = readFileSync("src/lib/messaging/provider-vault.ts", "utf8");
  assert.match(vault, /authConfig\.deliveryMode !== "webhook"/);
  assert.match(vault, /normalizeSmtpHost\(authConfig\.smtpHost\)/);
  assert.match(vault, /normalizeSmtpPassword\(authConfig\.smtpPassword, normalizedHost\)/);

  const delivery = readFileSync("src/lib/auth/delivery.ts", "utf8");
  assert.match(delivery, /if \(runtimeEmail\.configured\) \{\s*await deliverBySmtp/);
  assert.match(delivery, /authConfig\.deliveryMode !== "webhook"/);
});

test("inferSmtpDefaultsFromEmail auto-detects Gmail, Outlook, Zoho, and Yahoo SMTP settings", () => {
  assert.deepEqual(inferSmtpDefaultsFromEmail("holylifehealth@gmail.com"), {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    providerLabel: "Gmail",
  });
  assert.equal(inferSmtpDefaultsFromEmail("clinic@outlook.com")?.host, "smtp.office365.com");
  assert.equal(inferSmtpDefaultsFromEmail("care@zoho.com")?.port, 465);
  assert.equal(inferSmtpDefaultsFromEmail("care@zoho.com")?.secure, true);
  assert.equal(inferSmtpDefaultsFromEmail("team@yahoo.com")?.host, "smtp.mail.yahoo.com");
  assert.equal(inferSmtpDefaultsFromEmail("info@customdomain.com"), null);
});

test("super-admin settings API verifies SMTP before saving and support/order/appointment updates send email", () => {
  const api = readFileSync("src/app/api/super-admin/settings/messaging/route.ts", "utf8");
  assert.match(api, /verifySmtpCredentials/);
  assert.match(api, /resolveEmailDraftForVerification/);

  for (const routePath of [
    "src/app/api/admin/messages/support/route.ts",
    "src/app/api/admin/messages/support/[ticketId]/reply/route.ts",
    "src/app/api/admin/messages/support/[ticketId]/status/route.ts",
    "src/app/api/admin/healthcare/appointments/route.ts",
    "src/app/api/admin/healthcare/appointments/[appointmentId]/meeting/route.ts",
    "src/app/api/admin/healthcare/appointments/[appointmentId]/reschedule/route.ts",
    "src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts",
    "src/app/api/admin/commerce/orders/[orderId]/status/route.ts",
    "src/app/api/dashboard/shopping/orders/[orderId]/cancel/route.ts",
    "src/app/api/dashboard/shopping/orders/[orderId]/refund/route.ts",
  ]) {
    const src = readFileSync(routePath, "utf8");
    assert.match(src, /createDashboardNotification\(/, `${routePath} must send notifications via createDashboardNotification`);
    assert.doesNotMatch(src, /dashboardNotification\.create\(/, `${routePath} must not bypass automatic email notifications`);
  }

  const panel = readFileSync("src/components/super-admin/messaging-provider-panel.tsx", "utf8");
  assert.match(panel, /initial\.email\.enabled \|\| initial\.email\.isConfigured/);
  assert.match(panel, /Quick Setup — Email &amp; App Password/);
  assert.match(panel, /Save & Verify Email/);
});
