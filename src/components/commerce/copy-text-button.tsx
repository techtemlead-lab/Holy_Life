"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyTextButton({
  value,
  label,
  title,
  className,
}: {
  value: string;
  label?: string;
  title?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older / restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  return (
    <button
      aria-label={title ?? (label ? `${label}: ${value}` : `Copy ${value}`)}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition",
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "border-border bg-background text-muted-foreground hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800 dark:hover:text-emerald-300",
        className,
      )}
      onClick={() => void handleCopy()}
      title={copied ? "Copied!" : (title ?? "Copy to clipboard")}
      type="button"
    >
      {copied ? <Check className="size-3 shrink-0" /> : <Copy className="size-3 shrink-0" />}
      {label ? <span>{copied ? "Copied" : label}</span> : null}
    </button>
  );
}
