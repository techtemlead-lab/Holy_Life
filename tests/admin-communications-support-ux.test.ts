import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

test("admin communications center surfaces live providers, chat, support, and template presets", () => {
  const page = read("src/app/admin/messages/page.tsx");
  const presets = read("src/components/messaging/campaign-composer-presets.tsx");

  assert.match(page, /getPublicMessagingProviderSettings/);
  assert.match(page, /\/admin\/messages\/live-chat/);
  assert.match(page, /\/admin\/messages\/support/);
  assert.match(page, /\/super-admin\/settings\?tab=messaging/);
  assert.match(page, /presetCode/);
  assert.match(page, /active-member-recipients/);
  assert.match(page, /CampaignComposerPresets/);
  assert.match(presets, /1-click message presets/);
});

test("admin support queue provides latest message previews, status tabs, quick resolve, and ticket creation", () => {
  const page = read("src/app/admin/messages/support/page.tsx");
  const api = read("src/app/api/admin/messages/support/route.ts");
  const statusApi = read("src/app/api/admin/messages/support/[ticketId]/status/route.ts");

  assert.match(page, /messages:\s*\{\s*orderBy:\s*\{\s*createdAt:\s*"desc"\s*\},\s*take:\s*1/);
  assert.match(page, /Create support ticket for member/);
  assert.match(page, /action="\/api\/admin\/messages\/support"/);
  assert.match(page, /name="returnTo" type="hidden" value="\/admin\/messages\/support"/);
  assert.match(page, /Waiting on user/);

  assert.match(api, /assertSameOrigin\(request\)/);
  assert.match(api, /getCurrentSession\(\)/);
  assert.match(api, /hasPermission\(session\.user,\s*"system\.messaging\.campaign\.send"\)/);
  assert.match(api, /isSuperAdmin/);
  assert.match(api, /writeAuditLog\(/);

  assert.match(statusApi, /resolveSafeReturnPath/);
  assert.match(statusApi, /priority/);
  assert.match(statusApi, /hasPermission\(session\.user,\s*"system\.messaging\.campaign\.send"\)/);
});

test("admin support ticket detail uses quick-reply composer and status/priority controls", () => {
  const page = read("src/app/admin/messages/support/[ticketId]/page.tsx");
  const composer = read("src/components/messaging/support-reply-composer.tsx");

  assert.match(page, /SupportReplyComposer/);
  assert.match(page, /name="priority"/);
  assert.match(page, /Reopen ticket/);
  assert.match(page, /patientProfile/);
  assert.match(composer, /Quick replies/);
  assert.match(composer, /name="message"/);
  assert.match(composer, /Send reply/);
});
