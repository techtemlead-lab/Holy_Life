"use client";

import { useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";

const CANNED_REPLIES = [
  {
    label: "Checking now",
    text: "Thanks for reaching out. I am checking this for you right now and will share an update shortly.",
  },
  {
    label: "Payment verified",
    text: "Good news — your payment has been verified and updated in your account. Please refresh your dashboard to view the latest status.",
  },
  {
    label: "Appointment updated",
    text: "Your appointment details have been updated. You can view the confirmed time and instructions from Dashboard → Appointments.",
  },
  {
    label: "Need reference",
    text: "Could you please reply with your order/appointment code or transaction reference number so we can resolve this faster?",
  },
  {
    label: "Issue resolved",
    text: "This issue has been resolved from our side. Please let us know if you need any further assistance!",
  },
] as const;

export function SupportReplyComposer({ ticketId }: { ticketId: string }) {
  const [message, setMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function insertReply(text: string) {
    setMessage((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}\n\n${text}` : text;
    });
    textareaRef.current?.focus();
  }

  return (
    <form
      action={`/api/admin/messages/support/${ticketId}/reply`}
      className="space-y-4"
      method="post"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
          <span>Quick replies</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CANNED_REPLIES.map((item) => (
            <button
              key={item.label}
              className="rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 !h-auto !text-xs !font-medium !text-emerald-900 transition hover:bg-emerald-100"
              onClick={() => insertReply(item.text)}
              type="button"
            >
              + {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          htmlFor={`support-reply-${ticketId}`}
        >
          Reply to member
        </label>
        <textarea
          ref={textareaRef}
          id={`support-reply-${ticketId}`}
          name="message"
          maxLength={4000}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a clear, helpful response. The member will receive a dashboard notification right away..."
          required
          rows={5}
          value={message}
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
        />
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Sending a reply automatically moves the ticket to Waiting on User.</span>
          <span className="tabular-nums">{message.length} / 4000</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {message.trim() ? (
          <button
            className="rounded-lg border border-border bg-background px-3 py-2 !h-9 !text-xs !font-medium !text-muted-foreground transition hover:bg-muted"
            onClick={() => setMessage("")}
            type="button"
          >
            Clear
          </button>
        ) : null}
        <button
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 !h-9 !text-xs !font-semibold !text-white shadow-sm transition hover:opacity-95"
          style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
          type="submit"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send reply</span>
        </button>
      </div>
    </form>
  );
}
