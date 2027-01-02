"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";
import {
  dismissToast,
  subscribeToasts,
  toast,
  type ToastItem,
  type ToastVariant,
} from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

const VARIANT_META: Record<
  ToastVariant,
  {
    container: string;
    iconWrap: string;
    title: string;
    progress: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    container:
      "border-emerald-200/90 bg-card/95 dark:border-emerald-900/70 dark:bg-card/95",
    iconWrap:
      "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-400 dark:ring-emerald-900/70",
    title: "text-emerald-950 dark:text-emerald-100",
    progress: "bg-emerald-500",
    Icon: CheckCircle2,
  },
  error: {
    container:
      "border-rose-200/90 bg-card/95 dark:border-rose-900/70 dark:bg-card/95",
    iconWrap:
      "bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-950/70 dark:text-rose-400 dark:ring-rose-900/70",
    title: "text-rose-950 dark:text-rose-100",
    progress: "bg-rose-500",
    Icon: XCircle,
  },
  warning: {
    container:
      "border-amber-200/90 bg-card/95 dark:border-amber-900/70 dark:bg-card/95",
    iconWrap:
      "bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-950/70 dark:text-amber-400 dark:ring-amber-900/70",
    title: "text-amber-950 dark:text-amber-100",
    progress: "bg-amber-500",
    Icon: AlertTriangle,
  },
  info: {
    container:
      "border-sky-200/90 bg-card/95 dark:border-sky-900/70 dark:bg-card/95",
    iconWrap:
      "bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 dark:bg-sky-950/70 dark:text-sky-400 dark:ring-sky-900/70",
    title: "text-sky-950 dark:text-sky-100",
    progress: "bg-sky-500",
    Icon: Info,
  },
};

function ToastCard({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const remainingRef = useRef(item.duration);
  const lastTickRef = useRef<number>(0);
  const meta = VARIANT_META[item.variant];
  const StatusIcon = meta.Icon;

  useEffect(() => {
    if (paused || item.duration <= 0) return;
    lastTickRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      remainingRef.current = Math.max(0, remainingRef.current - delta);
      setProgress((remainingRef.current / item.duration) * 100);
      if (remainingRef.current <= 0) {
        window.clearInterval(timer);
        dismissToast(item.id);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [item.duration, item.id, paused]);

  return (
    <div
      className={cn(
        "pointer-events-auto relative overflow-hidden rounded-xl border p-3.5 shadow-[0_10px_30px_-8px_rgb(15_23_42/18%),0_4px_12px_-4px_rgb(15_23_42/8%)] backdrop-blur-md transition-all animate-in fade-in-0 slide-in-from-top-2 sm:slide-in-from-right-4 duration-200",
        meta.container,
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      role={item.variant === "error" ? "alert" : "status"}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
            meta.iconWrap,
          )}
        >
          <StatusIcon className="size-4" />
        </span>

        <div className="min-w-0 flex-1 pr-5">
          <p className={cn("text-xs font-bold leading-snug", meta.title)}>
            {item.title}
          </p>
          <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-muted-foreground">
            {item.message}
          </p>
        </div>

        <button
          aria-label="Dismiss notification"
          className="absolute right-2.5 top-2.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          onClick={() => dismissToast(item.id)}
          type="button"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {item.duration > 0 ? (
        <div className="absolute inset-x-0 bottom-0 h-[2.5px] bg-muted/40">
          <div
            className={cn("h-full transition-[width] duration-75 ease-linear", meta.progress)}
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

const FLASH_KEYS: Array<{ param: string; variant: ToastVariant; title: string }> = [
  { param: "success", variant: "success", title: "Saved" },
  { param: "error", variant: "error", title: "Action failed" },
  { param: "warning", variant: "warning", title: "Heads up" },
  { param: "info", variant: "info", title: "Notice" },
];

function FlashToastListener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const lastProcessedRef = useRef<string>("");

  useEffect(() => {
    const query = searchParams.toString();
    if (!query) return;
    const signature = `${pathname}?${query}`;
    if (lastProcessedRef.current === signature) return;

    const matched: Array<{ param: string; variant: ToastVariant; title: string; value: string }> = [];
    for (const entry of FLASH_KEYS) {
      const val = searchParams.get(entry.param)?.trim();
      if (val) {
        matched.push({ ...entry, value: val });
      }
    }
    if (matched.length === 0) return;

    lastProcessedRef.current = signature;
    for (const item of matched) {
      toast[item.variant](item.value, {
        title: item.title,
        id: `flash:${pathname}:${item.param}:${item.value}`,
      });
    }

    // Strip consumed flash params cleanly from the URL so refresh never replays the toast
    try {
      const nextUrl = new URL(window.location.href);
      let changed = false;
      for (const item of matched) {
        if (nextUrl.searchParams.has(item.param)) {
          nextUrl.searchParams.delete(item.param);
          changed = true;
        }
      }
      if (changed) {
        const clean = `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
        window.history.replaceState(window.history.state, "", clean);
      }
    } catch {
      // ignore URL cleanup failures in unusual contexts
    }
  }, [pathname, searchParams]);

  return null;
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  return (
    <>
      <Suspense fallback={null}>
        <FlashToastListener />
      </Suspense>
      {items.length > 0 ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 top-3 z-[9999] flex flex-col gap-2.5 sm:inset-x-auto sm:right-5 sm:top-5 sm:w-[390px]"
          data-shadcn-toaster="true"
        >
          {items.map((item) => (
            <ToastCard item={item} key={item.id} />
          ))}
        </div>
      ) : null}
    </>
  );
}
