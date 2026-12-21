"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  InvoiceSheet,
  ReceiptSheet,
  type InvoiceViewData,
  type ReceiptViewData,
} from "@/components/finance/invoice-document";
import { cn } from "@/lib/utils";

type SerializedInvoice = InvoiceViewData;
type SerializedReceipt = ReceiptViewData;

export function DocumentModalTrigger({
  kind,
  accountId,
  transactionId,
  label,
  variant,
  fullPageHref,
}: {
  kind: "invoice" | "receipt";
  accountId: string;
  transactionId?: string;
  label?: string;
  variant?: "secondary" | "quiet";
  fullPageHref: string;
}) {
  const resolvedLabel = label ?? (kind === "invoice" ? "Invoice" : "Receipt");
  const resolvedVariant = variant ?? (kind === "invoice" ? "secondary" : "quiet");

  const [open, setOpen] = useState(false);
  const [activeKind, setActiveKind] = useState<"invoice" | "receipt">(kind);
  const [activeTxId, setActiveTxId] = useState<string | undefined>(transactionId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoiceData, setInvoiceData] = useState<SerializedInvoice | null>(null);
  const [receiptData, setReceiptData] = useState<SerializedReceipt | null>(null);

  const loadDocument = useCallback(
    async (targetKind: "invoice" | "receipt", targetTxId?: string) => {
      setActiveKind(targetKind);
      setActiveTxId(targetTxId);
      setLoading(true);
      setError(null);

      try {
        const query =
          targetKind === "receipt" && targetTxId
            ? `?transactionId=${encodeURIComponent(targetTxId)}`
            : "";
        const response = await fetch(
          `/api/dashboard/payments/${encodeURIComponent(accountId)}/document${query}`,
          { cache: "no-store" },
        );
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            typeof payload?.error === "string"
              ? payload.error
              : "Could not load document.",
          );
        }
        if (payload.kind === "receipt" && payload.receipt) {
          setReceiptData(payload.receipt);
          setInvoiceData(payload.receipt.invoice ?? null);
        } else if (payload.kind === "invoice" && payload.invoice) {
          setInvoiceData(payload.invoice);
        } else {
          throw new Error("Document format was invalid.");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load document.");
      } finally {
        setLoading(false);
      }
    },
    [accountId],
  );

  function handleOpen() {
    setOpen(true);
    void loadDocument(kind, transactionId);
  }

  function handlePrint() {
    document.body.classList.add("is-printing-doc-modal");
    const cleanup = () => document.body.classList.remove("is-printing-doc-modal");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1500);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const currentFullPageHref =
    activeKind === "receipt" && activeTxId
      ? `/dashboard/payments/${accountId}/receipts/${activeTxId}`
      : activeKind === "invoice"
        ? `/dashboard/payments/${accountId}/invoice`
        : fullPageHref;

  return (
    <>
      <button
        className={cn(
          buttonVariants({ variant: resolvedVariant === "secondary" ? "outline" : "ghost", size: "sm" }),
          "h-9 px-3.5 text-xs font-medium",
        )}
        onClick={handleOpen}
        type="button"
      >
        {resolvedLabel}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="member-doc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
              onClick={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                aria-label={activeKind === "invoice" ? "Invoice document" : "Receipt document"}
                aria-modal="true"
                className="member-doc-modal flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                role="dialog"
              >
            <div className="member-doc-modal-toolbar no-print flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-3">
              <div className="flex items-center gap-2">
                {activeKind === "receipt" ? (
                  <button
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    onClick={() => void loadDocument("invoice")}
                    type="button"
                  >
                    <Icon name="arrow-left" size={16} />
                    View invoice
                  </button>
                ) : (
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {invoiceData?.invoiceNumber ?? "Holy Life Invoice"}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className={cn(buttonVariants({ size: "sm" }))}
                  disabled={loading || Boolean(error)}
                  onClick={handlePrint}
                  type="button"
                >
                  <Icon name="file" size={16} />
                  Print / Save PDF
                </button>
                <Link
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                  href={currentFullPageHref}
                  target="_blank"
                >
                  Open full page
                </Link>
                <button
                  aria-label="Close document modal"
                  className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
                  onClick={() => setOpen(false)}
                  type="button"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>

            <div className="member-doc-modal-body overflow-y-auto bg-background p-4 sm:p-6">
              {loading ? (
                <div className="flex min-h-48 items-center justify-center">
                  <p className="text-sm text-muted-foreground">Loading official document…</p>
                </div>
              ) : error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  <strong className="block font-semibold">Could not load document</strong>
                  <p>{error}</p>
                </div>
              ) : activeKind === "invoice" && invoiceData ? (
                <InvoiceSheet
                  invoice={invoiceData}
                  onSelectReceipt={(txId) => void loadDocument("receipt", txId)}
                />
              ) : activeKind === "receipt" && receiptData ? (
                <ReceiptSheet receipt={receiptData} />
              ) : null}
            </div>
          </div>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
