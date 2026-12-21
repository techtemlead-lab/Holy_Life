import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildAuthSmsMessage } from "../src/lib/auth/delivery";
import { parseSmsProvider, parseWhatsAppProvider, type MessagingProviderConfig } from "../src/lib/messaging/config";
import {
  deliverSmsViaProvider,
  deliverWhatsAppViaProvider,
  isMessagingProviderReady,
  isSmsProviderConfigured,
  isWhatsAppProviderConfigured,
  validateProviderHttpsUrl,
} from "../src/lib/messaging/providers";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

function baseProviderConfig(overrides: Partial<MessagingProviderConfig> = {}): MessagingProviderConfig {
  return {
    providerTimeoutMs: 5000,
    smsProvider: "disabled",
    whatsappProvider: "disabled",
    whatsappApiVersion: "v21.0",
    ...overrides,
  };
}

function resolveWorkingBash(): string | null {
  const candidates = process.platform === "win32"
    ? ["C:\\Program Files\\Git\\bin\\bash.exe", "bash"]
    : ["bash"];
  for (const candidate of candidates) {
    if (path.isAbsolute(candidate) && !fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ["-c", "echo ok"], { encoding: "utf8" });
    if (probe.status === 0 && probe.stdout.trim() === "ok") return candidate;
  }
  return null;
}

function resolveWorkingPython(bashBin: string): string | null {
  for (const py of ["python3", "python"]) {
    const probe = spawnSync(bashBin, ["-c", `${py} -c "import sys; print(sys.executable)"`], { encoding: "utf8" });
    if (probe.status === 0 && probe.stdout.trim()) return py;
  }
  return null;
}

test("provider parsers reject unsupported SMS or WhatsApp provider identifiers", () => {
  assert.equal(parseSmsProvider("SSLWIRELESS"), "sslwireless");
  assert.equal(parseSmsProvider("bulksmsbd"), "bulksmsbd");
  assert.equal(parseSmsProvider("twilio"), "twilio");
  assert.equal(parseSmsProvider("disabled"), "disabled");
  assert.throws(() => parseSmsProvider("unknown"), /SMS_PROVIDER/);

  assert.equal(parseWhatsAppProvider("meta_cloud"), "meta_cloud");
  assert.equal(parseWhatsAppProvider("disabled"), "disabled");
  assert.throws(() => parseWhatsAppProvider("unofficial"), /WHATSAPP_PROVIDER/);
});

test("validateProviderHttpsUrl prevents SSRF, HTTP, embedded credentials, and lookalike domains", () => {
  assert.equal(
    validateProviderHttpsUrl("https://api.twilio.com", ["api.twilio.com"], "Twilio").hostname,
    "api.twilio.com",
  );
  assert.equal(
    validateProviderHttpsUrl("https://smsplus.sslwireless.com/api/v3/send-sms", ["sslwireless.com"], "SSLWireless").hostname,
    "smsplus.sslwireless.com",
  );

  assert.throws(() => validateProviderHttpsUrl("http://api.twilio.com", ["api.twilio.com"], "Twilio"), /HTTPS/);
  assert.throws(
    () => validateProviderHttpsUrl("https://user:secret@api.twilio.com", ["api.twilio.com"], "Twilio"),
    /credentials/,
  );
  assert.throws(
    () => validateProviderHttpsUrl("https://169.254.169.254/latest", ["api.twilio.com"], "Twilio"),
    /IP or localhost/,
  );
  assert.throws(
    () => validateProviderHttpsUrl("https://localhost/api", ["api.twilio.com"], "Twilio"),
    /IP or localhost/,
  );
  assert.throws(
    () => validateProviderHttpsUrl("https://api.twilio.com.evil.example", ["api.twilio.com"], "Twilio"),
    /official/,
  );
});

