import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  AUTO_SMS_TRIGGERS,
  classifyAutoSmsEvent,
} from "../src/lib/messaging/auto-sms-catalog";
import { parseSmsProvider, type MessagingProviderConfig } from "../src/lib/messaging/config";
import {
  deliverSmsViaProvider,
  formatSmsPhoneForCustomGateway,
  isSmsProviderConfigured,
  validateCustomSmsGatewayHttpsUrl,
} from "../src/lib/messaging/providers";
import {
  estimateSmsSegments,
  smsTemplateCodeForTrigger,
} from "../src/lib/messaging/sms";
import { renderSmsTemplateSafe } from "../src/lib/messaging/template";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

function customBaseConfig(overrides: Partial<MessagingProviderConfig> = {}): MessagingProviderConfig {
  return {
    providerTimeoutMs: 5000,
    smsProvider: "custom",
    customSmsApiUrl: "https://api.example-sms.com/v1/send",
    customSmsApiKey: "super-secret-custom-key-1234",
    customSmsMethod: "POST_JSON",
    customSmsAuthType: "PARAM",
    customSmsAuthKeyName: "api_key",
    customSmsSenderId: "HOLYLIFE",
    customSmsSenderParam: "senderid",
    customSmsToParam: "to",
    customSmsMessageParam: "message",
    customSmsPhoneFormat: "e164_no_plus",
    whatsappProvider: "disabled",
    whatsappApiVersion: "v21.0",
    ...overrides,
  };
}

