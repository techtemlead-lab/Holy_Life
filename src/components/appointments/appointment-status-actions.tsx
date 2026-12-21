"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { appointmentStatusLabel, type AppointmentStatusValue } from "@/lib/appointments/status";

export function AppointmentStatusActions({
  appointmentId,
  appointmentCode,
  consultationMode,
  transitions,
  existingMeetingUrl,
  existingMeetingNotes,
}: {
  appointmentId: string;
  appointmentCode: string;
  consultationMode: "OFFLINE" | "ONLINE";
  transitions: AppointmentStatusValue[];
  existingMeetingUrl: string | null;
  existingMeetingNotes: string | null;
}) {
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const statusUrl = `/api/admin/healthcare/appointments/${appointmentId}/status`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {transitions.map((status) => {
          if (status === "CONFIRMED" && consultationMode === "ONLINE") {
            return (
              <Button
                key={status}
                onClick={() => setConfirmModalOpen(true)}
                type="button"
                variant="default"
              >
                <Icon name="check" size={15} />
                Confirm &amp; add meeting link
              </Button>
            );
          }

          if (status === "CANCELLED") {
            return (
              <Button
                className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                key={status}
                onClick={() => setCancelModalOpen(true)}
                type="button"
                variant="outline"
              >
                Cancel appointment
              </Button>
            );
          }

          if (status === "COMPLETED") {
            return (
              <form action={statusUrl} key={status} method="post">
                <input name="status" type="hidden" value="COMPLETED" />
                <Button
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  type="submit"
                >
                  <Icon name="check" size={15} />
                  Mark as Done
                </Button>
              </form>
            );
          }

          const isPrimary = status === "CONFIRMED" || status === "CHECKED_IN" || status === "IN_CONSULTATION";
          return (
            <form action={statusUrl} key={status} method="post">
              <input name="status" type="hidden" value={status} />
              <Button
                type="submit"
                variant={isPrimary ? "default" : "outline"}
              >
                {appointmentStatusLabel(status)}
              </Button>
            </form>
          );
        })}
      </div>

      {/* Confirm Online Appointment + Paste Zoom / Google Meet Link Modal */}
      <Dialog onOpenChange={setConfirmModalOpen} open={confirmModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm online appointment &amp; add meeting link</DialogTitle>
            <DialogDescription>
              Paste the Zoom or Google Meet URL for <strong>{appointmentCode}</strong>. Confirming notifies the patient and activates the Join button in their portal.
            </DialogDescription>
          </DialogHeader>
          <form action={statusUrl} className="space-y-4" method="post">
            <input name="status" type="hidden" value="CONFIRMED" />
            <div className="space-y-2">
              <Label htmlFor="confirm-meeting-url">Zoom or Google Meet link (https://) *</Label>
              <Input
                defaultValue={existingMeetingUrl ?? ""}
                id="confirm-meeting-url"
                maxLength={500}
                name="meetingUrl"
                placeholder="https://meet.google.com/xxx-xxxx-xxx or https://zoom.us/j/..."
                required
                type="url"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-meeting-notes">Meeting passcode / instructions (optional)</Label>
              <Textarea
                defaultValue={existingMeetingNotes ?? ""}
                id="confirm-meeting-notes"
                maxLength={500}
                name="meetingNotes"
                placeholder="Passcode, waiting room note, or join 5 min early..."
                rows={2}
              />
            </div>
            <DialogFooter>
              <Button onClick={() => setConfirmModalOpen(false)} type="button" variant="outline">
                Close
              </Button>
              <Button type="submit">Confirm &amp; share meeting link</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Appointment Modal */}
      <Dialog onOpenChange={setCancelModalOpen} open={cancelModalOpen}>
        <DialogContent className="sm:max-w-md">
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
                id="cancel-modal-reason"
                maxLength={500}
                name="cancellationReason"
                placeholder="Doctor unavailable, schedule conflict, or patient requested cancellation..."
                required
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button onClick={() => setCancelModalOpen(false)} type="button" variant="outline">
                Back
              </Button>
              <Button
                className="bg-red-600 text-white hover:bg-red-700"
                type="submit"
              >
                Confirm cancellation
              </Button>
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
      <Button onClick={() => setOpen(true)} size="sm" type="button" variant="outline">
        {label}
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Online meeting link</DialogTitle>
            <DialogDescription>
              Update the Zoom or Google Meet URL for <strong>{appointmentCode}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form
            action={`/api/admin/healthcare/appointments/${appointmentId}/meeting`}
            className="space-y-4"
            method="post"
          >
            <div className="space-y-2">
              <Label htmlFor="edit-meeting-url">Zoom or Google Meet link (https://)</Label>
              <Input
                defaultValue={existingMeetingUrl ?? ""}
                id="edit-meeting-url"
                maxLength={500}
                name="meetingUrl"
                placeholder="https://meet.google.com/xxx-xxxx-xxx or https://zoom.us/j/..."
                type="url"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-meeting-notes">Meeting passcode / instructions (optional)</Label>
              <Textarea
                defaultValue={existingMeetingNotes ?? ""}
                id="edit-meeting-notes"
                maxLength={500}
                name="meetingNotes"
                placeholder="Passcode, waiting room note, or join 5 min early..."
                rows={2}
              />
            </div>
            <DialogFooter>
              <Button onClick={() => setOpen(false)} type="button" variant="outline">
                Close
              </Button>
              <Button type="submit">Save meeting link</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