test("SSLWireless SMS adapter normalizes Bangladesh numbers, parses message ID, and hides API tokens on failure", async () => {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const config = baseProviderConfig({
    smsProvider: "sslwireless",
    sslWirelessApiToken: "sslw-secret-token-xyz",
    sslWirelessSid: "HOLYLIFE_SID",
  });
  assert.equal(isSmsProviderConfigured(config), true);

  const result = await deliverSmsViaProvider(
    { target: "01712-345678", body: "Appointment confirmed", referenceId: "apt_1001" },
    config,
    async (input, init) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? "{}")) });
      return new Response(
        JSON.stringify({ status: "SUCCESS", status_code: 200, smsinfo: [{ reference_id: "sslw-ref-99" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://smsplus.sslwireless.com/api/v3/send-sms");
  assert.equal(calls[0].body.msisdn, "8801712345678");
  assert.equal(calls[0].body.sid, "HOLYLIFE_SID");
  assert.equal(result.status, "SENT");
  assert.equal(result.providerMessageId, "sslw-ref-99");

  await assert.rejects(
    () =>
      deliverSmsViaProvider(
        { target: "01712345678", body: "Test" },
        config,
        async () => new Response(JSON.stringify({ status: "FAILED", status_code: 401 }), { status: 401 }),
      ),
    (error: Error) => !error.message.includes("sslw-secret-token-xyz") && /SSLWireless/.test(error.message),
  );
});

test("BulkSMSBD adapter sends form payload, checks response_code 202, and hides API key on failure", async () => {
  const config = baseProviderConfig({
    smsProvider: "bulksmsbd",
    bulkSmsBdApiKey: "bulksms-secret-key-999",
    bulkSmsBdSenderId: "8809617612345",
  });
  assert.equal(isSmsProviderConfigured(config), true);

  let capturedForm = "";
  const result = await deliverSmsViaProvider(
    { target: "01811223344", body: "Payment verified" },
    config,
    async (_input, init) => {
      capturedForm = String(init?.body ?? "");
      return new Response(JSON.stringify({ response_code: 202, message_id: "bms-42" }), { status: 200 });
    },
  );

  const params = new URLSearchParams(capturedForm);
  assert.equal(params.get("number"), "8801811223344");
  assert.equal(params.get("senderid"), "8809617612345");
  assert.equal(result.providerMessageId, "bms-42");

  await assert.rejects(
    () =>
      deliverSmsViaProvider(
        { target: "01811223344", body: "Fail" },
        config,
        async () => new Response(JSON.stringify({ response_code: 1007 }), { status: 200 }),
      ),
    (error: Error) => !error.message.includes("bulksms-secret-key-999") && /code 1007/.test(error.message),
  );
});

test("Twilio SMS adapter sends Basic auth form request and hides auth token on failure", async () => {
  const config = baseProviderConfig({
    smsProvider: "twilio",
    twilioAccountSid: "AC1234567890",
    twilioAuthToken: "twilio-super-secret-token",
    twilioFromNumber: "+14155550199",
  });
  assert.equal(isSmsProviderConfigured(config), true);

  let authHeader = "";
  let requestUrl = "";
  let capturedBody = "";
  const result = await deliverSmsViaProvider(
    { target: "+8801911223344", body: "OTP test" },
    config,
    async (input, init) => {
      requestUrl = String(input);
      authHeader = String((init?.headers as Record<string, string>)?.authorization ?? "");
      capturedBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ sid: "SM999", status: "queued" }), { status: 201 });
    },
  );

  assert.equal(requestUrl, "https://api.twilio.com/2010-04-01/Accounts/AC1234567890/Messages.json");
  assert.match(authHeader, /^Basic /);
  const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
  assert.equal(decoded, "AC1234567890:twilio-super-secret-token");
  assert.equal(new URLSearchParams(capturedBody).get("To"), "+8801911223344");
  assert.equal(result.providerMessageId, "SM999");

  await assert.rejects(
    () =>
      deliverSmsViaProvider(
        { target: "+8801911223344", body: "Fail" },
        config,
        async () => new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
      ),
    (error: Error) => !error.message.includes("twilio-super-secret-token") && /Twilio/.test(error.message),
  );
});

test("Meta WhatsApp Cloud API adapter sends Bearer JSON payload and hides access token on failure", async () => {
  const config = baseProviderConfig({
    whatsappProvider: "meta_cloud",
    whatsappPhoneNumberId: "10987654321",
    whatsappAccessToken: "EAA_SECRET_META_TOKEN_XYZ",
    whatsappApiVersion: "v21.0",
  });
  assert.equal(isWhatsAppProviderConfigured(config), true);
  assert.equal(isMessagingProviderReady(config), true);

  let requestUrl = "";
  let authHeader = "";
  let payload: Record<string, unknown> = {};
  const result = await deliverWhatsAppViaProvider(
    { target: "01712345678", body: "Hello from Holy Life" },
    config,
    async (input, init) => {
      requestUrl = String(input);
      authHeader = String((init?.headers as Record<string, string>)?.authorization ?? "");
      payload = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({ messages: [{ id: "wamid.HBgM123" }] }), { status: 200 });
    },
  );

  assert.equal(requestUrl, "https://graph.facebook.com/v21.0/10987654321/messages");
  assert.equal(authHeader, "Bearer EAA_SECRET_META_TOKEN_XYZ");
  assert.equal(payload.messaging_product, "whatsapp");
  assert.equal(payload.to, "8801712345678");
  assert.equal(result.providerMessageId, "wamid.HBgM123");

  await assert.rejects(
    () =>
      deliverWhatsAppViaProvider(
        { target: "01712345678", body: "Fail" },
        config,
        async () => new Response(JSON.stringify({ error: { message: "Invalid token" } }), { status: 401 }),
      ),
    (error: Error) => !error.message.includes("EAA_SECRET_META_TOKEN_XYZ") && /Meta WhatsApp/.test(error.message),
  );
});

