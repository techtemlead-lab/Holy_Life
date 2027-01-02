"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type AuthSubmitButtonProps = {
  label: string;
  pendingLabel: string;
  className?: string;
  beamClassName?: string;
};

export function AuthSubmitButton({
  label,
  pendingLabel,
  className = "h-11 w-full rounded-xl bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-900 dark:bg-emerald-600 dark:hover:bg-emerald-500",
  beamClassName = "via-emerald-400",
}: AuthSubmitButtonProps) {
  const [pending, setPending] = useState(false);
  const timerRef = useRef<number | null>(null);
  const fallbackRef = useRef<number | null>(null);

  useEffect(() => {
    const reset = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (fallbackRef.current !== null) {
        window.clearTimeout(fallbackRef.current);
        fallbackRef.current = null;
      }
      setPending(false);
    };

    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener("pageshow", reset);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (fallbackRef.current !== null) window.clearTimeout(fallbackRef.current);
    };
  }, []);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (pending) {
      event.preventDefault();
      return;
    }
    const form = event.currentTarget.form;
    if (form && !form.checkValidity()) {
      return;
    }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (fallbackRef.current !== null) window.clearTimeout(fallbackRef.current);
    timerRef.current = window.setTimeout(() => {
      setPending(true);
      timerRef.current = null;
      fallbackRef.current = window.setTimeout(() => {
        setPending(false);
        fallbackRef.current = null;
      }, 15_000);
    }, 0);
  };

  return (
    <button
      aria-busy={pending}
      className={cn(
        "group/btn relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden px-4 font-semibold tracking-tight transition-all duration-200 shadow-[0px_1px_0px_0px_rgba(255,255,255,0.22)_inset,0px_-1px_0px_0px_rgba(255,255,255,0.12)_inset] disabled:cursor-not-allowed disabled:opacity-70",
        className,
      )}
      disabled={pending}
      onClick={handleClick}
      type="submit"
    >
      {pending ? (
        <>
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          <span>{pendingLabel}</span>
        </>
      ) : (
        <span className="relative z-10 inline-flex items-center gap-2">{label}</span>
      )}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 block h-px w-full bg-gradient-to-r from-transparent to-transparent opacity-0 transition duration-500 group-hover/btn:opacity-100",
          beamClassName,
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-10 bottom-0 mx-auto block h-px w-1/2 bg-gradient-to-r from-transparent to-transparent opacity-0 blur-sm transition duration-500 group-hover/btn:opacity-100",
          beamClassName,
        )}
      />
    </button>
  );
}