test("parseSmsProvider accepts custom and validateCustomSmsGatewayHttpsUrl blocks unsafe hosts", () => {
  assert.equal(parseSmsProvider("custom"), "custom");
  assert.equal(parseSmsProvider("CUSTOM"), "custom");
  assert.equal(
    validateCustomSmsGatewayHttpsUrl("https://api.greensms.com.bd/api.php").hostname,
    "api.greensms.com.bd",
  );

  assert.throws(() => validateCustomSmsGatewayHttpsUrl("http://api.greensms.com.bd/send"), /HTTPS/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://user:pass@api.greensms.com.bd/send"), /credentials/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://localhost/send"), /public HTTPS hostname/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://127.0.0.1/send"), /public HTTPS hostname/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://10.0.0.5/send"), /public HTTPS hostname/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://gateway.internal/send"), /public HTTPS hostname/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://[::1]/send"), /public HTTPS hostname/);
  assert.throws(() => validateCustomSmsGatewayHttpsUrl("https://intranet/send"), /public HTTPS hostname/);
});

test("formatSmsPhoneForCustomGateway formats Bangladesh numbers for all 3 formats", () => {
  assert.equal(formatSmsPhoneForCustomGateway("+8801712345678", "e164_no_plus"), "8801712345678");
  assert.equal(formatSmsPhoneForCustomGateway("+8801712345678", "e164_plus"), "+8801712345678");
  assert.equal(formatSmsPhoneForCustomGateway("+8801712345678", "local_bd"), "01712345678");
});

test("custom SMS gateway adapter supports POST_JSON, POST_FORM, GET_QUERY, auth modes, and hides API key", async () => {
  assert.equal(isSmsProviderConfigured(customBaseConfig()), true);
  assert.equal(isSmsProviderConfigured(customBaseConfig({ customSmsApiKey: "" })), false);

  // POST_JSON + PARAM
  let capturedUrl = "";
  let capturedBody: Record<string, string> = {};
  const jsonRes = await deliverSmsViaProvider(
    { target: "01712345678", body: "Hello JSON" },
    customBaseConfig(),
    async (input, init) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({ status: "OK", message_id: "cust-json-1" }), { status: 200 });
    },
  );
  assert.equal(capturedUrl, "https://api.example-sms.com/v1/send");
  assert.equal(capturedBody.to, "8801712345678");
  assert.equal(capturedBody.message, "Hello JSON");
  assert.equal(capturedBody.senderid, "HOLYLIFE");
  assert.equal(capturedBody.api_key, "super-secret-custom-key-1234");
  assert.equal(jsonRes.providerMessageId, "cust-json-1");

  // POST_FORM + BEARER + local_bd
  let capturedHeaders: Record<string, string> = {};
  let capturedForm = "";
  const formRes = await deliverSmsViaProvider(
    { target: "+8801812345678", body: "Hello Form" },
    customBaseConfig({
      customSmsMethod: "POST_FORM",
      customSmsAuthType: "BEARER",
      customSmsPhoneFormat: "local_bd",
      customSmsToParam: "number",
      customSmsMessageParam: "msg",
    }),
    async (_input, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedForm = String(init?.body ?? "");
      return new Response(JSON.stringify({ data: { id: "cust-form-2" } }), { status: 200 });
    },
  );
  assert.equal(capturedHeaders.authorization, "Bearer super-secret-custom-key-1234");
  const formParams = new URLSearchParams(capturedForm);
  assert.equal(formParams.get("number"), "01812345678");
  assert.equal(formParams.get("msg"), "Hello Form");
  assert.equal(formParams.get("api_key"), null);
  assert.equal(formRes.providerMessageId, "cust-form-2");

  // GET_QUERY + HEADER + e164_plus
  let getUrl = "";
  let getHeaders: Record<string, string> = {};
  const getRes = await deliverSmsViaProvider(
    { target: "01912345678", body: "Hello GET" },
    customBaseConfig({
      customSmsMethod: "GET_QUERY",
      customSmsAuthType: "HEADER",
      customSmsAuthKeyName: "X-Gateway-Token",
      customSmsPhoneFormat: "e164_plus",
    }),
    async (input, init) => {
      getUrl = String(input);
      getHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response("OK", { status: 200 });
    },
  );
  assert.equal(getHeaders["X-Gateway-Token"], "super-secret-custom-key-1234");
  const parsedGet = new URL(getUrl);
  assert.equal(parsedGet.searchParams.get("to"), "+8801912345678");
  assert.equal(parsedGet.searchParams.get("message"), "Hello GET");
  assert.equal(getRes.status, "SENT");

  // Failure redacts secret key
  await assert.rejects(
    () =>
      deliverSmsViaProvider(
        { target: "01712345678", body: "Fail" },
        customBaseConfig(),
        async () => new Response(JSON.stringify({ status: "FAILED" }), { status: 200 }),
      ),
    (err: Error) => !err.message.includes("super-secret-custom-key-1234") && /failure/i.test(err.message),
  );
});

test("renderSmsTemplateSafe and estimateSmsSegments handle English GSM-7 and Bangla Unicode safely", () => {
  const rendered = renderSmsTemplateSafe(
    "Hello {{name}}, {{title}}. {{missing}} {{link}}",
    { name: "Karim", title: "Confirmed", link: "https://holylife.bd" },
    "Fallback",
  );
  assert.equal(rendered, "Hello Karim, Confirmed. https://holylife.bd");
  assert.equal(renderSmsTemplateSafe("{{empty}}", {}, "Fallback body"), "Fallback body");

  const gsmShort = estimateSmsSegments("Your Holy Life OTP is 123456.");
  assert.equal(gsmShort.encoding, "GSM-7");
  assert.equal(gsmShort.perSegment, 160);
  assert.equal(gsmShort.segments, 1);

  const gsmLong = estimateSmsSegments("A".repeat(161));
  assert.equal(gsmLong.encoding, "GSM-7");
  assert.equal(gsmLong.segments, 2);

  const unicodeShort = estimateSmsSegments("আপনার হোলি লাইফ কোড ৪৮২৯১০");
  assert.equal(unicodeShort.encoding, "UNICODE");
  assert.equal(unicodeShort.perSegment, 70);
  assert.equal(unicodeShort.segments, 1);

  const unicodeLong = estimateSmsSegments("ক".repeat(71));
  assert.equal(unicodeLong.encoding, "UNICODE");
  assert.equal(unicodeLong.segments, 2);
});

