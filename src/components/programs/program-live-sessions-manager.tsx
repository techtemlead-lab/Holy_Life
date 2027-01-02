"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Play,
  Plus,
  Radio,
  Square,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

export type ProgramLiveSessionItem = {
  id: string;
  programId: string;
  title: string;
  titleBn: string | null;
  description: string | null;
  scheduledAt: string;
  durationMinutes: number;
  provider: "BUILTIN_GROUP" | "ZOOM" | "GOOGLE_MEET" | "OTHER";
  roomCode: string;
  meetingUrl: string | null;
  recordingUrl: string | null;
  status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
  maxParticipants: number;
  isFreePreview?: boolean;
  hostName: string;
  activeCount: number;
};

const PROVIDER_LABELS: Record<ProgramLiveSessionItem["provider"], string> = {
  BUILTIN_GROUP: "Built-in Group Video Call",
  ZOOM: "Zoom",
  GOOGLE_MEET: "Google Meet",
  OTHER: "External Link",
};

function defaultDateTimeInput(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ProgramLiveSessionsManager({
  programId,
  programName,
  initialSessions,
  canManage,
}: {
  programId: string;
  programName: string;
  initialSessions: ProgramLiveSessionItem[];
  canManage: boolean;
}) {
  const [sessions, setSessions] = useState<ProgramLiveSessionItem[]>(initialSessions);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(initialSessions.length === 0 && canManage);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState(defaultDateTimeInput);
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [maxParticipants, setMaxParticipants] = useState("50");
  const [provider, setProvider] = useState<ProgramLiveSessionItem["provider"]>("BUILTIN_GROUP");
  const [meetingUrl, setMeetingUrl] = useState("");

  const [recordingDrafts, setRecordingDrafts] = useState<Record<string, string>>({});

  const liveCount = sessions.filter((s) => s.status === "LIVE").length;
  const upcomingCount = sessions.filter((s) => s.status === "SCHEDULED").length;

  async function handleCreate(startNow: boolean) {
    if (title.trim().length < 3) {
      toast.error("Enter a session title (at least 3 characters).");
      return;
    }
    setBusyKey(startNow ? "create-live" : "create");
    try {
      const res = await fetch(`/api/admin/healthcare/programs/${encodeURIComponent(programId)}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes: Number.parseInt(durationMinutes, 10) || 60,
          maxParticipants: Number.parseInt(maxParticipants, 10) || 50,
          provider,
          meetingUrl: provider === "BUILTIN_GROUP" ? "" : meetingUrl,
          isFreePreview: false,
          startNow,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        session?: Omit<ProgramLiveSessionItem, "hostName"> & { host?: { name: string } | null };
      };
      if (!res.ok || !data.ok || !data.session) {
        toast.error(data.error || "Could not schedule live class.");
        return;
      }
      const next: ProgramLiveSessionItem = {
        ...data.session,
        hostName: data.session.host?.name ?? "Host",
      };
      setSessions((prev) => [next, ...prev]);
      setTitle("");
      setDescription("");
      setMeetingUrl("");
      setShowCreate(false);
      toast.success(data.message || "Live class created!");
    } catch {
      toast.error("Network error while creating live class.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePatch(
    sessionId: string,
    payload: Record<string, unknown>,
    key: string,
  ) {
    setBusyKey(key);
    try {
      const res = await fetch(
        `/api/admin/healthcare/programs/${encodeURIComponent(programId)}/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        session?: Omit<ProgramLiveSessionItem, "hostName"> & { host?: { name: string } | null };
      };
      if (!res.ok || !data.ok || !data.session) {
        toast.error(data.error || "Could not update live class.");
        return;
      }
      setSessions((prev) =>
        prev.map((item) =>
          item.id === sessionId
            ? { ...data.session!, hostName: data.session!.host?.name ?? item.hostName }
            : item,
        ),
      );
      toast.success(data.message || "Updated!");
    } catch {
      toast.error("Network error while updating live class.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDelete(sessionId: string) {
    setBusyKey(`del:${sessionId}`);
    try {
      const res = await fetch(
        `/api/admin/healthcare/programs/${encodeURIComponent(programId)}/sessions/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Could not delete live class.");
        return;
      }
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
      toast.success(data.message || "Live class deleted.");
    } catch {
      toast.error("Network error while deleting live class.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCopyLink(roomCode: string) {
    try {
      const url = `${window.location.origin}/programs/live/${roomCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedCode(roomCode);
      toast.success("Join link copied!");
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      toast.error("Could not copy join link.");
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs" id="live-sessions">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
            <Video className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-foreground">Live Classes &amp; Group Calls</h2>
              {liveCount > 0 ? (
                <Badge variant="success">
                  <Radio className="mr-1 size-3 animate-pulse" />
                  {liveCount} Live Now
                </Badge>
              ) : null}
              <Badge variant="secondary">{upcomingCount} Scheduled</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Host live group video sessions for all {programName} subscribers (built-in up to 50 participants, Zoom, or Google Meet).
            </p>
          </div>
        </div>
        {canManage ? (
          <button
            className="ui-button ui-button-primary inline-flex cursor-pointer items-center gap-1.5"
            onClick={() => setShowCreate((v) => !v)}
            type="button"
          >
            <Plus className="size-4" />
            {showCreate ? "Hide Form" : "Schedule Live Class"}
          </button>
        ) : null}
      </div>

      {/* Create Live Class Form */}
      {canManage && showCreate ? (
        <div className="space-y-4 border-b border-border bg-emerald-50/35 p-5 dark:bg-emerald-950/15">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
              <span>Class / Session Title *</span>
              <input
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 1 Live Q&A & Diet Orientation"
                value={title}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Live Call Type</span>
              <select
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setProvider(e.target.value as ProgramLiveSessionItem["provider"])}
                value={provider}
              >
                <option value="BUILTIN_GROUP">Built-in Group Video Call (Free)</option>
                <option value="ZOOM">Zoom Meeting Link</option>
                <option value="GOOGLE_MEET">Google Meet Link</option>
                <option value="OTHER">Other External Link</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Date &amp; Time *</span>
              <input
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setScheduledAt(e.target.value)}
                type="datetime-local"
                value={scheduledAt}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Duration (minutes)</span>
              <input
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                max={360}
                min={15}
                onChange={(e) => setDurationMinutes(e.target.value)}
                type="number"
                value={durationMinutes}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Max Participants (up to 50)</span>
              <input
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                max={50}
                min={2}
                onChange={(e) => setMaxParticipants(e.target.value)}
                type="number"
                value={maxParticipants}
              />
            </label>
            {provider !== "BUILTIN_GROUP" ? (
              <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2 lg:col-span-3">
                <span>Meeting Link (Zoom / Google Meet) *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                  type="url"
                  value={meetingUrl}
                />
              </label>
            ) : null}
            <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2 lg:col-span-3">
              <span>Notes / Agenda (optional)</span>
              <textarea
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-normal"
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will be covered in this live class?"
                rows={2}
                value={description}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              className="ui-button ui-button-secondary cursor-pointer"
              disabled={busyKey !== null}
              onClick={() => void handleCreate(false)}
              type="button"
            >
              {busyKey === "create" ? "Scheduling…" : "Schedule Class"}
            </button>
            <button
              className="ui-button ui-button-primary inline-flex cursor-pointer items-center gap-1.5"
              disabled={busyKey !== null}
              onClick={() => void handleCreate(true)}
              type="button"
            >
              <Radio className="size-3.5" />
              {busyKey === "create-live" ? "Starting…" : "Start Live Now"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Sessions List */}
      <div className="divide-y divide-border">
        {sessions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-foreground">No live classes scheduled yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Schedule your first group live class so enrolled subscribers can join together and receive automatic email notifications.
            </p>
          </div>
        ) : (
          sessions.map((item) => {
            const isLive = item.status === "LIVE";
            const isEnded = item.status === "ENDED" || item.status === "CANCELLED";
            const recordingDraft = recordingDrafts[item.id] ?? item.recordingUrl ?? "";

            return (
              <div className="space-y-3 p-4 sm:p-5" key={item.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                      <Badge
                        variant={
                          isLive
                            ? "success"
                            : item.status === "SCHEDULED"
                              ? "info"
                              : item.status === "CANCELLED"
                                ? "warning"
                                : "secondary"
                        }
                      >
                        {isLive ? "LIVE NOW" : item.status}
                      </Badge>
                      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {PROVIDER_LABELS[item.provider]}
                      </span>
                    </div>
                    {item.description ? (
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" />
                        {new Date(item.scheduledAt).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {item.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {item.activeCount > 0
                          ? `${item.activeCount} inside / ${item.maxParticipants} max`
                          : `Up to ${item.maxParticipants} participants`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      className="ui-button ui-button-secondary inline-flex h-9 cursor-pointer items-center gap-1.5 px-3 text-xs"
                      onClick={() => void handleCopyLink(item.roomCode)}
                      type="button"
                    >
                      {copiedCode === item.roomCode ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                      Copy link
                    </button>

                    {!isEnded ? (
                      <Link
                        className={cn(
                          "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition",
                          isLive
                            ? "bg-emerald-600 hover:bg-emerald-500"
                            : "bg-[#0C2E28] hover:bg-[#09241F]",
                        )}
                        href={`/programs/live/${item.roomCode}`}
                      >
                        <Video className="size-3.5" />
                        {isLive ? "Join Live Room" : "Open Room"}
                      </Link>
                    ) : null}

                    {canManage && item.status === "SCHEDULED" ? (
                      <button
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600"
                        disabled={busyKey !== null}
                        onClick={() => void handlePatch(item.id, { status: "LIVE" }, `live:${item.id}`)}
                        type="button"
                      >
                        <Play className="size-3.5" />
                        Go Live
                      </button>
                    ) : null}

                    {canManage && isLive ? (
                      <button
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        disabled={busyKey !== null}
                        onClick={() => void handlePatch(item.id, { status: "ENDED" }, `end:${item.id}`)}
                        type="button"
                      >
                        <Square className="size-3" />
                        End
                      </button>
                    ) : null}

                    {canManage ? (
                      <button
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-border text-rose-600 hover:bg-rose-50"
                        disabled={busyKey !== null}
                        onClick={() => void handleDelete(item.id)}
                        type="button"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Recording / Replay Link bar */}
                {canManage ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                    <input
                      className="h-8 min-w-[220px] flex-1 rounded-lg border border-input bg-background px-2.5 text-xs"
                      onChange={(e) =>
                        setRecordingDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Add recording / replay URL (YouTube unlisted, Vimeo, Drive…)"
                      type="url"
                      value={recordingDraft}
                    />
                    <button
                      className="ui-button ui-button-secondary h-8 cursor-pointer px-3 text-xs"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void handlePatch(
                          item.id,
                          { recordingUrl: recordingDraft },
                          `rec:${item.id}`,
                        )
                      }
                      type="button"
                    >
                      Save Replay
                    </button>
                    {item.recordingUrl ? (
                      <a
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                        href={item.recordingUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Open
                        <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                ) : item.recordingUrl ? (
                  <a
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                    href={item.recordingUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Watch Replay Recording
                    <ExternalLink className="size-3" />
                  </a>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
