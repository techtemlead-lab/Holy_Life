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
    const form = boxRef.current?.closest(".auth-card")?.querySelector("form");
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
      className="auth-demo-box"
      ref={boxRef}
    >
      <div className="auth-demo-head">
        <strong className="inline-flex items-center gap-1.5">
          <KeyRound className="size-3.5 text-teal-600 dark:text-teal-400" />
          <span>{isBn ? "ডেমো লগইন (Docker / Local)" : "Demo accounts (Local)"}</span>
        </strong>
        <span>{isBn ? "১-ক্লিকে পূরণ করুন" : "1-click autofill"}</span>
      </div>

      <div className="auth-demo-list">
        {accounts.map((account) => {
          const isFilled = filledIdentifier === account.identifier;
          return (
            <div className="auth-demo-item" key={account.identifier}>
              <div className="auth-demo-item-top">
                <div className="auth-demo-meta">
                  <span className="auth-demo-badge">
                    {isBn ? account.roleLabelBn : account.roleLabel}
                  </span>
                  <small>{isBn ? account.noteBn : account.note}</small>
                </div>
                <button
                  className={`auth-demo-fill ${isFilled ? "is-filled" : ""}`}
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

              <div className="auth-demo-creds">
                <div>
                  <span>{isBn ? "ইমেইল" : "Email"}</span>
                  <code title={account.identifier}>{account.identifier}</code>
                </div>
                <div>
                  <span>{isBn ? "পাসওয়ার্ড" : "Password"}</span>
                  <code title={account.password}>{account.password}</code>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="auth-demo-links">
        {surface !== "member" ? (
          <Link href="/login">{isBn ? "মেম্বার লগইন" : "Member login"}</Link>
        ) : null}
        {surface !== "admin" ? (
          <Link href="/admin-login">{isBn ? "ডাক্তার / অ্যাডমিন লগইন" : "Doctor / Admin login"}</Link>
        ) : null}
        {surface !== "super-admin" ? (
          <Link href="/super-admin">{isBn ? "সুপার অ্যাডমিন" : "Super Admin"}</Link>
        ) : null}
      </div>
    </aside>
  );
}
