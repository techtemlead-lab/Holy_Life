"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";
import type { LiveNotificationWindowDetail } from "@/components/layout/notification-bell";

export function PatientRxLiveRefresh() {
  const router = useRouter();
  const [alert, setAlert] = useState<{
    title: string;
    message: string | null;
    href: string | null;
  } | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LiveNotificationWindowDetail>).detail;
      if (!detail || detail.type !== "notification") return;
      const item = detail.notification;
      if (item.department !== "HEALTHCARE") return;
      const haystack = `${item.title} ${item.message ?? ""} ${item.href ?? ""}`.toLowerCase();
      if (!haystack.includes("prescription") && !haystack.includes("rx")) return;
      setAlert({
        title: item.title,
        message: item.message ?? null,
        href: item.href ?? null,
      });
      router.refresh();
    };

    window.addEventListener("holylife:notifications", handler);
    return () => window.removeEventListener("holylife:notifications", handler);
  }, [router]);

  if (!alert) return null;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100"
      role="status"
    >
      <div className="flex min-w-0 items-center gap-3">
        <CheckCircle2 className="size-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
        <div className="min-w-0">
          <strong className="block text-sm font-semibold">{alert.title}</strong>
          {alert.message ? (
            <span className="block text-xs text-emerald-800 dark:text-emerald-200">
              {alert.message}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {alert.href ? (
          <Link
            className="inline-flex h-8 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold !text-white transition hover:bg-emerald-800"
            href={alert.href}
            style={{ color: "#ffffff" }}
          >
            Open prescription
          </Link>
        ) : null}
        <button
          aria-label="Dismiss prescription alert"
          className="rounded-md p-1 text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
          onClick={() => setAlert(null)}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
