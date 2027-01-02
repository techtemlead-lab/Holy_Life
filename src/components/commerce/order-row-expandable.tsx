"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function OrderRowExpandable({
  orderCode,
  orderHref,
  hasNote = false,
  hasPendingReview = false,
  itemsLabel,
  dateCell,
  customerCell,
  totalCell,
  paymentCell,
  fulfillmentCell,
  deliveryCell,
  actionsCell,
  expandedContent,
}: {
  orderCode: string;
  orderHref: string;
  hasNote?: boolean;
  hasPendingReview?: boolean;
  itemsLabel: string;
  dateCell: ReactNode;
  customerCell: ReactNode;
  totalCell: ReactNode;
  paymentCell: ReactNode;
  fulfillmentCell: ReactNode;
  deliveryCell: ReactNode;
  actionsCell: ReactNode;
  expandedContent: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TableRow
        className={cn(
          "border-b border-border/70 transition-colors",
          open ? "bg-emerald-50/35 dark:bg-emerald-950/20" : "hover:bg-muted/25",
        )}
      >
        <TableCell className="whitespace-nowrap py-3.5 pr-3 pl-4 align-middle">
          <div className="flex items-center gap-2">
            <button
              aria-expanded={open}
              aria-label={open ? `Hide details for ${orderCode}` : `Show details for ${orderCode}`}
              className={cn(
                "relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border transition",
                open
                  ? "border-emerald-600 bg-emerald-700 text-white"
                  : "border-border bg-background text-muted-foreground hover:border-emerald-400 hover:text-emerald-700",
              )}
              onClick={() => setOpen((prev) => !prev)}
              title={open ? "Collapse order preview" : "Expand order preview"}
              type="button"
            >
              {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
              {hasPendingReview && !open ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-amber-500 ring-2 ring-card"
                />
              ) : null}
            </button>
            <Link
              className="font-mono text-[12.5px] font-bold tracking-tight text-foreground transition hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
              href={orderHref}
            >
              #{orderCode}
            </Link>
            {hasNote ? (
              <span
                aria-label="Order has a customer or staff note"
                className="size-2 shrink-0 rounded-full bg-amber-400"
                title="Has note — expand to read"
              />
            ) : null}
          </div>
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle text-[12.5px] text-muted-foreground">
          {dateCell}
        </TableCell>

        <TableCell className="max-w-[190px] px-3 py-3.5 align-middle">
          {customerCell}
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle">
          {totalCell}
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle">
          {paymentCell}
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle">
          {fulfillmentCell}
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle">
          <button
            className="cursor-pointer rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-foreground underline-offset-2 transition hover:bg-secondary hover:text-emerald-800 hover:underline dark:hover:text-emerald-300"
            onClick={() => setOpen((prev) => !prev)}
            type="button"
          >
            {itemsLabel}
          </button>
        </TableCell>

        <TableCell className="whitespace-nowrap px-3 py-3.5 align-middle text-[12.5px] text-foreground/85">
          {deliveryCell}
        </TableCell>

        <TableCell className="whitespace-nowrap py-3.5 pr-4 pl-3 text-right align-middle">
          {actionsCell}
        </TableCell>
      </TableRow>

      {open ? (
        <TableRow className="border-b border-border/80 bg-slate-50/85 hover:bg-slate-50/85 dark:bg-slate-900/40 dark:hover:bg-slate-900/40">
          <TableCell className="border-l-[3px] border-l-emerald-600 p-0 align-top" colSpan={9}>
            {expandedContent}
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}
