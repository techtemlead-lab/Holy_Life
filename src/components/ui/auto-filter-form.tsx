"use client";

import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type AutoFilterFormProps = {
  action?: string;
  children: ReactNode;
  className?: string;
  debounceMs?: number;
};

function emptyControlValue(control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string {
  if (control instanceof HTMLSelectElement) return control.options[0]?.value ?? "";
  return "";
}

function isTextLikeInput(control: HTMLInputElement): boolean {
  return ["search", "text", "email", "tel", "url"].includes(control.type);
}

export function AutoFilterForm({
  action,
  children,
  className,
  debounceMs = 400,
}: AutoFilterFormProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const timerRef = useRef<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const searchKey = searchParams.toString();

  const cancelScheduledNavigation = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const navigate = useCallback(() => {
    const form = formRef.current;
    if (!form) return;

    cancelScheduledNavigation();

    const target = new URL(action || pathname, window.location.origin);
    const params = new URLSearchParams(target.search);
    const formData = new FormData(form);

    for (const [name, rawValue] of formData.entries()) {
      if (typeof rawValue !== "string") continue;
      const value = rawValue.trim();
      if (value) params.append(name, value);
    }

    target.search = params.toString();
    const href = `${target.pathname}${target.search}${target.hash}`;
    const currentHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (href === currentHref) return;

    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  }, [action, cancelScheduledNavigation, pathname, router]);

  const scheduleNavigation = useCallback(() => {
    cancelScheduledNavigation();
    timerRef.current = window.setTimeout(navigate, debounceMs);
  }, [cancelScheduledNavigation, debounceMs, navigate]);

  useEffect(() => cancelScheduledNavigation, [cancelScheduledNavigation]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    if (form.contains(document.activeElement)) return;

    const params = new URLSearchParams(searchKey);
    for (const element of Array.from(form.elements)) {
      if (
        !(element instanceof HTMLInputElement)
        && !(element instanceof HTMLSelectElement)
        && !(element instanceof HTMLTextAreaElement)
      ) continue;
      if (!element.name || element.type === "hidden") continue;

      const values = params.getAll(element.name);
      if (element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")) {
        element.checked = values.length ? values.includes(element.value) : element.defaultChecked;
        continue;
      }

      element.value = values.at(-1) ?? emptyControlValue(element);
    }
  }, [searchKey]);

  function handleChange(event: FormEvent<HTMLFormElement>) {
    const control = event.target;
    if (
      !(control instanceof HTMLInputElement)
      && !(control instanceof HTMLSelectElement)
      && !(control instanceof HTMLTextAreaElement)
    ) return;
    if (!control.name || control.dataset.autoFilterIgnore === "true") return;

    if (control instanceof HTMLInputElement && isTextLikeInput(control)) {
      scheduleNavigation();
      return;
    }

    navigate();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate();
  }

  return (
    <form
      action={action}
      aria-busy={isPending}
      className={className}
      data-auto-filter="true"
      method="get"
      onChange={handleChange}
      onSubmit={handleSubmit}
      ref={formRef}
    >
      {children}
    </form>
  );
}
