import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function CommercePageHero({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-emerald-200/75 bg-gradient-to-br from-card via-card to-emerald-50/55 p-5 shadow-[0_1px_2px_rgb(15_23_42/4%),0_10px_28px_-14px_rgb(15_23_42/10%)] sm:p-6 dark:border-emerald-900/50 dark:to-emerald-950/25 [&_.page-header]:mb-0",
        className,
      )}
    >
      {children}
    </section>
  );
}

export type CommerceFilterPillItem = {
  key: string;
  label: string;
  href: string;
  active: boolean;
  count?: number;
  dotColor?: "emerald" | "amber" | "rose" | "sky" | "slate";
};

const DOT_CLASSES: Record<NonNullable<CommerceFilterPillItem["dotColor"]>, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  sky: "bg-sky-500",
  slate: "bg-slate-400",
};

export function CommerceFilterPills({
  items,
  ariaLabel = "Quick filters",
  className,
}: {
  items: readonly CommerceFilterPillItem[];
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {items.map((item) => (
        <Link
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
            item.active
              ? "border-emerald-800 bg-emerald-800 text-white! shadow-2xs dark:border-emerald-600 dark:bg-emerald-600"
              : "border-border bg-card text-foreground hover:border-emerald-300 hover:bg-emerald-50/70 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40",
          )}
          href={item.href}
          key={item.key || "all"}
          style={item.active ? { color: "#ffffff" } : undefined}
        >
          {item.dotColor && !item.active ? (
            <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT_CLASSES[item.dotColor])} />
          ) : null}
          <span>{item.label}</span>
          {typeof item.count === "number" ? (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums",
                item.active
                  ? "bg-white/20 text-white"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              {item.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
