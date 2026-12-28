import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

const root = process.cwd();
const apiRoot = join(root, "src", "app", "api");

function routeFiles(directory: string): string[] {
  const output: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) output.push(...routeFiles(path));
    else if (entry.isFile() && entry.name === "route.ts") output.push(path);
  }
  return output;
}

const routes = routeFiles(apiRoot);
const source = (path: string) => readFileSync(path, "utf8");
const routeName = (path: string) => relative(root, path).replaceAll("\\", "/");

test("backend exposes the expected full API surface", () => {
  assert.ok(routes.length >= 125, `Expected at least 125 API route files, found ${routes.length}.`);

  const required = [
    "src/app/api/auth/login/route.ts",
    "src/app/api/auth/forgot-password/route.ts",
    "src/app/api/admin/login/route.ts",
    "src/app/api/super-admin/login/route.ts",
    "src/app/api/appointments/book/route.ts",
    "src/app/api/commerce/checkout/route.ts",
    "src/app/api/learning/enroll/route.ts",
    "src/app/api/payments/gateway/sslcommerz/ipn/route.ts",
    "src/app/api/payments/gateway/bkash/callback/route.ts",
    "src/app/api/payments/gateway/bkash/ipn/route.ts",
    "src/app/api/payments/gateway/initiate/route.ts",
    "src/app/api/internal/messaging/dispatch/route.ts",
    "src/app/api/internal/operations/report/route.ts",
  ];
  const names = new Set(routes.map(routeName));
  for (const requiredRoute of required) assert.ok(names.has(requiredRoute), `Missing ${requiredRoute}`);
});

test("browser-facing POST routes have CSRF origin checks or explicit provider authentication", () => {
  const exceptions: Record<string, RegExp> = {
    "src/app/api/integrations/messaging/status/route.ts": /verifyMessagingSignature/,
    "src/app/api/internal/messaging/dispatch/route.ts": /secretMatches/,
    "src/app/api/internal/operations/report/route.ts": /secretMatches/,
    "src/app/api/internal/payments/reconcile/route.ts": /secretMatches/,
    "src/app/api/payments/gateway/sslcommerz/ipn/route.ts": /verifySslCommerzIpnSignature/,
    "src/app/api/payments/gateway/bkash/ipn/route.ts": /verifyBkashIpnRequest/,
    "src/app/api/payments/gateway/sslcommerz/success/route.ts": /validateAndApplySslCommerz/,
    "src/app/api/payments/gateway/sslcommerz/fail/route.ts": /Browser redirects are not trusted payment evidence/,
    "src/app/api/payments/gateway/sslcommerz/cancel/route.ts": /Browser redirects are not trusted payment evidence/,
    "src/app/api/payments/gateway/webhooks/[provider]/route.ts": /verifyAndSettleExternalWebhook/,
    "src/app/api/payments/gateway/ipn/[provider]/route.ts": /verifyAndSettleExternalWebhook/,
  };

  for (const path of routes) {
    const text = source(path);
    if (!/export async function POST/.test(text)) continue;
    const name = routeName(path);
    const exception = exceptions[name];
    if (exception) {
      assert.match(text, exception, `${name} must retain its external-callback authentication/evidence rule.`);
    } else {
      assert.match(text, /assertSameOrigin\(request\)/, `${name} must enforce same-origin POST requests.`);
    }
  }
});

test("admin mutations require an authenticated permission check", () => {
  const financeDomainAccess = source(join(root, "src/lib/finance/department-access.ts"));
  assert.match(financeDomainAccess, /export function canFinanceDomainAction/);
  assert.match(financeDomainAccess, /hasPermission\(user, GLOBAL_ACCESS\[action\]\)/);
  assert.match(financeDomainAccess, /hasPermission\(user, domainPermission\(domain, action\)\)/);

  for (const path of routes.filter((path) => routeName(path).startsWith("src/app/api/admin/"))) {
    const name = routeName(path);
    if (name === "src/app/api/admin/login/route.ts") continue;
    const text = source(path);
    if (!/export async function POST/.test(text)) continue;
    assert.match(text, /getCurrentSession/, `${name} must load the current session.`);
    assert.match(
      text,
      /hasPermission|hasGlobalPermission|isSuperAdmin|canFinanceDomainAction/,
      `${name} must enforce an admin permission directly or through the reviewed finance-domain guard.`,
    );
  }
});

test("Super Admin mutations stay owner-only", () => {
  for (const path of routes.filter((path) => routeName(path).startsWith("src/app/api/super-admin/"))) {
    const name = routeName(path);
    if (name === "src/app/api/super-admin/login/route.ts") continue;
    const text = source(path);
    if (!/export async function POST/.test(text)) continue;
    assert.match(text, /getCurrentSession/, `${name} must load the current session.`);
    assert.match(text, /isSuperAdmin/, `${name} must enforce owner identity.`);
  }
});

test("application redirects never derive their public host from reverse-proxy request URLs", () => {
  const unsafeRedirect = /new URL\([^\n,]+,\s*request\.url\)/;
  for (const path of routes) {
    const text = source(path);
    assert.doesNotMatch(text, unsafeRedirect, `${routeName(path)} contains a proxy-derived redirect.`);
  }
});

test("member-controlled return paths are normalized before redirect use", () => {
  const request = readFileSync(join(root, "src/lib/auth/request.ts"), "utf8");
  const reviews = readFileSync(join(root, "src/app/api/learning/reviews/route.ts"), "utf8");
  const progress = readFileSync(join(root, "src/app/api/learning/progress/route.ts"), "utf8");
  const quiz = readFileSync(join(root, "src/app/api/learning/quizzes/[quizId]/submit/route.ts"), "utf8");

  assert.match(request, /blockedRoots/);
  assert.match(request, /"\/api"/);
  assert.match(reviews, /safeMemberReturnTo/);
  assert.match(progress, /safeMemberReturnTo/);
  assert.match(quiz, /safeMemberReturnTo/);
});


test("password recovery redirects immediately while delivery runs after the response", () => {
  const route = source(join(root, "src/app/api/auth/forgot-password/route.ts"));
  assert.match(route, /after\(\(\) => deliverPasswordReset/);
  assert.match(route, /NextResponse\.redirect\(recoveryDestination\(surface, identifier(?:, origin)?\), 303\)/);
});
