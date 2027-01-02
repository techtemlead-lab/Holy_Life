"use client";

import { useState } from "react";
import { Check, CheckCircle2, Video, XCircle } from "lucide-react";
import { OnlineConfirmModal } from "@/components/appointments/online-confirm-modal";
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
import { appointmentStatusLabel, type AppointmentStatusValue } from "@/lib/appointments/status";

export function AppointmentStatusActions({
  appointmentId,
  appointmentCode,
  consultationMode,
  transitions,
  patientName,
  existingMeetingUrl,
  existingMeetingNotes,
  returnTo,
}: {
  appointmentId: string;
  appointmentCode: string;
  consultationMode: "OFFLINE" | "ONLINE";
  transitions: AppointmentStatusValue[];
  patientName?: string;
  existingMeetingUrl?: string | null;
  existingMeetingNotes?: string | null;
  returnTo?: string;
}) {
  const [confirmOnlineOpen, setConfirmOnlineOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const statusUrl = `/api/admin/healthcare/appointments/${appointmentId}/status`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {transitions.map((status) => {
          if (status === "CONFIRMED" && consultationMode === "ONLINE") {
            return (
              <button
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-xs !font-semibold !leading-none !text-white shadow-2xs transition hover:bg-emerald-800"
                key={status}
                onClick={() => setConfirmOnlineOpen(true)}
                style={{ backgroundColor: "#047857", color: "#ffffff" }}
                type="button"
              >
                <Video className="size-3.5" />
                Confirm online consultation
              </button>
            );
          }

          if (status === "CANCELLED") {
            return (
              <button
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-background px-4 !text-xs !font-semibold !leading-none text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                key={status}
                onClick={() => setCancelModalOpen(true)}
                type="button"
              >
                <XCircle className="size-3.5" />
                Cancel appointment
              </button>
            );
          }

          if (status === "COMPLETED") {
            return (
              <form action={statusUrl} key={status} method="post">
                <input name="status" type="hidden" value="COMPLETED" />
                <button
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-xs !font-semibold !leading-none !text-white shadow-2xs transition hover:bg-emerald-800"
                  style={{ backgroundColor: "#047857", color: "#ffffff" }}
                  type="submit"
                >
                  <CheckCircle2 className="size-3.5" />
                  Mark as Done
                </button>
              </form>
            );
          }

          const isPrimary = status === "CONFIRMED" || status === "CHECKED_IN" || status === "IN_CONSULTATION";
          return (
            <form action={statusUrl} key={status} method="post">
              <input name="status" type="hidden" value={status} />
              {isPrimary ? (
                <button
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !leading-none !text-white shadow-2xs transition hover:opacity-95"
                  style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                  type="submit"
                >
                  <Check className="size-3.5" />
                  {appointmentStatusLabel(status)}
                </button>
              ) : (
                <button
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-4 !text-xs !font-semibold !leading-none text-foreground transition hover:bg-secondary"
                  type="submit"
                >
                  {appointmentStatusLabel(status)}
                </button>
              )}
            </form>
          );
        })}
      </div>

      {consultationMode === "ONLINE" && transitions.includes("CONFIRMED") ? (
        <OnlineConfirmModal
          appointmentCode={appointmentCode}
          appointmentId={appointmentId}
          existingMeetingNotes={existingMeetingNotes}
          existingMeetingUrl={existingMeetingUrl}
          onOpenChange={setConfirmOnlineOpen}
          open={confirmOnlineOpen}
          patientName={patientName}
          returnTo={returnTo}
        />
      ) : null}

      {/* Cancel Appointment Modal */}
      <Dialog onOpenChange={setCancelModalOpen} open={cancelModalOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel appointment</DialogTitle>
            <DialogDescription>
              Provide a reason for cancelling <strong>{appointmentCode}</strong>. The patient will be notified and the slot or serial seat will be released.
            </DialogDescription>
          </DialogHeader>
          <form action={statusUrl} className="space-y-4" method="post">
            <input name="status" type="hidden" value="CANCELLED" />
            <div className="space-y-2">
              <Label htmlFor="cancel-modal-reason">Cancellation reason *</Label>
              <Textarea
                className="rounded-lg"
                id="cancel-modal-reason"
                maxLength={500}
                name="cancellationReason"
                placeholder="Doctor unavailable, schedule conflict, or patient requested cancellation..."
                required
                rows={3}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button className="rounded-lg" onClick={() => setCancelModalOpen(false)} type="button" variant="outline">
                Back
              </Button>
              <button
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 !text-sm !font-semibold !leading-none !text-white transition hover:bg-red-700"
                style={{ backgroundColor: "#dc2626", color: "#ffffff" }}
                type="submit"
              >
                Confirm cancellation
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function EditMeetingLinkModal({
  appointmentId,
  appointmentCode,
  existingMeetingUrl,
  existingMeetingNotes,
  label = "Update meeting link",
}: {
  appointmentId: string;
  appointmentCode: string;
  existingMeetingUrl: string | null;
  existingMeetingNotes: string | null;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button className="h-9 rounded-lg text-xs" onClick={() => setOpen(true)} size="sm" type="button" variant="outline">
        {label}
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Online meeting link</DialogTitle>
            <DialogDescription>
              Update the Zoom, Google Meet, WhatsApp, or other HTTPS meeting link for{" "}
              <strong>{appointmentCode}</strong>. Leave it blank to use the built-in video room.
            </DialogDescription>
          </DialogHeader>
          <form
            action={`/api/admin/healthcare/appointments/${appointmentId}/meeting`}
            className="space-y-4"
            method="post"
          >
            <div className="space-y-2">
              <Label htmlFor="edit-meeting-url">
                Zoom, Google Meet, WhatsApp, or other link (https://)
              </Label>
              <Input
                className="rounded-lg"
                defaultValue={existingMeetingUrl ?? ""}
                id="edit-meeting-url"
                maxLength={500}
                name="meetingUrl"
                placeholder="https://meet.google.com/..., https://zoom.us/j/..., or https://wa.me/..."
                type="url"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-meeting-notes">Meeting passcode / instructions (optional)</Label>
              <Textarea
                className="rounded-lg"
                defaultValue={existingMeetingNotes ?? ""}
                id="edit-meeting-notes"
                maxLength={500}
                name="meetingNotes"
                placeholder="Passcode, waiting room note, or join 5 min early..."
                rows={2}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button className="rounded-lg" onClick={() => setOpen(false)} type="button" variant="outline">
                Close
              </Button>
              <button
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg px-4 !text-sm !font-semibold !leading-none !text-white transition hover:opacity-95"
                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                type="submit"
              >
                Save meeting link
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
