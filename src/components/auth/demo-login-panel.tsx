"use client";

import Link from "next/link";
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
  surface,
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
      className="space-y-3 rounded-2xl border border-teal-700/20 bg-teal-50/45 p-4 dark:border-teal-800/50 dark:bg-teal-950/25"
      ref={boxRef}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <strong className="inline-flex items-center gap-1.5 font-bold text-foreground">
          <KeyRound className="size-3.5 text-teal-600 dark:text-teal-400" />
          <span>{isBn ? "ডেমো লগইন" : "Demo accounts"}</span>
        </strong>
        <span className="font-medium text-muted-foreground">{isBn ? "১-ক্লিকে পূরণ করুন" : "1-click autofill"}</span>
      </div>

      <div className="space-y-2.5">
        {accounts.map((account) => {
          const isFilled = filledIdentifier === account.identifier;
          return (
            <div
              className="space-y-2 rounded-xl border border-border bg-card p-3 shadow-2xs"
              key={account.identifier}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {isBn ? account.roleLabelBn : account.roleLabel}
                  </span>
                  <small className="block text-[11px] text-muted-foreground">
                    {isBn ? account.noteBn : account.note}
                  </small>
                </div>
                <button
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                    isFilled
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-border bg-secondary text-foreground hover:border-teal-600/50 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                  }`}
                  onClick={() => handleFill(account)}
                  type="button"
                >
                  {isFilled ? (
                    <>
                      <Check className="size-3.5" />
                      <span>{isBn ? "পূরণ হয়েছে" : "Filled"}</span>
                    </>
                  ) : (
                    <span>{isBn ? "ব্যবহার করুন" : "Use credentials"}</span>
                  )}
                </button>
              </div>

              <div className="space-y-1 border-t border-border/70 pt-2 text-[11.5px]">
                <div className="grid grid-cols-[74px_minmax(0,1fr)] items-center gap-2">
                  <span className="font-medium text-muted-foreground">{isBn ? "ইমেইল" : "Email"}</span>
                  <code className="truncate font-mono text-foreground" title={account.identifier}>{account.identifier}</code>
                </div>
                <div className="grid grid-cols-[74px_minmax(0,1fr)] items-center gap-2">
                  <span className="font-medium text-muted-foreground">{isBn ? "পাসওয়ার্ড" : "Password"}</span>
                  <code className="truncate font-mono text-foreground" title={account.password}>{account.password}</code>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1 text-xs font-semibold text-[#0e5849] dark:text-emerald-400">
        {surface !== "member" ? (
          <Link className="hover:underline" href="/login">{isBn ? "মেম্বার লগইন" : "Member login"}</Link>
        ) : null}
        {surface !== "admin" ? (
          <Link className="hover:underline" href="/admin-login">{isBn ? "ডাক্তার / অ্যাডমিন লগইন" : "Doctor / Admin login"}</Link>
        ) : null}
        {surface !== "super-admin" ? (
          <Link className="hover:underline" href="/super-admin">{isBn ? "সুপার অ্যাডমিন" : "Super Admin"}</Link>
        ) : null}
      </div>
    </aside>
  );
}
