import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  publishNotificationEvent,
  serializeNotification,
  subscribeUserNotifications,
  type NotificationRealtimeEvent,
} from "../src/lib/notifications/realtime";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("realtime notification bus delivers isolated events per user and cleans up unsubscribed listeners", () => {
  const userAEvents: NotificationRealtimeEvent[] = [];
  const userBEvents: NotificationRealtimeEvent[] = [];

  const unsubA = subscribeUserNotifications("user-a-test", (event) => {
    userAEvents.push(event);
  });
  const unsubB = subscribeUserNotifications("user-b-test", (event) => {
    userBEvents.push(event);
  });

  const now = new Date("2026-12-17T06:00:00.000Z");
  const serialized = serializeNotification({
    id: "notif-1",
    kind: "ACTION",
    department: "HEALTHCARE",
    title: "Appointment confirmed",
    message: "Online Video · 11:00 AM",
    href: "/dashboard/healthcare/appointments/apt-1",
    isRead: false,
    readAt: null,
    createdAt: now,
  });

  publishNotificationEvent({
    type: "notification",
    userId: "user-a-test",
    notification: serialized,
  });

  assert.equal(userAEvents.length, 1);
  assert.equal(userBEvents.length, 0);
  assert.equal(userAEvents[0]?.type, "notification");
  if (userAEvents[0]?.type === "notification") {
    assert.equal(userAEvents[0].notification.createdAt, "2026-12-17T06:00:00.000Z");
    assert.equal(userAEvents[0].notification.title, "Appointment confirmed");
  }

  unsubA();
  publishNotificationEvent({
    type: "read-all",
    userId: "user-a-test",
  });
  assert.equal(userAEvents.length, 1);

  publishNotificationEvent({
    type: "read",
    userId: "user-b-test",
    notificationId: "notif-2",
  });
  assert.equal(userBEvents.length, 1);
  unsubB();
});

test("SSE stream, JSON snapshot, and mark-read routes enforce session & origin safety", () => {
  const stream = read("src/app/api/notifications/stream/route.ts");
  const snapshot = read("src/app/api/notifications/route.ts");
  const readRoute = read("src/app/api/notifications/read/route.ts");

  assert.match(stream, /text\/event-stream/);
  assert.match(stream, /X-Accel-Buffering": "no"/);
  assert.match(stream, /subscribeUserNotifications/);
  assert.match(stream, /getCurrentSession/);
  assert.match(stream, /formatSse\("init"/);

  assert.match(snapshot, /getCurrentSession/);
  assert.match(snapshot, /unreadCount/);
  assert.match(snapshot, /serializeNotification/);

  assert.match(readRoute, /assertSameOrigin/);
  assert.match(readRoute, /getCurrentSession/);
  assert.match(readRoute, /publishNotificationEvent/);
});

test("notification creators and UI surfaces wire live pub/sub and NotificationBell", () => {
  const creator = read("src/lib/dashboard/notifications.ts");
  const broadcast = read("src/app/api/admin/notifications/send/route.ts");
  const shell = read("src/components/layout/panel-shell.tsx");
  const bell = read("src/components/layout/notification-bell.tsx");
  const list = read("src/components/dashboard/notification-list.tsx");

  assert.match(creator, /publishNotificationEvent\(/);
  assert.match(creator, /export async function notifySuperAdmins/);
  assert.match(broadcast, /publishNotificationEvent\(/);
  assert.match(shell, /<NotificationBell/);
  assert.match(shell, /withLiveNotificationBadge/);
  assert.match(bell, /new EventSource\("\/api\/notifications\/stream"\)/);
  assert.match(bell, /data-notification-popover="true"/);
  assert.match(bell, /data-live-toast="true"/);
  assert.match(list, /holylife:notifications/);
});
