"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ExternalLink,
  HeartPulse,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import type { LiveNotificationWindowDetail } from "@/components/layout/notification-bell";
import { StatusBadge } from "@/components/ui/panel-ui";
import { dashboardStatusTone, titleCaseStatus } from "@/lib/dashboard/status";
import { cn } from "@/lib/utils";

export type AdminNotificationRow = {
  id: string;
  userId: string;
  kind: string;
  department: string;
  title: string;
  message: string | null;
  href: string | null;
  isRead: boolean;
  createdAt: string;
  recipientName: string;
  recipientContact: string | null;
  isBroadcast: boolean;
};

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function formatCreatedAt(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dateFormatter.format(date);
}

function broadcastNotificationSync(detail: LiveNotificationWindowDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("holylife:notifications", { detail }));
}

function DepartmentGlyph({ department, kind }: { department: string; kind: string }) {
  const toneClasses =
    kind === "WARNING"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : kind === "ACTION"
        ? "border-teal-200 bg-teal-50 text-teal-700"
        : kind === "SUCCESS"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-slate-50 text-slate-600";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg border",
        toneClasses,
      )}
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

export function AdminNotificationsFeed({
  notifications,
  scope,
  totalUnreadInScope,
  currentUserId,
  readFilter,
}: {
  notifications: AdminNotificationRow[];
  scope: "all" | "mine" | "broadcasts";
  totalUnreadInScope: number;
  currentUserId: string;
  readFilter: string;
}) {
  const router = useRouter();
  const [prevProp, setPrevProp] = useState(notifications);
  const [items, setItems] = useState<AdminNotificationRow[]>(notifications);
  const [prevUnread, setPrevUnread] = useState(totalUnreadInScope);
  const [unreadCount, setUnreadCount] = useState(totalUnreadInScope);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (notifications !== prevProp) {
    setPrevProp(notifications);
    setItems(notifications);
  }
  if (totalUnreadInScope !== prevUnread) {
    setPrevUnread(totalUnreadInScope);
    setUnreadCount(totalUnreadInScope);
  }

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LiveNotificationWindowDetail>).detail;
      if (!detail) return;
      if (detail.type === "read") {
        setItems((prev) => {
          const next = prev.map((item) =>
            item.id === detail.notificationId ? { ...item, isRead: true } : item,
          );
          return readFilter === "UNREAD" ? next.filter((item) => !item.isRead) : next;
        });
      }
      if (detail.type === "read-all") {
        setItems((prev) =>
          prev.map((item) =>
            item.userId === currentUserId ? { ...item, isRead: true } : item,
          ),
        );
      }
    };

    window.addEventListener("holylife:notifications", handler);
    return () => window.removeEventListener("holylife:notifications", handler);
  }, [currentUserId, readFilter]);

  const markSingleRead = async (item: AdminNotificationRow, navigateTo?: string | null) => {
    setBusyId(item.id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        myUnreadCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMessage(data.error ?? "Could not mark notification as read.");
        return;
      }

      setItems((prev) => {
        const next = prev.map((row) =>
          row.id === item.id ? { ...row, isRead: true } : row,
        );
        return readFilter === "UNREAD" ? next.filter((row) => !row.isRead) : next;
      });
      if (!item.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      if (item.userId === currentUserId && typeof data.myUnreadCount === "number") {
        broadcastNotificationSync({
          type: "read",
          notificationId: item.id,
          unreadCount: data.myUnreadCount,
        });
      }
      if (navigateTo) {
        router.push(navigateTo);
      }
    } catch {
      setErrorMessage("Network error while marking notification as read.");
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setBusyAll(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true, scope }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        myUnreadCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMessage(data.error ?? "Could not mark notifications as read.");
        return;
      }

      setItems((prev) =>
        readFilter === "UNREAD" ? [] : prev.map((row) => ({ ...row, isRead: true })),
      );
      setUnreadCount(0);
      if (typeof data.myUnreadCount === "number") {
        broadcastNotificationSync({
          type: "read-all",
          unreadCount: data.myUnreadCount,
        });
      }
      router.refresh();
    } catch {
      setErrorMessage("Network error while marking notifications as read.");
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <strong className="font-semibold text-slate-900">
            {unreadCount} unread
          </strong>
          <span>·</span>
          <span>
            {scope === "mine"
              ? "My inbox"
              : scope === "broadcasts"
                ? "Admin broadcasts"
                : "All platform notifications"}
          </span>
        </div>

        <button
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white! transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={busyAll || unreadCount === 0}
          onClick={() => void markAllRead()}
          style={{ color: "#ffffff" }}
          type="button"
        >
          <CheckCheck className="size-3.5" />
          <span>{busyAll ? "Marking..." : "Mark all read"}</span>
        </button>
      </div>

      {errorMessage ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
          {errorMessage}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
          <Bell className="mb-2 size-7 text-slate-300" />
          <p className="text-sm font-semibold text-slate-800">No notifications here</p>
          <p className="mt-1 text-xs text-slate-500">
            Change your search or filters, or wait for new platform updates.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          {items.map((item) => {
            const isOwn = item.userId === currentUserId;
            return (
              <article
                className={cn(
                  "flex flex-col gap-3 p-4 transition sm:flex-row sm:items-start sm:justify-between",
                  !item.isRead ? "bg-teal-50/40" : "bg-white hover:bg-slate-50/60",
                )}
                key={item.id}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <DepartmentGlyph department={item.department} kind={item.kind} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      {!item.isRead ? (
                        <span
                          aria-label="Unread"
                          className="size-2 shrink-0 rounded-full bg-teal-600"
                        />
                      ) : null}
                    </div>

                    <p className="whitespace-pre-line break-words text-sm leading-relaxed text-slate-700">
                      {item.message ?? "No message body provided."}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500">
                      <StatusBadge tone={dashboardStatusTone(item.kind)}>
                        {titleCaseStatus(item.kind)}
                      </StatusBadge>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-600">
                        {titleCaseStatus(item.department)}
                      </span>
                      <StatusBadge tone={item.isRead ? "neutral" : "info"}>
                        {item.isRead ? "Read" : "Unread"}
                      </StatusBadge>
                      {item.isBroadcast ? (
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                          Broadcast
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                        <UserRound className="size-3 text-slate-400" />
                        <span>{item.recipientName}</span>
                        {isOwn ? (
                          <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                            You
                          </span>
                        ) : null}
                        {item.recipientContact ? (
                          <span className="text-slate-400">· {item.recipientContact}</span>
                        ) : null}
                      </span>
                      <span>·</span>
                      <span>{formatCreatedAt(item.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  {item.href ? (
                    item.isRead ? (
                      <Link
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        href={item.href}
                      >
                        <span>Open</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    ) : (
                      <button
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                        disabled={busyId === item.id}
                        onClick={() => void markSingleRead(item, item.href)}
                        type="button"
                      >
                        <span>Open</span>
                        <ExternalLink className="size-3" />
                      </button>
                    )
                  ) : null}

                  {!item.isRead ? (
                    <button
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      disabled={busyId === item.id}
                      onClick={() => void markSingleRead(item)}
                      type="button"
                    >
                      <Check className="size-3.5 text-teal-700" />
                      <span>{busyId === item.id ? "Saving..." : "Mark read"}</span>
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
