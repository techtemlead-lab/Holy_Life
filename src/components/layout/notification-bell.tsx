"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  HeartPulse,
  ShoppingBag,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { uiText } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/config";
import type { RealtimeNotificationItem } from "@/lib/notifications/realtime";
import { cn } from "@/lib/utils";

type PanelSurface = "dashboard" | "admin" | "super-admin";

type ToastEntry = RealtimeNotificationItem & {
  toastKey: string;
};

export type LiveNotificationWindowDetail =
  | { type: "init"; unreadCount: number; notifications: RealtimeNotificationItem[] }
  | { type: "notification"; unreadCount: number; notification: RealtimeNotificationItem }
  | { type: "read"; unreadCount: number; notificationId: string }
  | { type: "read-all"; unreadCount: number };

function broadcastNotificationsEvent(detail: LiveNotificationWindowDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("holylife:notifications", { detail }));
}

function formatRelativeTime(iso: string, locale: Locale): string {
  const created = new Date(iso).getTime();
  if (!Number.isFinite(created)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - created) / 1000));
  if (diffSec < 45) return locale === "bn" ? "এইমাত্র" : "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return locale === "bn" ? `${diffMin}মি আগে` : `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return locale === "bn" ? `${diffHour}ঘ আগে` : `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return locale === "bn" ? `${diffDay}দিন আগে` : `${diffDay}d ago`;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    month: "short",
    day: "numeric",
  }).format(created);
}

function DepartmentIcon({
  department,
  kind,
}: {
  department: RealtimeNotificationItem["department"];
  kind: RealtimeNotificationItem["kind"];
}) {
  const toneClass =
    kind === "WARNING"
      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60"
      : kind === "ACTION"
        ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900/60"
        : kind === "SUCCESS"
          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60"
          : "bg-secondary text-muted-foreground border-border";

  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border",
        toneClass,
      )}
      aria-hidden="true"
    >
      {department === "HEALTHCARE" ? (
        <HeartPulse className="size-4" />
      ) : department === "COMMERCE" ? (
        <ShoppingBag className="size-4" />
      ) : department === "LEARNING" ? (
        <BookOpen className="size-4" />
      ) : (
        <Bell className="size-4" />
      )}
    </span>
  );
}

