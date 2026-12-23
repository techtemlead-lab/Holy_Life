/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  ImagePlus,
  Loader2,
  Mail,
  Phone,
  Search,
  Send,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CHAT_QUICK_REPLIES,
  type ChatSseEvent,
  type ChatStatusValue,
  type SerializedChatMessage,
  type SerializedChatThread,
} from "@/lib/chat/types";
import { cn } from "@/lib/utils";

type StaffAgent = {
  id: string;
  name: string;
  isSuperAdmin: boolean;
};

type CustomerStats = {
  appointmentsCount: number;
  ordersCount: number;
  patientId: string | null;
  patientCode: string | null;
} | null;

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-BD", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function AdminLiveChatDesk({
  initialThreads,
  initialCounts,
  initialUnreadTotal,
  staffAgents,
  initialThreadId,
  currentUserId,
}: {
  initialThreads: SerializedChatThread[];
  initialCounts: Record<"ALL" | ChatStatusValue, number>;
  initialUnreadTotal: number;
  staffAgents: StaffAgent[];
  initialThreadId?: string;
  currentUserId: string;
}) {
  const [threads, setThreads] = useState<SerializedChatThread[]>(initialThreads);
  const [counts, setCounts] = useState(initialCounts);
  const [unreadTotal, setUnreadTotal] = useState(initialUnreadTotal);
  const [statusFilter, setStatusFilter] = useState<"ALL" | ChatStatusValue>("ALL");
  const [search, setSearch] = useState("");
  const [sseConnected, setSseConnected] = useState(false);

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    initialThreadId ?? initialThreads[0]?.id ?? null,
  );
  const [activeThread, setActiveThread] = useState<SerializedChatThread | null>(null);
  const [messages, setMessages] = useState<SerializedChatMessage[]>([]);
  const [customerStats, setCustomerStats] = useState<CustomerStats>(null);
  const [loadingThread, setLoadingThread] = useState(false);

  const [customerTyping, setCustomerTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef<string | null>(selectedThreadId);
  useEffect(() => {
    selectedIdRef.current = selectedThreadId;
  }, [selectedThreadId]);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const scrollBottom = useCallback(() => {
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
  }, []);

  const refreshThreads = useCallback(
    async (status = statusFilter, q = search) => {
      try {
        const sp = new URLSearchParams();
        if (status !== "ALL") sp.set("status", status);
        if (q.trim()) sp.set("q", q.trim());
        const res = await fetch(`/api/admin/chat/threads?${sp.toString()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          threads?: SerializedChatThread[];
          counts?: Record<"ALL" | ChatStatusValue, number>;
          unreadTotal?: number;
        };
        if (data.threads) setThreads(data.threads);
        if (data.counts) setCounts(data.counts);
        if (typeof data.unreadTotal === "number") setUnreadTotal(data.unreadTotal);
      } catch {
        // ignore transient refresh failure
      }
    },
    [statusFilter, search],
  );

  const openThread = useCallback(
    async (threadId: string) => {
      setSelectedThreadId(threadId);
      setCustomerTyping(false);
      setLoadingThread(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/chat/threads/${encodeURIComponent(threadId)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          setError("Could not load conversation.");
          return;
        }
        const data = (await res.json()) as {
          thread: SerializedChatThread;
          messages: SerializedChatMessage[];
          customerStats: CustomerStats;
        };
        setActiveThread(data.thread);
        setMessages(data.messages);
        setCustomerStats(data.customerStats);
        scrollBottom();

        if (data.thread.staffUnreadCount > 0) {
          void fetch(`/api/admin/chat/threads/${encodeURIComponent(threadId)}/read`, {
            method: "POST",
          })
            .then(() => {
              setActiveThread((prev) => (prev ? { ...prev, staffUnreadCount: 0 } : prev));
              setThreads((prev) =>
                prev.map((t) => (t.id === threadId ? { ...t, staffUnreadCount: 0 } : t)),
              );
              setUnreadTotal((prev) => Math.max(0, prev - data.thread.staffUnreadCount));
            })
            .catch(() => undefined);
        }
      } catch {
        setError("Network error while loading chat.");
      } finally {
        setLoadingThread(false);
      }
    },
    [scrollBottom],
  );

  useEffect(() => {
    if (!selectedThreadId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/admin/chat/threads/${encodeURIComponent(selectedThreadId)}`,
          { cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          thread: SerializedChatThread;
          messages: SerializedChatMessage[];
          customerStats: CustomerStats;
        };
        if (cancelled) return;
        setActiveThread(data.thread);
        setMessages(data.messages);
        setCustomerStats(data.customerStats);
        scrollBottom();
        if (data.thread.staffUnreadCount > 0) {
          void fetch(`/api/admin/chat/threads/${encodeURIComponent(selectedThreadId)}/read`, {
            method: "POST",
          })
            .then(() => {
              if (cancelled) return;
              setActiveThread((prev) => (prev ? { ...prev, staffUnreadCount: 0 } : prev));
              setThreads((prev) =>
                prev.map((t) => (t.id === selectedThreadId ? { ...t, staffUnreadCount: 0 } : t)),
              );
              setUnreadTotal((prev) => Math.max(0, prev - data.thread.staffUnreadCount));
            })
            .catch(() => undefined);
        }
      } catch {
        // ignore initial fetch error
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Staff Inbox SSE stream
  useEffect(() => {
    const source = new EventSource("/api/admin/chat/stream");
    source.addEventListener("ready", () => setSseConnected(true));
    source.onerror = () => setSseConnected(false);

    const onMessage = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "message" }>;
        if (evt.thread) {
          setThreads((prev) => [evt.thread, ...prev.filter((t) => t.id !== evt.thread.id)]);
        }
        if (selectedIdRef.current === evt.threadId) {
          setMessages((prev) =>
            prev.some((m) => m.id === evt.message.id) ? prev : [...prev, evt.message],
          );
          if (evt.thread) setActiveThread(evt.thread);
          if (evt.message.senderType === "CUSTOMER" || evt.message.senderType === "GUEST") {
            setCustomerTyping(false);
            void fetch(`/api/admin/chat/threads/${encodeURIComponent(evt.threadId)}/read`, {
              method: "POST",
            }).catch(() => undefined);
          }
          scrollBottom();
        }
        void refreshThreads();
      } catch {
        // ignore
      }
    };

    const onThreadUpdated = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as { thread: SerializedChatThread };
        setThreads((prev) => [evt.thread, ...prev.filter((t) => t.id !== evt.thread.id)]);
        if (selectedIdRef.current === evt.thread.id) {
          setActiveThread(evt.thread);
        }
      } catch {
        // ignore
      }
    };

    const onStatus = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "status" }>;
        setThreads((prev) => [evt.thread, ...prev.filter((t) => t.id !== evt.thread.id)]);
        if (selectedIdRef.current === evt.threadId) setActiveThread(evt.thread);
        void refreshThreads();
      } catch {
        // ignore
      }
    };

    const onTyping = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "typing" }>;
        if (evt.by === "customer" && selectedIdRef.current === evt.threadId) {
          setCustomerTyping(evt.isTyping);
        }
      } catch {
        // ignore
      }
    };

    const onRead = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "read" }>;
        if (evt.by === "customer" && selectedIdRef.current === evt.threadId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.senderType === "STAFF" ? { ...m, readByCustomerAt: m.readByCustomerAt ?? evt.readAt } : m,
            ),
          );
        }
      } catch {
        // ignore
      }
    };

    source.addEventListener("message", onMessage);
    source.addEventListener("thread-updated", onThreadUpdated);
    source.addEventListener("status", onStatus);
    source.addEventListener("typing", onTyping);
    source.addEventListener("read", onRead);
    return () => source.close();
  }, [refreshThreads, scrollBottom]);

  function emitStaffTyping(next: boolean) {
    if (!activeThread || isTypingRef.current === next) return;
    isTypingRef.current = next;
    void fetch(`/api/admin/chat/threads/${encodeURIComponent(activeThread.id)}/typing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping: next }),
    }).catch(() => undefined);
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !data.ok || !data.url) {
        setError(data.error || "Upload failed.");
        return;
      }
      setAttachmentUrl(data.url);
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleReply() {
    if (!activeThread) return;
    const trimmed = draft.trim();
    if (!trimmed && !attachmentUrl) return;
    setSending(true);
    setError(null);
    emitStaffTyping(false);

    try {
      const res = await fetch(
        `/api/admin/chat/threads/${encodeURIComponent(activeThread.id)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmed, attachmentUrl }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: SerializedChatMessage;
        thread?: SerializedChatThread;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.message) {
        setError(data.error || "Could not send reply.");
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!],
      );
      if (data.thread) {
        setActiveThread(data.thread);
        setThreads((prev) => [data.thread!, ...prev.filter((t) => t.id !== data.thread!.id)]);
      }
      setDraft("");
      setAttachmentUrl(null);
      scrollBottom();
    } catch {
      setError("Network error while sending reply.");
    } finally {
      setSending(false);
    }
  }

  async function handleUpdateThread(payload: {
    status?: ChatStatusValue;
    assignedStaffId?: string | null;
  }) {
    if (!activeThread) return;
    setUpdatingStatus(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/chat/threads/${encodeURIComponent(activeThread.id)}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        thread?: SerializedChatThread;
        systemMessage?: SerializedChatMessage | null;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.thread) {
        setError(data.error || "Could not update conversation.");
        return;
      }
      setActiveThread(data.thread);
      setThreads((prev) => [data.thread!, ...prev.filter((t) => t.id !== data.thread!.id)]);
      if (data.systemMessage) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.systemMessage!.id) ? prev : [...prev, data.systemMessage!],
        );
      }
      void refreshThreads();
    } catch {
      setError("Network error updating thread.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:h-[calc(100vh-200px)] xl:min-h-[600px] xl:grid-cols-[300px_minmax(0,1fr)_270px]">
      {/* Left Queue Pane */}
      <Card className="flex min-w-0 flex-col overflow-hidden p-0">
        <div className="space-y-2.5 border-b border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "size-2 rounded-full",
                  sseConnected ? "bg-emerald-500" : "bg-amber-400",
                )}
              />
              <strong className="text-xs font-semibold">
                {sseConnected ? "Live Inbox Connected" : "Reconnecting..."}
              </strong>
            </div>
            {unreadTotal > 0 ? (
              <Badge className="bg-rose-500 text-white">{unreadTotal} unread</Badge>
            ) : null}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-2.5 text-xs outline-none focus:border-[#0D9488]"
              onChange={(e) => {
                setSearch(e.target.value);
                void refreshThreads(statusFilter, e.target.value);
              }}
              placeholder="Search name, phone, LC-..."
              value={search}
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(["ALL", "OPEN", "ASSIGNED", "RESOLVED", "CLOSED"] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  className={cn(
                    "cursor-pointer rounded-md border !px-2 !py-0.5 !text-[10.5px] !font-semibold transition",
                    active
                      ? "border-[#0C2E28] bg-[#0C2E28] !text-white"
                      : "border-border bg-background !text-muted-foreground hover:!text-foreground",
                  )}
                  key={st}
                  onClick={() => {
                    setStatusFilter(st);
                    void refreshThreads(st, search);
                  }}
                  style={active ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                  type="button"
                >
                  {st} ({counts[st]})
                </button>
              );
            })}
          </div>
        </div>

        <div className="max-h-72 flex-1 divide-y divide-border overflow-y-auto xl:max-h-none">
          {threads.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">No live chats found.</p>
          ) : (
            threads.map((t) => {
              const isSelected = selectedThreadId === t.id;
              return (
                <button
                  className={cn(
                    "w-full cursor-pointer px-3.5 py-3 text-left transition",
                    isSelected ? "bg-emerald-50/75 dark:bg-emerald-950/30" : "hover:bg-muted/50",
                  )}
                  key={t.id}
                  onClick={() => void openThread(t.id)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="truncate text-xs font-semibold text-foreground">
                      {t.visitorName}
                    </strong>
                    <div className="flex shrink-0 items-center gap-1">
                      {t.staffUnreadCount > 0 ? (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                          {t.staffUnreadCount}
                        </span>
                      ) : null}
                      <Badge className="text-[9.5px]" variant="outline">
                        {t.status}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {t.lastMessagePreview || "No messages"}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground/80">
                    <span className="truncate font-mono">
                      {t.code}
                      {t.visitorIp ? ` · ${t.visitorIp}` : ""}
                    </span>
                    <span className="shrink-0">{formatTime(t.lastMessageAt)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </Card>

      {/* Center Thread Pane */}
      <Card className="flex min-h-[520px] min-w-0 flex-col overflow-hidden p-0">
        {!activeThread ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
            {loadingThread ? "Loading conversation..." : "Select a live chat from the left queue."}
          </div>
        ) : (
          <>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <strong className="truncate text-sm font-semibold">{activeThread.visitorName}</strong>
                  <Badge variant="outline">{activeThread.department}</Badge>
                  <Badge variant={activeThread.isGuest ? "secondary" : "default"}>
                    {activeThread.isGuest ? "Guest" : "Member"}
                  </Badge>
                </div>
                <span className="block truncate font-mono text-[11px] text-muted-foreground">
                  {activeThread.code} · IP: {activeThread.visitorIp || "Unknown"} · {activeThread.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  disabled={updatingStatus}
                  onChange={(e) =>
                    void handleUpdateThread({ assignedStaffId: e.target.value || null })
                  }
                  value={activeThread.assignedStaffId ?? ""}
                >
                  <option value="">Unassigned</option>
                  {staffAgents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.id === currentUserId ? `${agent.name} (You)` : agent.name}
                    </option>
                  ))}
                </select>

                {activeThread.status !== "RESOLVED" && activeThread.status !== "CLOSED" ? (
                  <button
                    className="inline-flex !h-8 cursor-pointer items-center rounded-lg bg-emerald-700 !px-2.5 !text-xs !font-semibold !text-white hover:bg-emerald-800"
                    disabled={updatingStatus}
                    onClick={() => void handleUpdateThread({ status: "RESOLVED" })}
                    style={{ color: "#ffffff", backgroundColor: "#047857" }}
                    type="button"
                  >
                    Resolve
                  </button>
                ) : (
                  <button
                    className="inline-flex !h-8 cursor-pointer items-center rounded-lg border border-border bg-background !px-2.5 !text-xs !font-semibold !text-foreground hover:bg-muted"
                    disabled={updatingStatus}
                    onClick={() => void handleUpdateThread({ status: "OPEN" })}
                    type="button"
                  >
                    Reopen
                  </button>
                )}

                {activeThread.status !== "CLOSED" ? (
                  <button
                    className="inline-flex !h-8 cursor-pointer items-center rounded-lg border border-border bg-background !px-2.5 !text-xs !font-semibold !text-foreground hover:bg-muted"
                    disabled={updatingStatus}
                    onClick={() => void handleUpdateThread({ status: "CLOSED" })}
                    type="button"
                  >
                    Close
                  </button>
                ) : null}
              </div>
            </div>

            <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#F7F5EF] p-4 dark:bg-slate-900">
              <div className="min-w-0 space-y-3">
                {messages.map((msg) => {
                  if (msg.senderType === "SYSTEM") {
                    return (
                      <div className="text-center" key={msg.id}>
                        <span className="inline-block max-w-full rounded-full border border-[#E3DFD4] bg-white px-3 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {msg.body}
                        </span>
                      </div>
                    );
                  }
                  const isStaff = msg.senderType === "STAFF";
                  const senderLabel = isStaff
                    ? msg.senderName
                    : `${msg.senderName}${activeThread.visitorIp ? ` · ${activeThread.visitorIp}` : ""}`;
                  return (
                    <div
                      className={cn("flex min-w-0 flex-col", isStaff ? "items-end" : "items-start")}
                      key={msg.id}
                    >
                      <span className="mb-0.5 max-w-full truncate px-1 text-[10.5px] font-medium text-muted-foreground">
                        {senderLabel}
                      </span>
                      <div
                        className={cn(
                          "max-w-[80%] min-w-0 space-y-1.5 rounded-2xl px-4 py-2 text-sm shadow-2xs",
                          isStaff
                            ? "rounded-br-sm bg-[#0C2E28] text-white"
                            : "rounded-bl-sm border border-[#E3DFD4] bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white",
                        )}
                      >
                        {msg.attachmentUrl ? (
                          <a href={msg.attachmentUrl} rel="noreferrer" target="_blank">
                            <img
                              alt="Attachment"
                              className="max-h-56 w-auto rounded-lg object-cover"
                              src={msg.attachmentUrl}
                            />
                          </a>
                        ) : null}
                        {msg.body ? (
                          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                            {msg.body}
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-muted-foreground">
                        <span>{formatTime(msg.createdAt)}</span>
                        {isStaff ? (
                          msg.readByCustomerAt ? (
                            <CheckCheck className="size-3 text-[#0D9488]" />
                          ) : (
                            <Check className="size-3" />
                          )
                        ) : null}
                      </div>
                    </div>
                  );
                })}
                {customerTyping ? (
                  <div className="text-xs font-medium text-[#0D9488]">
                    {activeThread.visitorName} is typing...
                  </div>
                ) : null}
                <div ref={endRef} />
              </div>
            </div>

            {/* Quick Replies + Composer */}
            <div className="shrink-0 space-y-2 border-t border-border bg-card p-3">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CHAT_QUICK_REPLIES.map((qr) => (
                  <button
                    className="shrink-0 cursor-pointer rounded-full border border-border bg-muted/50 !px-2.5 !py-1 !text-[10.5px] !font-medium !text-foreground transition hover:bg-muted"
                    key={qr.id}
                    onClick={() => setDraft(qr.en)}
                    title={qr.bn}
                    type="button"
                  >
                    {qr.en.slice(0, 34)}...
                  </button>
                ))}
              </div>

              {error ? (
                <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                  {error}
                </p>
              ) : null}

              {attachmentUrl ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-1.5">
                  <img alt="Pending upload" className="size-10 rounded object-cover" src={attachmentUrl} />
                  <button
                    className="inline-flex !size-5 cursor-pointer items-center justify-center rounded-full bg-slate-200 !text-slate-700"
                    onClick={() => setAttachmentUrl(null)}
                    type="button"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ) : null}

              <div className="flex items-end gap-2">
                <input
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0])}
                  ref={fileRef}
                  type="file"
                />
                <button
                  aria-label="Attach image"
                  className="inline-flex !size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-background !text-foreground hover:bg-muted"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  type="button"
                >
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                </button>
                <textarea
                  className="max-h-28 min-h-[40px] flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
                  onChange={(e) => {
                    setDraft(e.target.value);
                    emitStaffTyping(Boolean(e.target.value.trim()));
                    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                    typingTimerRef.current = setTimeout(() => emitStaffTyping(false), 1800);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleReply();
                    }
                  }}
                  placeholder="Write a real-time reply..."
                  rows={1}
                  value={draft}
                />
                <button
                  className="inline-flex !h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0C2E28] !px-4 !text-xs !font-semibold !text-white hover:bg-[#13423A] disabled:opacity-50"
                  disabled={sending || (!draft.trim() && !attachmentUrl)}
                  onClick={() => void handleReply()}
                  style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
                  type="button"
                >
                  {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Reply
                </button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Right Context Pane */}
      <Card className="min-w-0 space-y-4 p-4">
        <h3 className="border-b border-border pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Visitor / Patient Info
        </h3>

        {!activeThread ? (
          <p className="text-xs text-muted-foreground">No conversation selected.</p>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0C2E28] text-xs font-bold text-white">
                {activeThread.visitorName.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <strong className="block truncate text-sm text-foreground">
                  {activeThread.visitorName}
                </strong>
                <span className="text-muted-foreground">
                  {activeThread.isGuest ? "Website Guest" : "Registered Member"}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 dark:border-emerald-900 dark:bg-emerald-950/40">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Tracked IP Address
                </span>
                <strong className="mt-0.5 block break-all font-mono text-xs text-emerald-950 dark:text-emerald-100">
                  {activeThread.visitorIp || "Not captured"}
                </strong>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="size-3.5 shrink-0" />
                <span>{activeThread.visitorPhone || "Not provided"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate">{activeThread.visitorEmail || "Not provided"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="size-3.5 shrink-0" />
                <span>Dept: {activeThread.department}</span>
              </div>
              {activeThread.visitorUserAgent ? (
                <p className="line-clamp-2 pt-1 text-[10.5px] text-muted-foreground/80">
                  {activeThread.visitorUserAgent}
                </p>
              ) : null}
            </div>

            {customerStats ? (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-muted/50 p-2 text-center">
                    <strong className="block text-base font-bold text-foreground">
                      {customerStats.appointmentsCount}
                    </strong>
                    <span className="text-[10px] text-muted-foreground">Appointments</span>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2 text-center">
                    <strong className="block text-base font-bold text-foreground">
                      {customerStats.ordersCount}
                    </strong>
                    <span className="text-[10px] text-muted-foreground">Orders</span>
                  </div>
                </div>
                {customerStats.patientId ? (
                  <Link
                    className="inline-flex h-8 w-full items-center justify-center rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted"
                    href={`/admin/healthcare/patients/${customerStats.patientId}`}
                  >
                    Open Patient Chart ({customerStats.patientCode})
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