test("all 10 triggers have dedicated template codes, defaults, and accurate event classification", () => {
  assert.equal(AUTO_SMS_TRIGGERS.length, 10);
  for (const trigger of AUTO_SMS_TRIGGERS) {
    assert.ok(trigger.templateCode && trigger.templateCode.startsWith("SMS_"));
    assert.ok(trigger.defaultBody.length > 10);
    assert.ok(trigger.variables.length > 0);
  }

  assert.equal(smsTemplateCodeForTrigger("OTP_VERIFICATION"), "SMS_OTP_VERIFICATION");
  assert.equal(smsTemplateCodeForTrigger("APPOINTMENT_BOOKED", "APPOINTMENT_CONFIRMATION"), "SMS_APPOINTMENT_BOOKED");
  assert.equal(smsTemplateCodeForTrigger("APPOINTMENT_CONFIRMED", "APPOINTMENT_CONFIRMATION"), "SMS_APPOINTMENT_CONFIRMATION");
  assert.equal(smsTemplateCodeForTrigger("ORDER_PLACED", "ORDER_STATUS"), "SMS_ORDER_PLACED");
  assert.equal(smsTemplateCodeForTrigger("ORDER_STATUS", "ORDER_STATUS"), "SMS_ORDER_STATUS");
  assert.equal(smsTemplateCodeForTrigger("COURSE_AND_PROGRAM_ENROLLMENT", "PROGRAM_ENROLLMENT_CONFIRMATION"), "SMS_PROGRAM_ENROLLMENT_CONFIRMATION");

  assert.equal(classifyAutoSmsEvent("gateway:ext:tx1:verified").triggerKey, "PAYMENT_CONFIRMATION");
  assert.equal(classifyAutoSmsEvent("gateway:gw1:review").triggerKey, "PAYMENT_CONFIRMATION");
  assert.equal(classifyAutoSmsEvent("order:ord1:auto-cancelled").triggerKey, "ORDER_STATUS");
  assert.equal(classifyAutoSmsEvent("commerce-refund:ref1:completed").triggerKey, "ORDER_STATUS");
  assert.equal(classifyAutoSmsEvent("course:c1:enrollment:e1:claimed-by-email").triggerKey, "COURSE_AND_PROGRAM_ENROLLMENT");

  assert.equal(classifyAutoSmsEvent("appointment:apt1:admin-created").skipAutoSms, true);
  assert.equal(classifyAutoSmsEvent("gateway:ext:tx1:doctor-verified").skipAutoSms, true);
});

test("Super Admin SMS Gateway API, route, nav, and runtime OTP controls are wired safely", () => {
  const api = read("src/app/api/super-admin/settings/messaging/route.ts");
  assert.match(api, /assertSameOrigin\(request\)/);
  assert.match(api, /session\.user\.isSuperAdmin/);
  assert.match(api, /save_sms_rules/);
  assert.match(api, /save_sms_template/);
  assert.match(api, /reset_sms_template/);
  assert.match(api, /run_sms_dispatch/);
  assert.match(api, /customSmsApiUrl/);

  const page = read("src/app/super-admin/sms-gateway/page.tsx");
  assert.match(page, /requireSuperAdminSession\("\/super-admin\/sms-gateway"\)/);
  assert.match(page, /listSuperAdminSmsTemplates/);
  assert.match(page, /getAutoSmsSettings/);

  const nav = read("src/config/navigation.ts");
  assert.doesNotMatch(nav, /\/super-admin\/sms-gateway/);
  assert.match(nav, /\/super-admin\/settings/);

  const delivery = read("src/lib/auth/delivery.ts");
  assert.match(delivery, /resolveAuthSmsMessage/);
  assert.match(delivery, /OTP_VERIFICATION === false/);
});
