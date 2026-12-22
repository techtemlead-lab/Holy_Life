import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  computeAutoBlockMinutes,
  isBotHoneypotTriggered,
  isValidIpFormat,
  normalizeIpAddress,
} from "../src/lib/auth/ip-guard";
import {
  decryptGatewaySecret,
  encryptGatewaySecret,
  maskGatewaySecret,
} from "../src/lib/payments/gateway/vault";

const read = (path: string) => readFileSync(path, "utf8");

test("ip-guard normalizes IPs, validates formats, computes escalating bans, and catches honeypots", () => {
  assert.equal(normalizeIpAddress("  203.0.113.5 "), "203.0.113.5");
  assert.equal(normalizeIpAddress("::ffff:192.168.1.10"), "192.168.1.10");
  assert.equal(normalizeIpAddress("2001:DB8::1"), "2001:db8::1");
  assert.equal(normalizeIpAddress("not an ip!"), null);
  assert.equal(normalizeIpAddress(""), null);

  assert.equal(isValidIpFormat("203.0.113.5"), true);
  assert.equal(isValidIpFormat("999.1.1.1"), false);
  assert.equal(isValidIpFormat("2001:db8::1"), true);
  assert.equal(isValidIpFormat("invalid"), false);

  assert.equal(computeAutoBlockMinutes(0), 60);
  assert.equal(computeAutoBlockMinutes(1), 360);
  assert.equal(computeAutoBlockMinutes(2), 1440);
  assert.equal(computeAutoBlockMinutes(5), 1440);

  assert.equal(isBotHoneypotTriggered(null), false);
  assert.equal(isBotHoneypotTriggered(""), false);
  assert.equal(isBotHoneypotTriggered("   "), false);
  assert.equal(isBotHoneypotTriggered("http://spam.bot"), true);
});

test("provider secret encryption and masking round-trip safely", () => {
  const secret = "dummy-smtp-example-token-9876";
  const encrypted = encryptGatewaySecret(secret);
  assert.ok(encrypted.startsWith("v1:"));
  assert.notEqual(encrypted, secret);
  assert.equal(decryptGatewaySecret(encrypted), secret);
  assert.equal(maskGatewaySecret(secret), "••••9876");
});

test("messaging provider vault resolves encrypted DB settings, env fallback, and notification SMTP", () => {
  const vault = read("src/lib/messaging/provider-vault.ts");
  assert.match(vault, /encryptGatewaySecret/);
  assert.match(vault, /decryptGatewaySecret/);
  assert.match(vault, /getRuntimeEmailProviderConfig/);
  assert.match(vault, /getRuntimeSmsProviderConfig/);
  assert.match(vault, /isLiveOtpProviderConfigured/);
  assert.match(vault, /otpMode:\s*hasAnyLiveOtp \? "active" : "auto-register"/);

  const delivery = read("src/lib/auth/delivery.ts");
  assert.match(delivery, /getRuntimeEmailProviderConfig/);
  assert.match(delivery, /getRuntimeSmsProviderConfig/);
  assert.match(delivery, /deliverNotificationEmailViaRuntimeSmtp/);

  const notifications = read("src/lib/dashboard/notifications.ts");
  assert.match(notifications, /autoEmailNotifications/);
  assert.match(notifications, /deliverNotificationEmailViaRuntimeSmtp/);
});

test("auth endpoints enforce IP blocking, rate limiting, honeypot, and conditional OTP vs auto-register", () => {
  const register = read("src/app/api/auth/register/route.ts");
  assert.match(register, /getActiveIpBlock\(ip\)/);
  assert.match(register, /isBotHoneypotTriggered\(form\.get\("website"\)\)/);
  assert.match(register, /enforceIpRateLimit\(/);
  assert.match(register, /isLiveOtpProviderConfigured\("EMAIL"\)/);
  assert.match(register, /isLiveOtpProviderConfigured\("PHONE"\)/);
  assert.match(register, /emailVerifiedAt:\s*!shouldRequireOtp && email \? now : null/);
  assert.match(register, /phoneVerifiedAt:\s*!shouldRequireOtp && phone \? now : null/);
  assert.match(register, /autoVerified:\s*true/);

  const registerPage = read("src/app/register/page.tsx");
  assert.match(registerPage, /name="website"/);
  assert.match(registerPage, /tabIndex=\{-1\}/);

  for (const loginPath of [
    "src/app/api/auth/login/route.ts",
    "src/app/api/admin/login/route.ts",
    "src/app/api/super-admin/login/route.ts",
  ]) {
    const src = read(loginPath);
    assert.match(src, /getActiveIpBlock\(ip\)/);
    assert.match(src, /blockIpAddress\(/);
  }

  for (const routePath of [
    "src/app/api/auth/verify/route.ts",
    "src/app/api/auth/resend-verification/route.ts",
    "src/app/api/auth/forgot-password/route.ts",
  ]) {
    assert.match(read(routePath), /enforceIpRateLimit\(/);
  }
});

test("Super Admin settings and security panels expose messaging provider vault and IP block management", () => {
  const messagingApi = read("src/app/api/super-admin/settings/messaging/route.ts");
  assert.match(messagingApi, /assertSameOrigin\(request\)/);
  assert.match(messagingApi, /session\.user\.isSuperAdmin/);
  assert.match(messagingApi, /writeAuditLog\(/);

  const ipApi = read("src/app/api/super-admin/security/ip-blocks/route.ts");
  assert.match(ipApi, /assertSameOrigin\(request\)/);
  assert.match(ipApi, /session\.user\.isSuperAdmin/);
  assert.match(ipApi, /isValidIpFormat/);
  assert.match(ipApi, /blockIpAddress/);
  assert.match(ipApi, /unblockIpAddress/);

  const settingsWorkspace = read("src/components/super-admin/super-admin-settings-workspace.tsx");
  assert.match(settingsWorkspace, /id: "messaging"/);
  assert.match(settingsWorkspace, /MessagingProviderPanel/);

  const securityPage = read("src/app/super-admin/security/page.tsx");
  assert.match(securityPage, /Blocked IPs & anti-bot firewall/);
  assert.match(securityPage, /\/api\/super-admin\/security\/ip-blocks/);
  assert.match(securityPage, /Unblock/);
});
