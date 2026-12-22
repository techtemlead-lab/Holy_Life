"use client";

import Link from "next/link";
import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function MobileFilterDrawer({
  title,
  triggerLabel = "Filters",
  resultLabel,
  activeCount = 0,
  resetHref,
  resetLabel = "Reset",
  closeLabel = "Close filters",
  className,
  children,
}: {
  title: string;
  triggerLabel?: string;
  resultLabel: string;
  activeCount?: number;
  resetHref?: string;
  resetLabel?: string;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const openedAtRef = useRef(0);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const close = () => setOpen(false);

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!open) {
      openedAtRef.current = Date.now();
    }
    setOpen((prev) => !prev);
  };

  const handleBackdropClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (Date.now() - openedAtRef.current < 250) return;
    close();
  };

  const handleBodyClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a[href]")) {
      close();
    }
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.documentElement.style.overflowY;
    document.documentElement.style.overflowY = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflowY = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const drawerNode = (
    <>
      <button
        aria-label={closeLabel}
        className={cn(
          "fixed inset-0 z-[110] border-0 bg-[#0C1419]/55 backdrop-blur-[2px] transition-opacity duration-200",
          open ? "pointer-events-auto visible opacity-100" : "pointer-events-none invisible opacity-0",
        )}
        onClick={handleBackdropClick}
        tabIndex={open ? 0 : -1}
        type="button"
      />

      <aside
        aria-hidden={!open}
        aria-label={title}
        aria-modal="true"
        className={cn(
          "fixed inset-y-0 left-0 z-[120] flex h-dvh w-[min(340px,88vw)] max-w-[340px] flex-col border-r border-[#E3DFD4] bg-[#FAF9F5] text-[#111A18] shadow-2xl transition-transform duration-200 ease-out dark:border-slate-800 dark:bg-card dark:text-slate-100",
          open ? "pointer-events-auto visible translate-x-0" : "pointer-events-none invisible -translate-x-full",
        )}
        inert={!open ? true : undefined}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E3DFD4] bg-[#FAF9F5] px-5 py-4 dark:border-slate-800 dark:bg-card">
          <div className="flex min-w-0 items-center gap-2">
            <SlidersHorizontal className="size-4 shrink-0 text-[#0D9488]" />
            <h2 className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
              {title}
            </h2>
            {activeCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#0C2E28] px-1.5 font-mono text-[10px] font-semibold text-white">
                {activeCount}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {resetHref && activeCount > 0 ? (
              <Link
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                href={resetHref}
                onClick={close}
              >
                <RotateCcw className="size-3" />
                <span>{resetLabel}</span>
              </Link>
            ) : null}
            <button
              aria-label={closeLabel}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-[#D7D2C5] bg-white text-[#111A18] transition hover:bg-[#EFECE3] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              onClick={close}
              type="button"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
          onClick={handleBodyClick}
        >
          {children}
        </div>

        <div className="shrink-0 border-t border-[#E3DFD4] bg-[#FAF9F5] px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-card">
          <button
            className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-[#0C2E28] px-4 text-xs font-semibold !text-white transition hover:bg-[#0D9488]"
            onClick={close}
            style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
            type="button"
          >
            {resultLabel}
          </button>
        </div>
      </aside>
    </>
  );

  return (
    <div className={cn("flex items-center gap-2 lg:hidden", className)}>
      <button
        aria-expanded={open}
        aria-label={title}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#D7D2C5] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-100"
        onClick={handleToggle}
        type="button"
      >
        <SlidersHorizontal className="size-3.5 text-[#0D9488]" />
        <span>{triggerLabel}</span>
        {activeCount > 0 ? (
          <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#0C2E28] px-1 font-mono text-[10px] font-semibold text-white">
            {activeCount}
          </span>
        ) : null}
      </button>

      {resetHref && activeCount > 0 ? (
        <Link
          className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          href={resetHref}
        >
          <RotateCcw className="size-3" />
          <span>{resetLabel}</span>
        </Link>
      ) : null}

      {mounted ? createPortal(drawerNode, document.body) : null}
    </div>
  );
}
