/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CHAT_DEPARTMENTS,
  type ChatDepartmentKey,
  type ChatSseEvent,
  type SerializedChatMessage,
  type SerializedChatThread,
} from "@/lib/chat/types";
import { cn } from "@/lib/utils";

function formatShortTime(iso: string): string {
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

export function MemberLiveChatWorkspace({
  initialThreads,
  initialActiveThread,
  initialMessages,
  memberName,
}: {
  initialThreads: SerializedChatThread[];
  initialActiveThread: SerializedChatThread | null;
  initialMessages: SerializedChatMessage[];
  memberName: string;
}) {
  const [threads, setThreads] = useState<SerializedChatThread[]>(initialThreads);
  const [activeThread, setActiveThread] = useState<SerializedChatThread | null>(initialActiveThread);
  const [messages, setMessages] = useState<SerializedChatMessage[]>(initialMessages);
  const [creatingNew, setCreatingNew] = useState(!initialActiveThread);
  const [department, setDepartment] = useState<ChatDepartmentKey>("GENERAL");
  const [subject, setSubject] = useState("");
  const [draft, setDraft] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [staffTyping, setStaffTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const scrollBottom = useCallback(() => {
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
  }, []);

  async function selectThread(threadId: string) {
    setError(null);
    setCreatingNew(false);
    try {
      const res = await fetch(`/api/chat/session?threadId=${encodeURIComponent(threadId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        activeThread?: SerializedChatThread | null;
        messages?: SerializedChatMessage[];
        threads?: SerializedChatThread[];
      };
      setThreads(data.threads ?? []);
      setActiveThread(data.activeThread ?? null);
      setMessages(data.messages ?? []);
      scrollBottom();
      if (data.activeThread) {
        void fetch("/api/chat/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ threadId: data.activeThread.id }),
        }).catch(() => undefined);
      }
    } catch {
      setError("Could not load conversation.");
    }
  }

  useEffect(() => {
    if (!activeThread?.id || creatingNew) return;
    const source = new EventSource(
      `/api/chat/stream?threadId=${encodeURIComponent(activeThread.id)}`,
    );

    const onMessage = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "message" }>;
        setMessages((prev) =>
          prev.some((m) => m.id === evt.message.id) ? prev : [...prev, evt.message],
        );
        if (evt.thread) {
          setActiveThread(evt.thread);
          setThreads((prev) => [evt.thread, ...prev.filter((t) => t.id !== evt.thread.id)]);
        }
        if (evt.message.senderType === "STAFF") {
          setStaffTyping(false);
          void fetch("/api/chat/read", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ threadId: activeThread.id }),
          }).catch(() => undefined);
        }
        scrollBottom();
      } catch {
        // ignore
      }
    };

    const onStatus = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "status" }>;
        setActiveThread(evt.thread);
        setThreads((prev) => [evt.thread, ...prev.filter((t) => t.id !== evt.thread.id)]);
      } catch {
        // ignore
      }
    };

    const onTyping = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "typing" }>;
        if (evt.by === "staff") setStaffTyping(evt.isTyping);
      } catch {
        // ignore
      }
    };

    const onRead = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "read" }>;
        if (evt.by === "staff") {
          setMessages((prev) =>
            prev.map((m) =>
              m.senderType === "CUSTOMER" || m.senderType === "GUEST"
                ? { ...m, readByStaffAt: m.readByStaffAt ?? evt.readAt }
                : m,
            ),
          );
        }
      } catch {
        // ignore
      }
    };

    source.addEventListener("message", onMessage);
    source.addEventListener("status", onStatus);
    source.addEventListener("typing", onTyping);
    source.addEventListener("read", onRead);
    return () => source.close();
  }, [activeThread?.id, creatingNew, scrollBottom]);

  function emitTyping(next: boolean) {
    if (!activeThread || creatingNew || isTypingRef.current === next) return;
    isTypingRef.current = next;
    void fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread.id, isTyping: next }),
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

  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed && !attachmentUrl) return;
    setSending(true);
    setError(null);
    emitTyping(false);

    try {
      if (creatingNew || !activeThread) {
        const res = await fetch("/api/chat/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitorName: memberName,
            department,
            subject: subject.trim() || undefined,
            body: trimmed,
            attachmentUrl,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          thread?: SerializedChatThread;
          messages?: SerializedChatMessage[];
          error?: string;
        };
        if (!res.ok || !data.ok || !data.thread) {
          setError(data.error || "Could not start chat.");
          return;
        }
        setActiveThread(data.thread);
        setThreads((prev) => [data.thread!, ...prev]);
        setMessages(data.messages ?? []);
        setCreatingNew(false);
        setDraft("");
        setSubject("");
        setAttachmentUrl(null);
        scrollBottom();
        return;
      }

      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId: activeThread.id,
          body: trimmed,
          attachmentUrl,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: SerializedChatMessage;
        thread?: SerializedChatThread;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.message) {
        setError(data.error || "Could not send message.");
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
      setError("Network error. Please retry.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-220px)] lg:min-h-[560px] lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Left Conversation List */}
      <Card className="flex flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <strong className="text-sm font-semibold">Conversations ({threads.length})</strong>
          <button
            className="inline-flex !h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#0C2E28] !px-2.5 !text-xs !font-semibold !text-white hover:bg-[#13423A]"
            onClick={() => {
              setCreatingNew(true);
              setActiveThread(null);
              setMessages([]);
              setError(null);
            }}
            style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
            type="button"
          >
            <MessageSquarePlus className="size-3.5" />
            New
          </button>
        </div>

        <div className="max-h-72 flex-1 divide-y divide-border overflow-y-auto lg:max-h-none">
          {threads.length === 0 ? (
            <div className="p-5 text-center text-xs text-muted-foreground">
              No conversations yet. Start a live chat with our team!
            </div>
          ) : (
            threads.map((t) => {
              const selected = !creatingNew && activeThread?.id === t.id;
              return (
                <button
                  className={cn(
                    "w-full cursor-pointer px-4 py-3 text-left transition",
                    selected ? "bg-emerald-50/70 dark:bg-emerald-950/30" : "hover:bg-muted/50",
                  )}
                  key={t.id}
                  onClick={() => void selectThread(t.id)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[11px] font-semibold text-foreground">
                      {t.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {t.customerUnreadCount > 0 ? (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D9488] px-1 text-[10px] font-bold text-white">
                          {t.customerUnreadCount}
                        </span>
                      ) : null}
                      <Badge className="text-[10px]" variant="outline">
                        {t.status}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {t.lastMessagePreview || t.department}
                  </p>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground/80">
                    {formatShortTime(t.lastMessageAt)}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </Card>

      {/* Right Chat Thread */}
      <Card className="flex min-h-[480px] flex-col overflow-hidden p-0">
        <div className="flex shrink-0 items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
          <div>
            <strong className="block text-sm font-semibold text-foreground">
              {creatingNew || !activeThread
                ? "Start a new live chat"
                : `${activeThread.code} · ${activeThread.department}`}
            </strong>
            <span className="block text-xs text-muted-foreground">
              {creatingNew || !activeThread
                ? "Connected directly to Holy Life support & clinical coordinators."
                : activeThread.assignedStaffName
                  ? `Assigned to ${activeThread.assignedStaffName}`
                  : "Waiting for an agent"}
            </span>
          </div>
          {!creatingNew && activeThread ? (
            <Badge variant="outline">{activeThread.status}</Badge>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F7F5EF] p-4 dark:bg-slate-900">
          {creatingNew || !activeThread ? (
            <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-[#E3DFD4] bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold">Department</span>
                <div className="flex flex-wrap gap-1.5">
                  {CHAT_DEPARTMENTS.map((dept) => {
                    const selected = department === dept.key;
                    return (
                      <button
                        className={cn(
                          "cursor-pointer rounded-full border !px-3 !py-1 !text-xs !font-semibold transition",
                          selected
                            ? "border-[#0C2E28] bg-[#0C2E28] !text-white"
                            : "border-border bg-background !text-foreground hover:bg-muted",
                        )}
                        key={dept.key}
                        onClick={() => setDepartment(dept.key)}
                        style={selected ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                        type="button"
                      >
                        {dept.en}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-semibold">Subject (optional)</span>
                <input
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  maxLength={120}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Question about my appointment or order"
                  value={subject}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => {
                if (msg.senderType === "SYSTEM") {
                  return (
                    <div className="text-center" key={msg.id}>
                      <span className="inline-block rounded-full border border-[#E3DFD4] bg-white px-3 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {msg.body}
                      </span>
                    </div>
                  );
                }
                const isMine = msg.senderType === "CUSTOMER" || msg.senderType === "GUEST";
                return (
                  <div
                    className={cn("flex flex-col", isMine ? "items-end" : "items-start")}
                    key={msg.id}
                  >
                    <span className="mb-0.5 px-1 text-[10.5px] font-medium text-muted-foreground">
                      {isMine ? "You" : msg.senderName}
                    </span>
                    <div
                      className={cn(
                        "max-w-[78%] space-y-1.5 rounded-2xl px-4 py-2.5 text-sm shadow-2xs",
                        isMine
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
                      {msg.body ? <p className="whitespace-pre-wrap break-words">{msg.body}</p> : null}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-muted-foreground">
                      <span>{formatShortTime(msg.createdAt)}</span>
                      {isMine ? (
                        msg.readByStaffAt ? (
                          <CheckCheck className="size-3 text-[#0D9488]" />
                        ) : (
                          <Check className="size-3" />
                        )
                      ) : null}
                    </div>
                  </div>
                );
              })}
              {staffTyping ? (
                <div className="text-xs font-medium text-[#0D9488]">Support is typing...</div>
              ) : null}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border bg-card p-3">
          {error ? (
            <p className="mb-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
              {error}
            </p>
          ) : null}
          {activeThread?.status === "CLOSED" && !creatingNew ? (
            <p className="text-center text-xs text-muted-foreground">
              This conversation is closed. Click <strong>New</strong> to start another chat.
            </p>
          ) : (
            <div className="space-y-2">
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
                    emitTyping(Boolean(e.target.value.trim()));
                    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                    typingTimerRef.current = setTimeout(() => emitTyping(false), 1800);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder="Write your message..."
                  rows={1}
                  value={draft}
                />
                <button
                  className="inline-flex !h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0D9488] !px-4 !text-xs !font-semibold !text-white hover:bg-[#0B7E74] disabled:opacity-50"
                  disabled={sending || (!draft.trim() && !attachmentUrl)}
                  onClick={() => void handleSend()}
                  style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  type="button"
                >
                  {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Send
                </button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
