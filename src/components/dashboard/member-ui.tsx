import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type MemberStatTone = "health" | "learning" | "commerce" | "neutral" | "success" | "warning";

export type MemberStatItem = {
  label: string;
  value: string;
  helper?: string;
  icon: IconName;
  tone?: MemberStatTone;
  href?: string;
};

const toneStyles: Record<MemberStatTone, string> = {
  health: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  learning: "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300",
  commerce: "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
  success: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  warning: "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
  neutral: "border-border bg-secondary text-foreground",
};

export function MemberStatStrip({
  items,
  ariaLabel = "Section summary",
}: {
  items: MemberStatItem[];
  ariaLabel?: string;
}) {
  if (items.length === 0) return null;

  const colsClass =
    items.length === 1
      ? "grid-cols-1"
      : items.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : items.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      aria-label={ariaLabel}
      className={cn("member-stat-strip grid gap-3", colsClass)}
    >
      {items.map((item) => {
        const tone = item.tone ?? "neutral";
        const body = (
          <Card
            className={cn(
              "flex min-w-0 items-center gap-3.5 p-4 transition-all duration-150",
              item.href && "hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-sm dark:hover:border-zinc-600",
            )}
          >
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                toneStyles[tone],
              )}
              aria-hidden="true"
            >
              <Icon name={item.icon} size={18} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <span className="block truncate text-xs font-medium text-muted-foreground">{item.label}</span>
              <strong className="block text-xl font-bold tracking-tight text-foreground tabular-nums">
                {item.value}
              </strong>
              {item.helper ? (
                <small className="block truncate text-[11px] text-muted-foreground">{item.helper}</small>
              ) : null}
            </div>
          </Card>
        );

        return item.href ? (
          <Link className="block focus:outline-none" href={item.href} key={`${item.label}-${item.href}`}>
            {body}
          </Link>
        ) : (
          <div key={item.label}>{body}</div>
        );
      })}
    </section>
  );
}

export function MemberChannelToggle({
  name,
  defaultChecked,
  icon,
  title,
  description,
}: {
  name: string;
  defaultChecked: boolean;
  icon: IconName;
  title: string;
  description: string;
}) {
  return (
    <Card className="transition-colors hover:border-zinc-400 dark:hover:border-zinc-600">
      <label className="flex cursor-pointer items-center gap-3.5 p-4">
        <span
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground"
          aria-hidden="true"
        >
          <Icon name={icon} size={18} />
        </span>
        <span className="min-w-0 flex-1 space-y-0.5">
          <strong className="block text-sm font-semibold text-foreground">{title}</strong>
          <small className="block text-xs leading-snug text-muted-foreground">{description}</small>
        </span>
        <span className="relative inline-flex shrink-0 items-center">
          <input
            className="peer sr-only"
            defaultChecked={defaultChecked}
            name={name}
            type="checkbox"
          />
          <span
            aria-hidden="true"
            className="h-6 w-11 rounded-full border border-border bg-secondary transition-colors after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-card after:shadow-xs after:transition-transform peer-checked:border-primary peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring"
          />
        </span>
      </label>
    </Card>
  );
}
