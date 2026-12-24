import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (relativePath: string) =>
  readFileSync(path.join(process.cwd(), relativePath), "utf8");

test("prisma/seed.ts keeps MASTER_ADMIN and system role presets synced and runs one-time visibility repair", () => {
  const seed = read("prisma/seed.ts");
  assert.match(seed, /where:\s*\{\s*code:\s*"MASTER_ADMIN"\s*\}/);
  assert.match(seed, /rbac\.system-role-presets\.sync-v2/);
  assert.match(seed, /navigation\.visibility\.repair-v1/);
  assert.match(seed, /navigation\.visibility\.repair-v1\.backup/);
  assert.match(seed, /key:\s*"dashboard\.healthcare\.programs"/);
  assert.match(seed, /key:\s*"dashboard\.healthcare\.records"/);
  assert.match(seed, /key:\s*"dashboard\.learning\.resources"/);
  assert.match(seed, /key:\s*"dashboard\.learning\.certificates"/);
  assert.match(seed, /key:\s*"dashboard\.shopping\.refunds"/);
  assert.match(seed, /key:\s*"dashboard\.live-chat"/);
  assert.match(seed, /key:\s*"dashboard\.support"/);
  assert.match(seed, /key:\s*"admin\.healthcare\.programs"/);
  assert.match(seed, /key:\s*"admin\.healthcare\.finance"/);
  assert.match(seed, /key:\s*"admin\.website\.customize"/);
  assert.match(seed, /key:\s*"admin\.analytics"/);
  assert.match(seed, /key:\s*"admin\.payment-gateways"/);
  assert.match(seed, /key:\s*"admin\.settings"/);
});

test("navigation visibility runtime and API routes support 1-click surface reset and layout revalidation", () => {
  const runtime = read("src/lib/navigation/runtime.ts");
  assert.match(runtime, /export async function clearNavigationVisibility/);
  assert.match(runtime, /invalidateCacheTags\(CACHE_TAGS\.navigationVisibility\)/);

  const navApi = read("src/app/api/super-admin/navigation/visibility/route.ts");
  assert.match(navApi, /assertSameOrigin\(request\)/);
  assert.match(navApi, /if \(!session\?\.user\.isSuperAdmin\)/);
  assert.match(navApi, /action === "show-all"/);
  assert.match(navApi, /clearNavigationVisibility\(surface\)/);
  assert.match(navApi, /writeAuditLog/);
  assert.match(navApi, /revalidatePath\("\/",\s*"layout"\)/);

  const deptApi = read("src/app/api/super-admin/departments/[department]/visibility/route.ts");
  assert.match(deptApi, /revalidatePath\("\/",\s*"layout"\)/);
});

test("department control surfaces PARTIALLY HIDDEN state and visibility table exposes Show all hidden reset", () => {
  const deptPage = read("src/app/super-admin/control/departments/page.tsx");
  assert.match(deptPage, /partiallyHidden/);
  assert.match(deptPage, /PARTIALLY HIDDEN/);
  assert.match(deptPage, /Show department navigation/);
  assert.match(deptPage, /Hide department navigation/);

  const table = read("src/components/navigation/navigation-visibility-table.tsx");
  assert.match(table, /name="action" type="hidden" value="show-all"/);
  assert.match(table, /Show all hidden \(\{counts\.hidden\}\)/);

  const navHub = read("src/app/super-admin/control/navigation/page.tsx");
  assert.match(navHub, /name="action" type="hidden" value="show-all"/);
  assert.match(navHub, /Show all hidden \(\{surface\.hidden\}\)/);
});
