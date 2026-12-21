import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

function findBashBinary(): string | null {
  for (const candidate of [
    "C:\\Program Files\\Git\\bin\\bash.exe",
    "C:\\Program Files\\Git\\usr\\bin\\bash.exe",
    "/bin/bash",
    "/usr/bin/bash",
  ]) {
    if (fs.existsSync(candidate)) {
      try {
        execFileSync(candidate, ["-lc", "exit 0"], { stdio: "ignore" });
        return candidate;
      } catch {
        continue;
      }
    }
  }
  return null;
}

function findPowerShellBinary(): string | null {
  const candidates = process.platform === "win32"
    ? ["powershell.exe", "pwsh.exe"]
    : ["pwsh"];
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.Major"], { stdio: "ignore" });
      return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

test("setup PowerShell scripts avoid .NET Core-only RandomNumberGenerator::Fill for PS 5.1 compatibility", () => {
  const setupFiles = fs
    .readdirSync(path.join(root, "setup"))
    .filter((file) => file.endsWith(".ps1"));

  assert.ok(setupFiles.length >= 13);
  for (const file of setupFiles) {
    const content = read(path.join("setup", file));
    assert.doesNotMatch(
      content,
      /RandomNumberGenerator\]::Fill\(/,
      `setup/${file} must not use RandomNumberGenerator::Fill (unsupported on Windows PowerShell 5.1).`,
    );
  }

  for (const script of [
    "setup/CONFIGURE_CLIENT_PRODUCTION.ps1",
    "setup/CONFIGURE_SSLCOMMERZ_WINDOWS.ps1",
    "setup/CONFIGURE_BKASH_WINDOWS.ps1",
    "setup/RUN_PHASE4_AND_HARDENING.ps1",
    "setup/SETUP_EVERYTHING.ps1",
  ]) {
    const content = read(script);
    assert.match(content, /RandomNumberGenerator\]::Create\(\)/, `${script} must use RandomNumberGenerator::Create().`);
    assert.match(content, /\.GetBytes\(/, `${script} must invoke GetBytes().`);
    assert.match(content, /\.Dispose\(\)/, `${script} must dispose RNG instance.`);
  }
});

test("client production setup scripts eliminate hardcoded agency VPS/domain and cover SMTP, SMS/WhatsApp, and bKash IPN", () => {
  const prod = read("setup/CONFIGURE_CLIENT_PRODUCTION.ps1");
  const smtp = read("setup/CONFIGURE_SMTP_WINDOWS.ps1");
  const ssl = read("setup/CONFIGURE_SSLCOMMERZ_WINDOWS.ps1");
  const bkash = read("setup/CONFIGURE_BKASH_WINDOWS.ps1");

  for (const [name, content] of [
    ["CONFIGURE_CLIENT_PRODUCTION.ps1", prod],
    ["CONFIGURE_SMTP_WINDOWS.ps1", smtp],
    ["CONFIGURE_SSLCOMMERZ_WINDOWS.ps1", ssl],
    ["CONFIGURE_BKASH_WINDOWS.ps1", bkash],
  ] as const) {
    assert.doesNotMatch(content, /198\.54\.121\.88/, `${name} must not hardcode agency demo IP.`);
    assert.doesNotMatch(content, /holylife\.techteamlead\.com/, `${name} must not hardcode agency demo domain.`);
  }

  assert.match(prod, /\$RepoOwner = \(\$Repository\.Split\("\/"\)\[0\]\)\.ToLowerInvariant\(\)/);
  assert.match(prod, /ghcr\.io\/\$RepoOwner\/holy-life-app/);
  assert.match(prod, /SMTP_HOST=/);
  assert.match(prod, /SMS_PROVIDER=disabled/);
  assert.match(prod, /WHATSAPP_PROVIDER=disabled/);
  assert.match(prod, /BKASH_IPN_SECRET=\$BkashIpnSecret/);
  assert.match(prod, /PAYMENT_GATEWAY_AUTO_REFUND=true/);
  assert.match(prod, /PAYMENT_ABANDONED_ORDER_MINUTES=60/);

  for (const installer of [smtp, ssl, bkash]) {
    assert.match(installer, /-AsSecureString/);
    assert.match(installer, /os\.chmod\(.+0o600\)/);
    assert.match(installer, /finally\s*\{/);
  }
});

test("production PowerShell installers pass real PowerShell AST syntax parsing", (t) => {
  const ps = findPowerShellBinary();
  if (!ps) {
    t.skip("PowerShell binary is unavailable in this environment.");
    return;
  }

  for (const script of [
    "setup/CONFIGURE_CLIENT_PRODUCTION.ps1",
    "setup/CONFIGURE_SMTP_WINDOWS.ps1",
    "setup/CONFIGURE_SSLCOMMERZ_WINDOWS.ps1",
    "setup/CONFIGURE_BKASH_WINDOWS.ps1",
    "setup/RUN_PHASE4_AND_HARDENING.ps1",
    "setup/SETUP_EVERYTHING.ps1",
  ]) {
    const absPath = path.join(root, script);
    const command = `$errors = $null; [System.Management.Automation.Language.Parser]::ParseFile('${absPath.replaceAll("'", "''")}', [ref]$null, [ref]$errors) | Out-Null; if ($errors.Count -gt 0) { $errors | ForEach-Object { Write-Error $_.Message }; exit 1 }; 'OK'`;
    const out = execFileSync(ps, ["-NoProfile", "-Command", command], { encoding: "utf8" }) as string;
    assert.equal(out.trim(), "OK", `${script} failed PowerShell syntax parsing.`);
  }
});

test("deploy/production-preflight.sh preserves LF line endings and passes bash syntax validation", (t) => {
  const raw = read("deploy/production-preflight.sh");
  assert.doesNotMatch(raw, /\r\n/, "deploy/production-preflight.sh must use LF endings.");

  const bash = findBashBinary();
  if (!bash) {
    t.skip("Working bash binary is unavailable in this execution environment.");
    return;
  }
  execFileSync(bash, ["-n", path.join(root, "deploy/production-preflight.sh")], { stdio: "pipe" });
});
