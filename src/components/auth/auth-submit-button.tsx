"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

type AuthSubmitButtonProps = {
  label: string;
  pendingLabel: string;
  className?: string;
};

export function AuthSubmitButton({
  label,
  pendingLabel,
  className = "public-primary-button h-11 w-full rounded-xl text-sm",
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
      className={className}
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
        label
      )}
    </button>
  );
}

