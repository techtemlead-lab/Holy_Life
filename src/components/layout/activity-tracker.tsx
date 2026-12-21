"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function ActivityTracker({ surface }: { surface: string }) {
  const pathname = usePathname();
  const lastTrackedRef = useRef<{ path: string; at: number } | null>(null);
  const previousPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || !pathname.startsWith("/")) return;

    const now = Date.now();
    const last = lastTrackedRef.current;
    if (last && last.path === pathname && now - last.at < 10_000) {
      return;
    }

    const referrer = previousPathRef.current;
    previousPathRef.current = pathname;
    lastTrackedRef.current = { path: pathname, at: now };

    const timer = window.setTimeout(() => {
      void fetch("/api/dashboard/activity/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          path: pathname,
          title: document.title || undefined,
          referrer: referrer && referrer !== pathname ? referrer : undefined,
          surface,
        }),
      }).catch(() => {
        // Non-blocking audit telemetry.
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [pathname, surface]);

  return null;
}
