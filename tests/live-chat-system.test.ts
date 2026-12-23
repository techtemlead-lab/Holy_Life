import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { adminNavigation, dashboardNavigation } from "../src/config/navigation";
import { permissionsForAdminPath } from "../src/lib/rbac/navigation";
import {
  consumeChatRateLimit,
  publishChatThreadEvent,
  publishStaffChatEvent,
  subscribeChatThread,
  subscribeStaffChat,
} from "../src/lib/chat/realtime";
import {
  generateChatCode,
  isValidChatDepartment,
  normalizeChatDepartment,
  previewChatMessage,
  sanitizeChatAttachmentUrl,
  sanitizeChatBody,
  sanitizeVisitorName,
} from "../src/lib/chat/types";

const read = (path: string) => readFileSync(path, "utf8");

test("live chat validation, formatting, and attachment sanitizers work safely", () => {
  assert.equal(isValidChatDepartment("APPOINTMENT"), true);
  assert.equal(isValidChatDepartment("UNKNOWN"), false);
  assert.equal(normalizeChatDepartment("order"), "ORDER");
  assert.equal(normalizeChatDepartment("invalid"), "GENERAL");

  assert.equal(sanitizeChatBody("  Hello\r\nWorld  "), "Hello\nWorld");
  assert.equal(sanitizeVisitorName("  Dr.   Sadia  "), "Dr. Sadia");
  assert.equal(sanitizeChatAttachmentUrl("/api/media/live-chat-123"), "/api/media/live-chat-123");
  assert.equal(sanitizeChatAttachmentUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeChatAttachmentUrl("https://evil.example/x.png"), null);

  assert.match(generateChatCode(), /^LC-\d{8}-[A-Z0-9]{5}$/);
  assert.equal(previewChatMessage("", true), "Sent an image attachment");
});

test("live chat realtime bus delivers thread and staff events and rate limiter blocks floods", () => {
  const receivedThread: string[] = [];
  const receivedStaff: string[] = [];
  const unsubThread = subscribeChatThread("t-test-1", (evt) => receivedThread.push(evt.type));
  const unsubStaff = subscribeStaffChat((evt) => receivedStaff.push(evt.threadId));

  const typingEvt = {
    type: "typing" as const,
    threadId: "t-test-1",
    by: "customer" as const,
    name: "Test User",
    isTyping: true,
  };
  publishChatThreadEvent("t-test-1", typingEvt);
  publishStaffChatEvent(typingEvt);

  unsubThread();
  unsubStaff();

  assert.deepEqual(receivedThread, ["typing"]);
  assert.deepEqual(receivedStaff, ["t-test-1"]);

  const key = `test-limit-${Date.now()}`;
  assert.equal(consumeChatRateLimit(key, 2).allowed, true);
  assert.equal(consumeChatRateLimit(key, 2).allowed, true);
  assert.equal(consumeChatRateLimit(key, 2).allowed, false);
});

test("live chat migration, API security, SSE streams, and navigation wiring exist", () => {
  const migrationPath = "prisma/migrations/20260917120000_live_chat_system/migration.sql";
  assert.equal(existsSync(migrationPath), true);
  const sql = read(migrationPath);
  assert.match(sql, /CREATE TABLE "LiveChatThread"/);
  assert.match(sql, /CREATE TABLE "LiveChatMessage"/);

  for (const api of [
    "src/app/api/chat/session/route.ts",
    "src/app/api/chat/messages/route.ts",
    "src/app/api/chat/read/route.ts",
    "src/app/api/chat/typing/route.ts",
    "src/app/api/chat/upload/route.ts",
    "src/app/api/admin/chat/threads/[threadId]/messages/route.ts",
    "src/app/api/admin/chat/threads/[threadId]/status/route.ts",
  ]) {
    assert.match(read(api), /assertSameOrigin\(request\)/, `${api} must enforce same-origin`);
  }

  for (const stream of [
    "src/app/api/chat/stream/route.ts",
    "src/app/api/admin/chat/stream/route.ts",
  ]) {
    const src = read(stream);
    assert.match(src, /text\/event-stream/);
    assert.match(src, /X-Accel-Buffering/);
  }

  assert.match(read("src/components/layout/public-shell.tsx"), /<LiveChatWidget/);
  assert.ok(dashboardNavigation.some((item) => item.href === "/dashboard/chat"));
  const comm = adminNavigation.find((item) => item.id === "admin-messages");
  assert.ok(comm?.children?.some((child) => child.href === "/admin/messages/live-chat"));
  assert.ok(permissionsForAdminPath("/admin/messages/live-chat").length > 0);
});

test("live chat tracks guest IP, ignores admin sessions in public widget, and prevents bubble clipping", () => {
  const ipMigration = "prisma/migrations/20260917140000_live_chat_visitor_ip/migration.sql";
  assert.equal(existsSync(ipMigration), true);
  assert.match(read(ipMigration), /ADD COLUMN "visitorIp"/);
  assert.match(read(ipMigration), /ADD COLUMN "visitorUserAgent"/);

  const service = read("src/lib/chat/service.ts");
  assert.match(service, /!session\.user\.isSuperAdmin && !isAdminUser\(session\.user\)/);
  assert.match(service, /visitorIp:\s*input\.visitorIp/);

  const shell = read("src/components/layout/public-shell.tsx");
  assert.match(shell, /session && !session\.user\.isSuperAdmin && !isAdminUser\(session\.user\)/);

  const desk = read("src/components/chat/admin-live-chat-desk.tsx");
  assert.match(desk, /min-w-0 flex-col overflow-hidden p-0/);
  assert.match(desk, /Tracked IP Address/);
  assert.match(desk, /activeThread\.visitorIp/);
});
