"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Download,
  Film,
  Loader2,
  Lock,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatRecordingDuration,
  formatRecordingSize,
  recordingStreamUrl,
  type ConsultationRecordingMeta,
} from "@/lib/consultation/recordings";

export type RecordingListItem = ConsultationRecordingMeta & {
  canDelete: boolean;
};

type ConsultationRecordingsCardProps = {
  appointmentId: string;
  recordings: RecordingListItem[];
  recordingEnabled: boolean;
  viewerRole: "doctor" | "patient";
};

function formatRecordedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ConsultationRecordingsCard({
  appointmentId,
  recordings: initialRecordings,
  recordingEnabled,
  viewerRole,
}: ConsultationRecordingsCardProps) {
  const router = useRouter();
  const [recordings, setRecordings] = useState<RecordingListItem[]>(initialRecordings);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async (recordingId: string) => {
    const confirmed = window.confirm("Delete this consultation recording permanently?");
    if (!confirmed) return;

    setError(null);
    setDeletingId(recordingId);
    try {
      const res = await fetch(
        recordingStreamUrl(appointmentId, recordingId),
        { method: "DELETE" },
      );
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Could not delete recording.");
        return;
      }
      setRecordings((prev) => prev.filter((item) => item.id !== recordingId));
      router.refresh();
    } catch {
      setError("Network error while deleting recording.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Film className="size-3.5 text-emerald-700 dark:text-emerald-400" />
          {viewerRole === "doctor"
            ? "Doctor recordings are shared with both Doctor & Patient. Patient private recordings are hidden from doctors."
            : "Doctor recordings are shared with you. Recordings you capture yourself are private and visible only to you."}
        </span>
        <Badge variant={recordingEnabled ? "default" : "secondary"}>
          {recordingEnabled ? "Recording enabled" : "Recording disabled"}
        </Badge>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {recordings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
          {recordingEnabled
            ? "No consultation recordings saved yet. Use the Record button inside the video room to save a clip."
            : "No consultation recordings are available for this visit."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recordings.map((rec) => {
            const isShared = rec.visibility === "BOTH";
            return (
              <div
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
                key={rec.id}
              >
                <div className="aspect-video bg-[#0b141a]">
                  <video
                    className="h-full w-full object-contain"
                    controls
                    playsInline
                    preload="metadata"
                    src={recordingStreamUrl(appointmentId, rec.id)}
                  />
                </div>
                <div className="space-y-3 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        Recorded by {rec.recordedByName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{formatRecordedDate(rec.createdAt)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="size-3" />
                          {formatRecordingDuration(rec.durationSeconds)}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">{formatRecordingSize(rec.fileSize)}</span>
                      </p>
                    </div>
                    <Badge
                      className={
                        isShared
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                          : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
                      }
                      variant="outline"
                    >
                      {isShared ? (
                        <>
                          <Users className="mr-1 size-3" />
                          Shared
                        </>
                      ) : (
                        <>
                          <Lock className="mr-1 size-3" />
                          Private
                        </>
                      )}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-2.5">
                    <a
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                      href={recordingStreamUrl(appointmentId, rec.id, { download: true })}
                    >
                      <Download className="size-3.5" />
                      Download
                    </a>
                    {rec.canDelete ? (
                      <Button
                        className="h-8 gap-1.5 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                        disabled={deletingId === rec.id}
                        onClick={() => void handleDelete(rec.id)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {deletingId === rec.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                        Delete
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
