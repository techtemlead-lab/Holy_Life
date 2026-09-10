"use client";

export function PrintDocumentButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <button className="ui-button ui-button-primary invoice-print-button" onClick={() => window.print()} type="button">
      {label}
    </button>
  );
}
