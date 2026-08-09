"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

export function sameOriginRedirectPath(responseUrl: string, origin: string): string | null {
  try {
    const target = new URL(responseUrl, origin);
    if (target.origin !== origin) return null;
    if (target.pathname.startsWith("/api/")) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function AuthRedirectForm({
  action,
  className,
  children,
}: {
  action: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    setPending(true);
    setClientError(null);

    try {
      const response = await fetch(action, {
        method: "POST",
        body: new FormData(form),
        credentials: "same-origin",
        cache: "no-store",
        redirect: "follow",
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "X-Holy-Life-Client-Navigation": "1",
        },
      });

      // A successful auth POST redirects to a normal same-origin page. Some browser/proxy
      // combinations can report redirect metadata inconsistently after a followed 303, so
      // the final same-origin URL is the authoritative navigation target instead.
      const destination = sameOriginRedirectPath(response.url, window.location.origin);
      if (!response.ok || !destination) {
        throw new Error(`Unexpected auth response (${response.status}).`);
      }

      router.replace(destination, { scroll: true });
    } catch (error) {
      console.error("Auth navigation failed", error);
      setClientError("The request could not be completed. Please try again.");
      setPending(false);
    }
  }

  return (
    <form
      action={action}
      aria-busy={pending}
      className={`${className ?? ""} auth-redirect-form`.trim()}
      method="post"
      onSubmit={submit}
    >
      {clientError ? <div className="auth-alert auth-alert-error" role="alert">{clientError}</div> : null}
      {children}
      <div aria-live="polite" className="auth-submit-status" role="status">
        {pending ? "Please wait…" : ""}
      </div>
    </form>
  );
}
