import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

function resolveWorkingBash(): string | null {
  const candidates = process.platform === "win32"
    ? ["C:\\Program Files\\Git\\bin\\bash.exe", "bash"]
    : ["bash"];

  for (const candidate of candidates) {
    if (path.isAbsolute(candidate) && !fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ["-c", "echo ok"], { encoding: "utf8" });
    if (probe.status === 0 && probe.stdout.trim() === "ok") {
      return candidate;
    }
  }
  return null;
}

function resolveWorkingPython(bashBin: string): string | null {
  for (const py of ["python3", "python"]) {
    const probe = spawnSync(bashBin, ["-c", `${py} -c "import sys; print(sys.executable)"`], {
      encoding: "utf8",
    });
    if (probe.status === 0 && probe.stdout.trim()) {
      return py;
    }
  }
  return null;
}

test("ops/payments/reconcile.sh uses LF line endings for Linux systemd execution", () => {
  const script = read("ops/payments/reconcile.sh");
  assert.equal(script.includes("\r\n"), false);
  assert.match(script, /^#!\/usr\/bin\/env bash\n/);
});

test("ops/payments/reconcile.sh accepts disabled, sslcommerz, bkash, and both modes case-insensitively", () => {
  const script = read("ops/payments/reconcile.sh");

  assert.match(script, /tr '\[:upper:\]' '\[:lower:\]'/);
  assert.match(script, /case "\$MODE" in/);
  assert.match(script, /disabled\)/);
  assert.match(script, /sslcommerz\|bkash\|both\)/);
  assert.match(script, /echo "Unsupported PAYMENT_GATEWAY_MODE: \$MODE" >&2/);
  assert.match(script, /exit 2/);
});

test("ops/payments/reconcile.sh preserves dotenv, curl-config, and loopback security boundaries", () => {
  const script = read("ops/payments/reconcile.sh");

  assert.match(script, /DOTENV_READER="\$APP_DIR\/deploy\/read-dotenv\.py"/);
  assert.doesNotMatch(script, /^\s*(?:source|\.)\s+["']?\$ENV_FILE/m);
  assert.match(script, /CURL_CONFIG="\$\(mktemp\)"/);
  assert.match(script, /trap 'rm -f "\$CURL_CONFIG"' EXIT/);
  assert.match(script, /chmod 600 "\$CURL_CONFIG"/);
  assert.match(script, /--config "\$CURL_CONFIG"/);
  assert.match(script, /--fail --silent --show-error/);
  assert.match(script, /--max-time 90/);
  assert.match(script, /"http:\/\/127\.0\.0\.1:\$\{PORT\}\/api\/internal\/payments\/reconcile"/);
  assert.doesNotMatch(script, /echo\s+.*\$SECRET/);
});

test("payment reconciliation service and internal route stay aligned with reconcile.sh", () => {
  const service = read("src/lib/payments/gateway/service.ts");
  const route = read("src/app/api/internal/payments/reconcile/route.ts");

  assert.match(service, /if \(paymentGatewayConfig\.mode === "both"\) return \["SSLCOMMERZ", "BKASH"\];/);
  assert.match(service, /if \(paymentGatewayConfig\.mode === "sslcommerz"\) return \["SSLCOMMERZ"\];/);
  assert.match(service, /if \(paymentGatewayConfig\.mode === "bkash"\) return \["BKASH"\];/);
  assert.match(route, /timingSafeEqual\(actual, wanted\)/);
  assert.match(route, /status:\s*401/);
  assert.match(route, /reconcileGatewayAttempts\(\)/);
});

test("ops/payments/reconcile.sh mode gate executes correctly for disabled, sslcommerz, bkash, both, and invalid", (t) => {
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

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hl-reconcile-"));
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
      const bashAppDir = appDir.replace(/\\/g, "/");
      const bashBinDir = binDir.replace(/\\/g, "/");
      const scriptPath = path.resolve("ops/payments/reconcile.sh").replace(/\\/g, "/");
      return spawnSync(bashBin, [scriptPath], {
        encoding: "utf8",
        env: {
          ...process.env,
          APP_DIR: bashAppDir,
          PATH: `${bashBinDir}${path.delimiter}${process.env.PATH ?? ""}`,
        },
      });
    };

    const disabledResult = runScript("PAYMENT_GATEWAY_MODE=disabled\n");
    assert.equal(disabledResult.status, 0, disabledResult.stderr);

    const invalidResult = runScript("PAYMENT_GATEWAY_MODE=invalid_mode\n");
    assert.equal(invalidResult.status, 2);
    assert.match(invalidResult.stderr, /Unsupported PAYMENT_GATEWAY_MODE: invalid_mode/);

    for (const mode of ["bkash", "both", "SSLCOMMERZ"]) {
      const modeResult = runScript(`PAYMENT_GATEWAY_MODE=${mode}\nPAYMENT_RECONCILE_SECRET=\n`);
      assert.equal(modeResult.status, 2);
      assert.match(modeResult.stderr, /PAYMENT_RECONCILE_SECRET is required\./);
      assert.doesNotMatch(modeResult.stderr, /Unsupported PAYMENT_GATEWAY_MODE/);
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
