"use client";

import { type FormEvent, useRef, useState } from "react";
import { Check, ExternalLink, Link2, MessageCircle, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  detectConsultationChannel,
  validateMeetingUrl,
  type OnlineConsultationChannel,
} from "@/lib/appointments/validation";
import { cn } from "@/lib/utils";

export type OnlineConfirmModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  appointmentCode: string;
  patientName?: string;
  returnTo?: string;
  existingMeetingUrl?: string | null;
  existingMeetingNotes?: string | null;
};

type ChannelOption = {
  value: OnlineConsultationChannel;
  label: string;
  description: string;
  linkLabel?: string;
  placeholder?: string;
  hint?: string;
  submitLabel: string;
  icon: typeof Video;
  accentClass: string;
};

const CHANNEL_OPTIONS: readonly ChannelOption[] = [
  {
    value: "IN_APP",
    label: "In-App Video Call",
    description: "Built-in Holy Life video room · No link required",
    submitLabel: "Confirm & activate video room",
    icon: Video,
    accentClass:
      "border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  },
  {
    value: "ZOOM",
    label: "Zoom",
    description: "Share a Zoom meeting link",
    linkLabel: "Zoom meeting link *",
    placeholder: "https://zoom.us/j/1234567890",
    hint: "Paste the full https:// Zoom invite link. The patient will receive it immediately after confirmation.",
    submitLabel: "Confirm & share Zoom link",
    icon: ExternalLink,
    accentClass:
      "border-sky-300 bg-sky-50/70 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200",
  },
  {
    value: "GOOGLE_MEET",
    label: "Google Meet",
    description: "Share a Google Meet link",
    linkLabel: "Google Meet link *",
    placeholder: "https://meet.google.com/abc-defg-hij",
    hint: "Paste the full https:// Google Meet link to share with the patient upon confirmation.",
    submitLabel: "Confirm & share Google Meet link",
    icon: ExternalLink,
    accentClass:
      "border-teal-300 bg-teal-50/70 text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200",
  },
  {
    value: "WHATSAPP",
    label: "WhatsApp",
    description: "Share a WhatsApp call or chat link",
    linkLabel: "WhatsApp call / chat link *",
    placeholder: "https://wa.me/8801XXXXXXXXX or https://call.whatsapp.com/video/...",
    hint: "Use a full https://wa.me/... or https://call.whatsapp.com/... link so the patient can open WhatsApp in one tap.",
    submitLabel: "Confirm & share WhatsApp link",
    icon: MessageCircle,
    accentClass:
      "border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  },
  {
    value: "OTHER",
    label: "Others",
    description: "Teams, Jitsi, Webex, or any https:// link",
    linkLabel: "Consultation meeting link *",
    placeholder: "https://teams.microsoft.com/... or https://...",
    hint: "Enter any valid https:// consultation link for another platform.",
    submitLabel: "Confirm & share meeting link",
    icon: Link2,
    accentClass:
      "border-slate-300 bg-slate-50/80 text-slate-900 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-100",
  },
] as const;

export function OnlineConfirmModal({
  open,
  onOpenChange,
  appointmentId,
  appointmentCode,
  patientName,
  returnTo,
  existingMeetingUrl,
  existingMeetingNotes,
}: OnlineConfirmModalProps) {
  const formKey = `${appointmentId}:${existingMeetingUrl ?? ""}:${existingMeetingNotes ?? ""}`;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Confirm online consultation</DialogTitle>
          <DialogDescription>
            Choose how you want to conduct{" "}
            <strong>{appointmentCode}</strong>
            {patientName ? ` with ${patientName}` : ""}. External platforms require a shareable{" "}
            <span className="font-mono text-xs">https://</span> link before confirming.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <OnlineConfirmForm
            appointmentId={appointmentId}
            existingMeetingNotes={existingMeetingNotes}
            existingMeetingUrl={existingMeetingUrl}
            key={formKey}
            onCancel={() => onOpenChange(false)}
            returnTo={returnTo}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function OnlineConfirmForm({
  appointmentId,
  returnTo,
  existingMeetingUrl,
  existingMeetingNotes,
  onCancel,
}: {
  appointmentId: string;
  returnTo?: string;
  existingMeetingUrl?: string | null;
  existingMeetingNotes?: string | null;
  onCancel: () => void;
}) {
  const [channel, setChannel] = useState<OnlineConsultationChannel>(() =>
    detectConsultationChannel(existingMeetingUrl),
  );
  const [meetingUrl, setMeetingUrl] = useState(existingMeetingUrl ?? "");
  const [meetingNotes, setMeetingNotes] = useState(existingMeetingNotes ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const activeOption =
    CHANNEL_OPTIONS.find((item) => item.value === channel) ?? CHANNEL_OPTIONS[0];
  const isExternal = channel !== "IN_APP";
  const statusUrl = `/api/admin/healthcare/appointments/${appointmentId}/status`;

  const handleSelectChannel = (next: OnlineConsultationChannel) => {
    setChannel(next);
    setValidationError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!isExternal) return;
    const result = validateMeetingUrl(meetingUrl, { required: true, channel });
    if (!result.valid) {
      event.preventDefault();
      setValidationError(
        result.error ?? "Enter a valid https:// Zoom, Google Meet, WhatsApp, or meeting link.",
      );
      urlInputRef.current?.focus();
    }
  };

  return (
    <form action={statusUrl} className="space-y-4" method="post" onSubmit={handleSubmit}>
          <input name="status" type="hidden" value="CONFIRMED" />
          <input name="consultationChannel" type="hidden" value={channel} />
          {returnTo ? <input name="returnTo" type="hidden" value={returnTo} /> : null}
          {!isExternal ? <input name="meetingUrl" type="hidden" value="" /> : null}

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Consultation media
            </Label>
            <div
              aria-label="Online consultation media"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
              role="radiogroup"
            >
              {CHANNEL_OPTIONS.map((option) => {
                const IconComponent = option.icon;
                const selected = channel === option.value;
                return (
                  <button
                    aria-checked={selected}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition",
                      selected
                        ? option.accentClass
                        : "border-border bg-background hover:bg-secondary/60",
                      option.value === "IN_APP" && "sm:col-span-2",
                    )}
                    key={option.value}
                    onClick={() => handleSelectChannel(option.value)}
                    role="radio"
                    type="button"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border",
                        selected
                          ? "border-current/25 bg-background/80"
                          : "border-border bg-secondary text-muted-foreground",
                      )}
                    >
                      <IconComponent className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{option.label}</span>
                        {selected ? <Check className="size-3.5 shrink-0" /> : null}
                      </span>
                      <span className="block text-[11px] leading-snug text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {isExternal ? (
            <div className="space-y-3 rounded-xl border border-border/80 bg-secondary/35 p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor={`online-confirm-url-${appointmentId}`}>
                  {activeOption.linkLabel}
                </Label>
                <Input
                  aria-describedby={
                    validationError ? `online-confirm-error-${appointmentId}` : undefined
                  }
                  aria-invalid={Boolean(validationError)}
                  autoFocus
                  className="rounded-lg bg-background"
                  id={`online-confirm-url-${appointmentId}`}
                  maxLength={500}
                  name="meetingUrl"
                  onChange={(event) => {
                    setMeetingUrl(event.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder={activeOption.placeholder}
                  ref={urlInputRef}
                  required
                  type="url"
                  value={meetingUrl}
                />
                {validationError ? (
                  <p
                    className="text-xs font-medium text-rose-600 dark:text-rose-400"
                    id={`online-confirm-error-${appointmentId}`}
                    role="alert"
                  >
                    {validationError}
                  </p>
                ) : activeOption.hint ? (
                  <p className="text-[11px] text-muted-foreground">{activeOption.hint}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`online-confirm-notes-${appointmentId}`}>
                  Passcode / join instructions (optional)
                </Label>
                <Textarea
                  className="rounded-lg bg-background"
                  id={`online-confirm-notes-${appointmentId}`}
                  maxLength={500}
                  name="meetingNotes"
                  onChange={(event) => setMeetingNotes(event.target.value)}
                  placeholder="Passcode, waiting room note, or join 5 minutes early..."
                  rows={2}
                  value={meetingNotes}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              Confirming activates the free built-in Holy Life video consultation room immediately.
              Both you and the patient can join directly from the appointment page without sharing an
              external link.
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              className="rounded-lg"
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <button
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-sm !font-semibold !leading-none !text-white shadow-2xs transition hover:bg-emerald-800"
              style={{ backgroundColor: "#047857", color: "#ffffff" }}
              type="submit"
            >
              <Check className="size-4" />
              {activeOption.submitLabel}
            </button>
          </DialogFooter>
    </form>
  );
}
