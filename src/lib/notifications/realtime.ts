import { EventEmitter } from "node:events";
import type { DashboardNotificationKind, DepartmentCode } from "@/generated/prisma/client";

export type RealtimeNotificationItem = {
  id: string;
  kind: DashboardNotificationKind;
  department: DepartmentCode | null;
  title: string;
  message: string | null;
  href: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
};

export type NotificationRealtimeEvent =
  | {
      type: "notification";
      userId: string;
      notification: RealtimeNotificationItem;
    }
  | {
      type: "read";
      userId: string;
      notificationId: string;
    }
  | {
      type: "read-all";
      userId: string;
    };

type GlobalWithNotificationBus = typeof globalThis & {
  __holyLifeNotificationBus?: EventEmitter;
};

const globalBus = globalThis as GlobalWithNotificationBus;
const notificationBus =
  globalBus.__holyLifeNotificationBus ??
  (() => {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(0);
    globalBus.__holyLifeNotificationBus = emitter;
    return emitter;
  })();

function userChannel(userId: string): string {
  return `user:${userId}`;
}

export function serializeNotification(row: {
  id: string;
  kind: DashboardNotificationKind;
  department: DepartmentCode | null;
  title: string;
  message: string | null;
  href: string | null;
  isRead: boolean;
  readAt: Date | string | null;
  createdAt: Date | string;
}): RealtimeNotificationItem {
  return {
    id: row.id,
    kind: row.kind,
    department: row.department ?? null,
    title: row.title,
    message: row.message ?? null,
    href: row.href ?? null,
    isRead: row.isRead,
    readAt:
      row.readAt instanceof Date
        ? row.readAt.toISOString()
        : typeof row.readAt === "string"
          ? row.readAt
          : null,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export function publishNotificationEvent(event: NotificationRealtimeEvent): void {
  notificationBus.emit(userChannel(event.userId), event);
}

export function subscribeUserNotifications(
  userId: string,
  listener: (event: NotificationRealtimeEvent) => void,
): () => void {
  const channel = userChannel(userId);
  notificationBus.on(channel, listener);
  return () => {
    notificationBus.off(channel, listener);
  };
}
