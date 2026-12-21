"use client";

import { Printer } from "lucide-react";

export function PrintDocumentButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <button
      className="invoice-print-button inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white! shadow-xs transition hover:bg-teal-800"
      onClick={() => window.print()}
      style={{ color: "#ffffff" }}
      type="button"
    >
      <Printer className="size-4" />
      {label}
    </button>
  );
}
