"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

type ComposerPreset = {
  id: string;
  label: string;
  name: string;
  channel: "EMAIL" | "SMS" | "WHATSAPP";
  department: "HEALTHCARE" | "COMMERCE" | "LEARNING" | "WEBSITE" | "SYSTEM";
  subject: string;
  body: string;
};

const COMPOSER_PRESETS: readonly ComposerPreset[] = [
  {
    id: "appointment-reminder",
    label: "Appointment reminder",
    name: "Appointment Reminder",
    channel: "SMS",
    department: "HEALTHCARE",
    subject: "Upcoming Appointment Reminder · Holy Life",
    body: "Hello {{name}}, this is a reminder for your upcoming consultation at Holy Life. Please check your patient dashboard for the schedule and instructions: {{appUrl}}/dashboard/healthcare/appointments",
  },
  {
    id: "payment-confirmed",
    label: "Payment confirmation",
    name: "Payment Confirmation Notice",
    channel: "EMAIL",
    department: "SYSTEM",
    subject: "Payment Received · Holy Life",
    body: "Hello {{name}},\n\nThank you! We have received and verified your payment. You can view your receipt and active bookings in your dashboard:\n{{appUrl}}/dashboard/payments\n\nWarm regards,\nHoly Life Team",
  },
  {
    id: "wellness-checkin",
    label: "Wellness check-in",
    name: "Weekly Wellness Check-in",
    channel: "WHATSAPP",
    department: "HEALTHCARE",
    subject: "Weekly Wellness Check-in",
    body: "Hello {{name}}, hope you are doing well! This is a quick check-in from Holy Life. If you have any questions about your prescription or wellness plan, reply in Live Chat or open {{appUrl}}/dashboard.",
  },
  {
    id: "order-ready",
    label: "Order ready",
    name: "Order Status Update",
    channel: "SMS",
    department: "COMMERCE",
    subject: "Your Holy Life Order Update",
    body: "Hello {{name}}, your Holy Life order is ready and moving forward. Track your order status here: {{appUrl}}/dashboard/shopping/orders",
  },
];

function setControlValue(id: string, value: string) {
  const el = document.getElementById(id) as
    | HTMLInputElement
    | HTMLSelectElement
    | HTMLTextAreaElement
    | null;
  if (!el) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

export function CampaignComposerPresets() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [bodyLength, setBodyLength] = useState(0);

  function applyPreset(preset: ComposerPreset) {
    setControlValue("campaign-name", preset.name);
    setControlValue("campaign-channel", preset.channel);
    setControlValue("campaign-department", preset.department);
    setControlValue("campaign-subject", preset.subject);
    setControlValue("campaign-body", preset.body);
    setBodyLength(preset.body.length);
    setActiveId(preset.id);
    const bodyEl = document.getElementById("campaign-body") as HTMLTextAreaElement | null;
    bodyEl?.focus();
  }

  const smsSegments = bodyLength > 0 ? Math.ceil(bodyLength / 160) : 0;

  return (
    <div className="mb-4 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
          <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
          <span>1-click message presets</span>
        </div>
        {bodyLength > 0 ? (
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200">
            {bodyLength} chars · ~{smsSegments} SMS segment{smsSegments === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {COMPOSER_PRESETS.map((preset) => {
          const isSelected = activeId === preset.id;
          return (
            <button
              key={preset.id}
              className={`rounded-full border px-3 py-1 !h-auto !text-xs !font-medium transition ${
                isSelected
                  ? "border-emerald-800 bg-emerald-800 !text-white"
                  : "border-emerald-200 bg-white !text-emerald-950 hover:bg-emerald-100/70"
              }`}
              onClick={() => applyPreset(preset)}
              style={isSelected ? { backgroundColor: "#0C2E28", color: "#ffffff" } : undefined}
              type="button"
            >
              {preset.label}
              <span className="ml-1.5 opacity-70">({preset.channel})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
