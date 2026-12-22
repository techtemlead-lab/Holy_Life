import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("admin notifications page shows all notifications with SQL filtering and backend pagination", () => {
  const page = readFileSync("src/app/admin/notifications/page.tsx", "utf8");

  assert.match(page, /requireAdminSession\("\/admin\/notifications"\)/);
  assert.match(page, /system\.notifications\.notification\.manage/);
  assert.match(page, /query\.scope === "mine" \|\| query\.scope === "broadcasts"/);
  assert.match(page, /value="all">All notifications</);
  assert.match(page, /value="mine">My inbox</);
  assert.match(page, /value="broadcasts">Admin broadcasts</);
  assert.match(page, /computePaginationMeta/);
  assert.match(page, /skip: pagination\.skip/);
  assert.match(page, /take: pagination\.pageSize/);
  assert.match(page, /<AdminNotificationsFeed/);
  assert.match(page, /ManagementModeTabs/);
  assert.match(page, /ManagementSearch/);
  assert.match(page, /dataLabel="Notifications"/);
  assert.match(page, /addLabel="Add notification"/);
});

test("admin notification mark-read route enforces origin, session, RBAC/self-scope, SSE publish, and audit log", () => {
  const route = readFileSync("src/app/api/admin/notifications/read/route.ts", "utf8");

  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /isAdminUser\(session\.user\)/);
  assert.match(route, /system\.notifications\.notification\.manage/);
  assert.match(route, /userId: session\.user\.id/);
  assert.match(route, /publishNotificationEvent\(/);
  assert.match(route, /writeAuditLog\(/);
  assert.match(route, /action: "UPDATE"/);
});

test("AdminNotificationsFeed renders full messages, links, mark-read buttons, and live bell sync", () => {
  const feed = readFileSync("src/components/admin/admin-notifications-feed.tsx", "utf8");

  assert.match(feed, /\/api\/admin\/notifications\/read/);
  assert.match(feed, /all: true, scope/);
  assert.match(feed, /Mark all read/);
  assert.match(feed, /Mark read/);
  assert.match(feed, /whitespace-pre-line break-words/);
  assert.match(feed, /holylife:notifications/);
  assert.match(feed, /Open/);
});
