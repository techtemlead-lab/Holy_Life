import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.48 places payment workspaces inside appointment, commerce, and course sections", () => {
  const navigation = read("src/config/navigation.ts");
  for (const path of [
    "/admin/healthcare/appointments/payments/online",
    "/admin/healthcare/appointments/payments/manual",
    "/admin/healthcare/appointments/payments/transactions",
    "/admin/commerce/payments/online",
    "/admin/commerce/payments/manual",
    "/admin/commerce/payments/transactions",
    "/admin/learning/payments/online",
    "/admin/learning/payments/manual",
    "/admin/learning/payments/transactions",
  ]) {
    assert.match(navigation, new RegExp(path.replaceAll("/", "\\/")));
  }
  assert.match(navigation, /label: "Financial overview"/);
  assert.match(navigation, /label: "Overall transactions"/);
  const financeBlock = navigation.slice(navigation.indexOf('id: "admin-finance"'), navigation.indexOf('id: "admin-notifications"'));
  assert.doesNotMatch(financeBlock, /label: "Online gateway"/);
  assert.doesNotMatch(financeBlock, /label: "Manual payments"/);
});

test("V11.48 scopes finance queries to the owning payment domain", () => {
  const financeQueries = read("src/lib/finance/queries.ts");
  const gatewayQueries = read("src/lib/payments/gateway/queries.ts");
  const workspace = read("src/components/finance/department-payment-workspace.tsx");
  assert.match(financeQueries, /domain\?: PaymentDomain \| null/);
  assert.match(financeQueries, /account: \{ is: \{ domain \} \}/);
  assert.match(gatewayQueries, /domain\?: PaymentDomain \| null/);
  assert.match(gatewayQueries, /where: domain \? \{ account: \{ is: \{ domain \} \} \}/);
  assert.match(workspace, /listFinanceAccounts\(\{[\s\S]*domain,/);
  assert.match(workspace, /listAdminGatewayAttempts\(100, domain\)/);
  assert.match(workspace, /listFinanceTransactions\([\s\S]*300,[\s\S]*domain,/);
});

test("V11.48 authorizes department payment actions without weakening global finance access", () => {
  const access = read("src/lib/finance/department-access.ts");
  const navigationRbac = read("src/lib/rbac/navigation.ts");
  assert.match(access, /healthcare\.appointments\.payment\.update/);
  assert.match(access, /commerce\.orders\.order\.update-status/);
  assert.match(access, /commerce\.orders\.refund\.approve/);
  assert.match(access, /learning\.enrollments\.enrollment\.manage/);
  assert.match(access, /system\.finance\.payment\.record/);
  assert.match(access, /system\.finance\.gateway\.manage/);
  assert.match(navigationRbac, /ownPermissions\.some\(\(permission\) => can\(permission\)\)/);
  assert.match(navigationRbac, /system\.finance\.payment\.view/);
  assert.match(navigationRbac, /system\.finance\.gateway\.view/);
});

test("V11.48 payment mutations resolve the account domain before permission checks and redirect back to that department", () => {
  const record = read("src/app/api/admin/finance/payments/record/route.ts");
  const review = read("src/app/api/admin/finance/transactions/[transactionId]/review/route.ts");
  const gateway = read("src/app/api/admin/finance/gateways/[attemptId]/revalidate/route.ts");
  for (const source of [record, review, gateway]) {
    assert.match(source, /paymentWorkspacePath/);
    assert.match(source, /canFinanceDomainAction/);
    assert.match(source, /department: .*\.domain/);
  }
  assert.match(record, /db\.paymentAccount\.findUnique/);
  assert.match(review, /db\.paymentTransaction\.findUnique/);
  assert.match(gateway, /db\.paymentGatewayAttempt\.findUnique/);
});

test("V11.48 keeps Finance & reports as an overall read-only summary and ledger", () => {
  const overview = read("src/app/admin/finance/page.tsx");
  const transactions = read("src/app/admin/finance/transactions/page.tsx");
  const reports = read("src/app/admin/reports/page.tsx");
  assert.match(overview, /Financial overview/);
  assert.match(overview, /Operational payment actions stay inside the owning department/);
  assert.match(overview, /financeReportSummary\(\)/);
  assert.match(transactions, /Overall transaction ledger/);
  assert.match(reports, /Department payment confirmation and gateway operations are managed inside the owning department/);
  assert.doesNotMatch(overview, /Record verified payment/);
  assert.doesNotMatch(overview, /Revalidate/);
});

test("V11.48 keeps old unified finance URLs as compatibility redirects instead of duplicate operational pages", () => {
  const payments = read("src/app/admin/finance/payments/page.tsx");
  const gateways = read("src/app/admin/finance/gateways/page.tsx");
  assert.match(payments, /paymentWorkspacePath\(domain, "manual"\)/);
  assert.match(gateways, /paymentWorkspacePath\(domain, "online"\)/);
  assert.doesNotMatch(payments, /Record verified payment/);
  assert.doesNotMatch(gateways, /Recent gateway attempts/);
});
