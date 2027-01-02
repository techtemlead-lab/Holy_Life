"use client";

import { useRef, useState } from "react";
import { Check, KeyRound } from "lucide-react";
import type { DemoLoginAccount, DemoLoginSurface } from "@/lib/auth/demo-credentials";

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (descriptor?.set) {
    descriptor.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

export function DemoLoginPanel({
  accounts,
  locale,
}: {
  surface: DemoLoginSurface;
  accounts: DemoLoginAccount[];
  locale: "en" | "bn";
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [filledIdentifier, setFilledIdentifier] = useState<string | null>(null);

  if (accounts.length === 0) {
    return null;
  }

  const isBn = locale === "bn";

  function handleFill(account: DemoLoginAccount) {
    const form = boxRef.current?.closest("[data-auth-card]")?.querySelector("form");
    if (!form) return;

    const idInput = form.querySelector<HTMLInputElement>(`input[name="${account.inputName}"]`);
    const passwordInput = form.querySelector<HTMLInputElement>('input[name="password"]');
    if (idInput) {
      setNativeInputValue(idInput, account.identifier);
    }
    if (passwordInput) {
      setNativeInputValue(passwordInput, account.password);
    }

    setFilledIdentifier(account.identifier);
    const submitButton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    submitButton?.focus();
  }

  return (
    <aside
      aria-label={isBn ? "ডেমো লগইন তথ্য" : "Demo login credentials"}
      className="space-y-2.5 pt-1"
      ref={boxRef}
    >
      <div
        aria-hidden="true"
        className="h-px w-full bg-[repeating-linear-gradient(to_right,var(--border)_0_5px,transparent_5px_10px)]"
      />
      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
        <strong className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
          <KeyRound className="size-3.5 text-zinc-500" />
          <span>{isBn ? "ডেমো অ্যাক্সেস" : "Demo access"}</span>
        </strong>
        <span className="text-zinc-500 dark:text-zinc-400">
          {isBn ? "১-ক্লিকে পূরণ করুন" : "1-click autofill"}
        </span>
      </div>

      <div className="space-y-2">
        {accounts.map((account) => {
          const isFilled = filledIdentifier === account.identifier;
          return (
            <div
              className="rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
              key={account.identifier}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center rounded-md bg-white px-2 py-0.5 text-[10.5px] font-semibold text-zinc-800 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700">
                    {isBn ? account.roleLabelBn : account.roleLabel}
                  </span>
                </div>
                <button
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition ${
                    isFilled
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  }`}
                  onClick={() => handleFill(account)}
                  type="button"
                >
                  {isFilled ? (
                    <>
                      <Check className="size-3" />
                      <span>{isBn ? "পূরণ হয়েছে" : "Filled"}</span>
                    </>
                  ) : (
                    <span>{isBn ? "ব্যবহার করুন" : "Autofill"}</span>
                  )}
                </button>
              </div>

              <div className="mt-2 space-y-1 border-t border-zinc-200/70 pt-2 text-[11px] dark:border-zinc-800">
                <div className="grid grid-cols-[58px_minmax(0,1fr)] items-center gap-2">
                  <span className="text-zinc-500">{isBn ? "ইমেইল" : "Email"}</span>
                  <code className="truncate font-mono text-zinc-800 dark:text-zinc-200" title={account.identifier}>
                    {account.identifier}
                  </code>
                </div>
                <div className="grid grid-cols-[58px_minmax(0,1fr)] items-center gap-2">
                  <span className="text-zinc-500">{isBn ? "পাসওয়ার্ড" : "Password"}</span>
                  <code className="truncate font-mono text-zinc-800 dark:text-zinc-200" title={account.password}>
                    {account.password}
                  </code>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