export function NotificationBell({
  initialUnreadCount = 0,
  locale,
  surface,
  onUnreadChange,
}: {
  initialUnreadCount?: number;
  locale: Locale;
  surface: PanelSurface;
  onUnreadChange?: (count: number) => void;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [items, setItems] = useState<RealtimeNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [streamState, setStreamState] = useState<"connecting" | "live" | "reconnecting">("connecting");
  const [ringing, setRinging] = useState(false);
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  const inboxHref =
    surface === "dashboard" ? "/dashboard/notifications" : "/admin/notifications";

  useEffect(() => {
    onUnreadChange?.(unreadCount);
  }, [onUnreadChange, unreadCount]);

  const dismissToast = useCallback((toastKey: string) => {
    setToasts((prev) => prev.filter((item) => item.toastKey !== toastKey));
  }, []);

  const pushLiveToast = useCallback(
    (notification: RealtimeNotificationItem) => {
      const toastKey = `${notification.id}-${Date.now()}`;
      setToasts((prev) => [{ ...notification, toastKey }, ...prev].slice(0, 2));
      setRinging(true);
      setTimeout(() => setRinging(false), 1200);
      setTimeout(() => dismissToast(toastKey), 6500);
    },
    [dismissToast],
  );

  const syncSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=25", { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        unreadCount: number;
        notifications: RealtimeNotificationItem[];
      };
      setItems(payload.notifications);
      setUnreadCount(payload.unreadCount);
      for (const n of payload.notifications) {
        seenIdsRef.current.add(n.id);
      }
      broadcastNotificationsEvent({
        type: "init",
        unreadCount: payload.unreadCount,
        notifications: payload.notifications,
      });
    } catch {
      // Ignore transient network errors when resyncing.
    }
  }, []);

  useEffect(() => {
    let source: EventSource | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      source = new EventSource("/api/notifications/stream");

      source.onopen = () => {
        if (!disposed) setStreamState("live");
      };

      source.addEventListener("init", (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            unreadCount: number;
            notifications: RealtimeNotificationItem[];
          };
          setStreamState("live");
          setItems(payload.notifications);
          setUnreadCount(payload.unreadCount);
          seenIdsRef.current = new Set(payload.notifications.map((n) => n.id));
          initializedRef.current = true;
          broadcastNotificationsEvent({
            type: "init",
            unreadCount: payload.unreadCount,
            notifications: payload.notifications,
          });
        } catch {
          // Ignore malformed event payloads.
        }
      });

      source.addEventListener("notification", (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            notification: RealtimeNotificationItem;
            unreadCount: number;
          };
          const incoming = payload.notification;
          setUnreadCount(payload.unreadCount);
          setItems((prev) => {
            const withoutSame = prev.filter((item) => item.id !== incoming.id);
            return [incoming, ...withoutSame].slice(0, 30);
          });
          broadcastNotificationsEvent({
            type: "notification",
            unreadCount: payload.unreadCount,
            notification: incoming,
          });
          if (initializedRef.current && !seenIdsRef.current.has(incoming.id)) {
            seenIdsRef.current.add(incoming.id);
            pushLiveToast(incoming);
          } else {
            seenIdsRef.current.add(incoming.id);
          }
        } catch {
          // Ignore malformed event payloads.
        }
      });

      source.addEventListener("read", (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            notificationId: string;
            unreadCount: number;
          };
          setUnreadCount(payload.unreadCount);
          setItems((prev) =>
            prev.map((item) =>
              item.id === payload.notificationId ? { ...item, isRead: true } : item,
            ),
          );
          broadcastNotificationsEvent({
            type: "read",
            unreadCount: payload.unreadCount,
            notificationId: payload.notificationId,
          });
        } catch {
          // Ignore malformed event payloads.
        }
      });

      source.addEventListener("read-all", (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            unreadCount: number;
          };
          setUnreadCount(payload.unreadCount ?? 0);
          setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
          broadcastNotificationsEvent({
            type: "read-all",
            unreadCount: payload.unreadCount ?? 0,
          });
        } catch {
          // Ignore malformed event payloads.
        }
      });

      source.onerror = () => {
        if (!disposed) {
          setStreamState("reconnecting");
        }
      };
    };

    connect();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncSnapshot();
      }
    };
    const onOnline = () => {
      void syncSnapshot();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      source?.close();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [pushLiveToast, syncSnapshot]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const markSingleRead = async (notificationId: string) => {
    setBusyId(notificationId);
    setItems((prev) =>
      prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { unreadCount?: number };
        if (typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
          broadcastNotificationsEvent({
            type: "read",
            unreadCount: data.unreadCount,
            notificationId,
          });
        }
      }
    } catch {
      // SSE or next snapshot reconciles.
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setBusyAll(true);
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        broadcastNotificationsEvent({ type: "read-all", unreadCount: 0 });
      }
    } catch {
      // Ignore transient network errors.
    } finally {
      setBusyAll(false);
    }
  };

  const visibleItems = useMemo(
    () => (filter === "unread" ? items.filter((item) => !item.isRead) : items),
    [filter, items],
  );

  const badgeText = unreadCount > 99 ? "99+" : unreadCount > 0 ? String(unreadCount) : null;

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={uiText(locale, "common.notifications")}
          className={cn(
            "relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
            ringing && "scale-105 ring-2 ring-teal-500/40",
          )}
          data-live-unread={unreadCount}
          data-stream-state={streamState}
          onClick={() => setOpen((current) => !current)}
          type="button"
        >
          <Bell className="size-[19px]" />
          {badgeText ? (
            <span
              className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold leading-none text-white shadow-xs ring-2 ring-background"
              data-notification-badge="true"
            >
              {badgeText}
            </span>
          ) : null}
        </button>

        {open ? (
          <div
            aria-label={uiText(locale, "common.notifications")}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[380px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl"
            data-notification-popover="true"
            role="dialog"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <strong className="text-sm font-semibold">
                  {locale === "bn" ? "নোটিফিকেশন" : "Notifications"}
                </strong>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                    streamState === "live"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      streamState === "live"
                        ? "animate-pulse bg-emerald-500"
                        : "bg-amber-500",
                    )}
                  />
                  {streamState === "live"
                    ? locale === "bn"
                      ? "লাইভ"
                      : "Live"
                    : locale === "bn"
                      ? "পুনঃসংযোগ"
                      : "Syncing"}
                </span>
              </div>

              {unreadCount > 0 ? (
                <button
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-teal-700 transition-colors hover:bg-secondary dark:text-teal-300"
                  disabled={busyAll}
                  onClick={markAllRead}
                  type="button"
                >
                  <CheckCheck className="size-3.5" />
                  <span>{locale === "bn" ? "সব পঠিত করুন" : "Mark all read"}</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1 border-b border-border bg-secondary/40 px-3 py-2">
              <button
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  filter === "all"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setFilter("all")}
                type="button"
              >
                {locale === "bn" ? "সব" : "All"}
              </button>
              <button
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  filter === "unread"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setFilter("unread")}
                type="button"
              >
                <span>{locale === "bn" ? "অপঠিত" : "Unread"}</span>
                {unreadCount > 0 ? (
                  <Badge className="h-4 px-1.5 text-[10px]" variant="secondary">
                    {unreadCount}
                  </Badge>
                ) : null}
              </button>
            </div>

            <div className="max-h-[360px] divide-y divide-border overflow-y-auto">
              {visibleItems.length ? (
                visibleItems.map((item) => (
                  <div
                    className={cn(
                      "group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-secondary/50",
                      !item.isRead && "bg-teal-50/40 dark:bg-teal-950/15",
                    )}
                    key={item.id}
                  >
                    <DepartmentIcon department={item.department} kind={item.kind} />
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={async () => {
                        if (!item.isRead) {
                          void markSingleRead(item.id);
                        }
                        if (item.href) {
                          setOpen(false);
                          router.push(item.href);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-foreground">
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatRelativeTime(item.createdAt, locale)}
                        </span>
                      </div>
                      {item.message ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {item.message}
                        </p>
                      ) : null}
                    </div>
                    {!item.isRead ? (
                      <button
                        aria-label={locale === "bn" ? "পঠিত হিসেবে চিহ্নিত করুন" : "Mark as read"}
                        className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-teal-600 hover:bg-teal-100/70 dark:text-teal-300 dark:hover:bg-teal-900/40"
                        disabled={busyId === item.id}
                        onClick={() => void markSingleRead(item.id)}
                        title={locale === "bn" ? "পঠিত" : "Mark read"}
                        type="button"
                      >
                        <Check className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                  <Bell className="mb-2 size-7 text-muted-foreground/50" />
                  <p className="text-sm font-medium text-foreground">
                    {locale === "bn" ? "কোনো নোটিফিকেশন নেই" : "All caught up"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {locale === "bn"
                      ? "নতুন আপডেট এলে এখানে রিয়েল-টাইমে দেখাবে।"
                      : "New updates will arrive here in real time."}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-4 py-2.5">
              <Link
                className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-300"
                href={inboxHref}
                onClick={() => setOpen(false)}
              >
                {locale === "bn" ? "সব নোটিফিকেশন দেখুন" : "View all notifications"}
              </Link>
              <button
                className="text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
                type="button"
              >
                {uiText(locale, "common.close")}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {toasts.length && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-live="polite"
              className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[360px] max-w-[calc(100vw-24px)] flex-col gap-2.5"
              data-live-toast-stack="true"
            >
              {toasts.map((toast) => (
                <div
                  className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 text-card-foreground shadow-lg animate-in fade-in slide-in-from-bottom-3"
                  data-live-toast="true"
                  key={toast.toastKey}
                  role="status"
                >
                  <DepartmentIcon department={toast.department} kind={toast.kind} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-teal-500" />
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                        {locale === "bn" ? "নতুন আপডেট" : "Live notification"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold">{toast.title}</p>
                    {toast.message ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {toast.message}
                      </p>
                    ) : null}
                    {toast.href ? (
                      <Link
                        className="mt-2 inline-flex text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
                        href={toast.href}
                        onClick={() => {
                          dismissToast(toast.toastKey);
                          if (!toast.isRead) void markSingleRead(toast.id);
                        }}
                      >
                        {locale === "bn" ? "বিস্তারিত দেখুন →" : "Open details →"}
                      </Link>
                    ) : null}
                  </div>
                  <button
                    aria-label={uiText(locale, "common.close")}
                    className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    onClick={() => dismissToast(toast.toastKey)}
                    type="button"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
