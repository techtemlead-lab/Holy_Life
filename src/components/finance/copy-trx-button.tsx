"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyTrxButton({
  value,
  label = "Copy TrxID",
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <button
      aria-label={copied ? "Copied" : label}
      className={`inline-flex h-5 shrink-0 cursor-pointer items-center gap-1 rounded border px-1.5 !text-[10px] !font-medium !leading-none transition ${
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
      } ${className}`}
      onClick={handleCopy}
      title={copied ? "Copied!" : label}
      type="button"
    >
      {copied ? <Check className="size-2.5" /> : <Copy className="size-2.5" />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