test("Phone OTP SMS message contains 6-digit code and expiry without leaking URL tokens", () => {
  const verifyMsg = buildAuthSmsMessage({ purpose: "PHONE_VERIFY", code: "482910" });
  assert.match(verifyMsg, /482910/);
  assert.match(verifyMsg, /verification code/i);
  assert.doesNotMatch(verifyMsg, /https?:\/\//i);

  const resetMsg = buildAuthSmsMessage({ purpose: "PASSWORD_RESET", code: "910283" });
  assert.match(resetMsg, /910283/);
  assert.match(resetMsg, /password reset code/i);

  const delivery = read("src/lib/auth/delivery.ts");
  assert.match(delivery, /authConfig\.phoneDeliveryMode === "provider"/);
  assert.match(delivery, /authConfig\.phoneDeliveryMode === "log"/);
  assert.match(delivery, /AUTH_PHONE_DELIVERY_MODE=log is allowed only for localhost/);
});

test("dispatcher and launch readiness support provider mode alongside webhook mode", () => {
  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  const launch = read("src/lib/launch/queries.ts");

  assert.match(dispatcher, /messagingConfig\.mode === "provider"/);
  assert.match(dispatcher, /deliverViaConfiguredProvider\(delivery\)/);
  assert.match(launch, /isMessagingProviderReady\(\)/);
});

test("env templates and compose files keep SMS/WhatsApp providers disabled by default with zero secrets", () => {
  for (const file of [".env.example", ".env.production.example", "compose.yaml", "compose.production.yml"]) {
    const content = read(file);
    assert.match(content, /SMS_PROVIDER[=:]\s*(?:\$\{SMS_PROVIDER:-)?disabled/);
    assert.match(content, /WHATSAPP_PROVIDER[=:]\s*(?:\$\{WHATSAPP_PROVIDER:-)?disabled/);
    assert.match(content, /SSLWIRELESS_API_TOKEN/);
    assert.match(content, /BULKSMSBD_API_KEY/);
    assert.match(content, /TWILIO_AUTH_TOKEN/);
    assert.match(content, /WHATSAPP_ACCESS_TOKEN/);
  }
});

test("ops/messaging/dispatch.sh uses LF endings and supports disabled, webhook, and provider modes", (t) => {
  const script = read("ops/messaging/dispatch.sh");
  assert.equal(script.includes("\r\n"), false);
  assert.match(script, /webhook\|provider\)/);
  assert.match(script, /chmod 600 "\$CURL_CONFIG"/);
  assert.match(script, /"http:\/\/127\.0\.0\.1:\$\{PORT\}\/api\/internal\/messaging\/dispatch"/);

  const bashBin = resolveWorkingBash();
  if (!bashBin) {
    t.skip("Working bash binary is unavailable in this execution environment.");
    return;
  }
  const pyCmd = resolveWorkingPython(bashBin);
  if (!pyCmd) {
    t.skip("Working python3/python runtime is unavailable in bash.");
    return;
  }

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hl-dispatch-"));
  try {
    const appDir = path.join(tempRoot, "app");
    const deployDir = path.join(appDir, "deploy");
    const binDir = path.join(tempRoot, "bin");
    fs.mkdirSync(deployDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
    fs.copyFileSync("deploy/read-dotenv.py", path.join(deployDir, "read-dotenv.py"));

    if (pyCmd !== "python3") {
      fs.writeFileSync(
        path.join(binDir, "python3"),
        `#!/usr/bin/env bash\nexec ${pyCmd} "$@"\n`,
        { encoding: "utf8", mode: 0o755 },
      );
    }

    const runScript = (envContent: string) => {
      fs.writeFileSync(path.join(appDir, ".env.production"), envContent, "utf8");
      return spawnSync(bashBin, [path.resolve("ops/messaging/dispatch.sh").replace(/\\/g, "/")], {
        encoding: "utf8",
        env: {
          ...process.env,
          APP_DIR: appDir.replace(/\\/g, "/"),
          PATH: `${binDir.replace(/\\/g, "/")}${path.delimiter}${process.env.PATH ?? ""}`,
        },
      });
    };

    assert.equal(runScript("MESSAGING_MODE=disabled\n").status, 0);

    const invalid = runScript("MESSAGING_MODE=invalid_mode\n");
    assert.equal(invalid.status, 2);
    assert.match(invalid.stderr, /Unsupported MESSAGING_MODE: invalid_mode/);

    for (const mode of ["provider", "WEBHOOK"]) {
      const result = runScript(`MESSAGING_MODE=${mode}\nMESSAGING_DISPATCH_SECRET=\n`);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /MESSAGING_DISPATCH_SECRET is required\./);
      assert.doesNotMatch(result.stderr, /Unsupported MESSAGING_MODE/);
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
