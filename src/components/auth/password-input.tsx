"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Icon } from "@/components/ui/icon";

type PasswordInputProps = {
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
};

export function PasswordInput({
  name,
  label,
  autoComplete,
  placeholder,
  required = true,
  minLength = 1,
  maxLength = 128,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
      <span>{label}</span>
      <span className="relative flex items-center">
        <Lock
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 size-4 text-zinc-400 dark:text-zinc-500"
        />
        <input
          autoComplete={autoComplete}
          className="h-11 w-full rounded-xl border-0 bg-white pl-10 pr-11 text-sm font-normal text-zinc-900 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.06),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.1)] outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900/15 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[0px_0px_1px_1px_rgba(255,255,255,0.1)] dark:focus:ring-emerald-400/30"
          maxLength={maxLength}
          minLength={minLength}
          name={name}
          placeholder={placeholder}
          required={required}
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2 inline-flex size-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          <Icon name={visible ? "eye-off" : "eye"} size={17} />
        </button>
      </span>
    </label>
  );
}
