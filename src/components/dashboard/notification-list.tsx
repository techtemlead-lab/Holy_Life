"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DashboardNotification } from "@/generated/prisma/client";
import type { LiveNotificationWindowDetail } from "@/components/layout/notification-bell";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/panel-ui";
import { dashboardStatusTone, titleCaseStatus } from "@/lib/dashboard/status";
import type { RealtimeNotificationItem } from "@/lib/notifications/realtime";

type NotificationEntry = DashboardNotification | RealtimeNotificationItem;

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function formatCreatedAt(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormatter.format(date);
}

export function NotificationList({
  notifications,
  mode = "all",
}: {
  notifications: NotificationEntry[];
  mode?: "all" | "unread";
}) {
  const [prevNotifications, setPrevNotifications] = useState(notifications);
  const [items, setItems] = useState<NotificationEntry[]>(notifications);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (notifications !== prevNotifications) {
    setPrevNotifications(notifications);
    setItems(notifications);
  }

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LiveNotificationWindowDetail>).detail;
      if (!detail) return;

      if (detail.type === "notification") {
        setItems((prev) => {
          const filtered = prev.filter((item) => item.id !== detail.notification.id);
          return [detail.notification, ...filtered];
        });
        return;
      }

      if (detail.type === "read") {
        setItems((prev) => {
          const updated = prev.map((item) =>
            item.id === detail.notificationId ? { ...item, isRead: true } : item,
          );
          return mode === "unread" ? updated.filter((item) => !item.isRead) : updated;
        });
        return;
      }

      if (detail.type === "read-all") {
        setItems((prev) =>
          mode === "unread"
            ? []
            : prev.map((item) => ({ ...item, isRead: true })),
        );
      }
    };

    window.addEventListener("holylife:notifications", handler);
    return () => window.removeEventListener("holylife:notifications", handler);
  }, [mode]);

  const markRead = async (notificationId: string) => {
    setBusyId(notificationId);
    setItems((prev) => {
      const updated = prev.map((item) =>
        item.id === notificationId ? { ...item, isRead: true } : item,
      );
      return mode === "unread" ? updated.filter((item) => !item.isRead) : updated;
    });
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
    } catch {
      // Ignore transient error; stream reconciles state.
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="unified-notification-list">
      {items.map((notification) => (
        <article className={notification.isRead ? "is-read" : "is-unread"} key={notification.id}>
          <span className="unified-notification-icon" aria-hidden="true">
            <Icon
              name={
                notification.department === "HEALTHCARE"
                  ? "heart"
                  : notification.department === "COMMERCE"
                    ? "shop"
                    : notification.department === "LEARNING"
                      ? "learning"
                      : "bell"
              }
              size={19}
            />
          </span>
          <div className="unified-notification-copy">
            <div>
              <strong>{notification.title}</strong>
              {!notification.isRead ? <span className="unified-unread-dot" aria-label="Unread" /> : null}
            </div>
            {notification.message ? <p>{notification.message}</p> : null}
            <span>{formatCreatedAt(notification.createdAt)}</span>
          </div>
          <div className="unified-notification-actions">
            <StatusBadge tone={dashboardStatusTone(notification.kind)}>
              {titleCaseStatus(notification.kind)}
            </StatusBadge>
            {notification.href ? (
              <Link className="ui-button ui-button-quiet" href={notification.href}>
                Open
              </Link>
            ) : null}
            {!notification.isRead ? (
              <button
                className="ui-button ui-button-secondary"
                disabled={busyId === notification.id}
                onClick={() => void markRead(notification.id)}
                type="button"
              >
                Mark read
              </button>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
