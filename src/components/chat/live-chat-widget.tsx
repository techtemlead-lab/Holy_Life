/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  ImagePlus,
  Loader2,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import {
  CHAT_DEPARTMENTS,
  type ChatDepartmentKey,
  type ChatSseEvent,
  type SerializedChatMessage,
  type SerializedChatThread,
} from "@/lib/chat/types";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-BD", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function LiveChatWidget({
  locale,
  brandName,
  user,
}: {
  locale: Locale;
  brandName: string;
  user?: { name: string; email?: string | null; phone?: string | null } | null;
}) {
  const isBn = locale === "bn";
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeThread, setActiveThread] = useState<SerializedChatThread | null>(null);
  const [messages, setMessages] = useState<SerializedChatMessage[]>([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [staffTyping, setStaffTyping] = useState(false);

  // Start form
  const [visitorName, setVisitorName] = useState(user?.name ?? "");
  const [visitorPhone, setVisitorPhone] = useState(user?.phone ?? "");
  const [department, setDepartment] = useState<ChatDepartmentKey>("GENERAL");
  const [draft, setDraft] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 60);
  }, []);

  // Background check once on mount for existing session & unread badge
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/chat/session", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          ok?: boolean;
          activeThread?: SerializedChatThread | null;
          messages?: SerializedChatMessage[];
          unreadTotal?: number;
        };
        if (cancelled) return;
        setActiveThread(data.activeThread ?? null);
        setMessages(data.messages ?? []);
        setUnreadTotal(data.unreadTotal ?? 0);
        scrollToBottom();
      } catch {
        // ignore initial offline error
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [scrollToBottom]);

  // Mark read when opening active thread
  useEffect(() => {
    if (!open || !activeThread) return;
    if (activeThread.customerUnreadCount > 0 || unreadTotal > 0) {
      void fetch("/api/chat/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: activeThread.id }),
      })
        .then(() => {
          setUnreadTotal(0);
          setActiveThread((prev) => (prev ? { ...prev, customerUnreadCount: 0 } : prev));
        })
        .catch(() => undefined);
    }
  }, [open, activeThread, unreadTotal]);

  // Real-time SSE connection for active thread
  useEffect(() => {
    if (!activeThread?.id) return;
    const source = new EventSource(
      `/api/chat/stream?threadId=${encodeURIComponent(activeThread.id)}`,
    );

    const handleMessage = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "message" }>;
        setMessages((prev) => {
          if (prev.some((m) => m.id === evt.message.id)) return prev;
          return [...prev, evt.message];
        });
        if (evt.thread) {
          setActiveThread(evt.thread);
        }
        if (evt.message.senderType === "STAFF") {
          setStaffTyping(false);
          if (open) {
            void fetch("/api/chat/read", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ threadId: activeThread.id }),
            }).catch(() => undefined);
          } else {
            setUnreadTotal((prev) => prev + 1);
          }
        }
        scrollToBottom();
      } catch {
        // ignore parse errors
      }
    };

    const handleStatus = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "status" }>;
        setActiveThread(evt.thread);
      } catch {
        // ignore
      }
    };

    const handleTyping = (raw: MessageEvent) => {
      try {
        const evt = JSON.parse(raw.data) as Extract<ChatSseEvent, { type: "typing" }>;
        if (evt.by === "staff") {
          setStaffTyping(evt.isTyping);
        }
      } catch {
        // ignore
      }
    };

    const handleRead = (raw: MessageEvent) => {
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

    source.addEventListener("message", handleMessage);
    source.addEventListener("status", handleStatus);
    source.addEventListener("typing", handleTyping);
    source.addEventListener("read", handleRead);

    return () => {
      source.close();
    };
  }, [activeThread?.id, open, scrollToBottom]);

  function emitTyping(next: boolean) {
    if (!activeThread || isTypingRef.current === next) return;
    isTypingRef.current = next;
    void fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread.id, isTyping: next }),
    }).catch(() => undefined);
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (!activeThread) return;
    emitTyping(Boolean(value.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => emitTyping(false), 1800);
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !data.ok || !data.url) {
        setError(data.error || (isBn ? "ছবি আপলোড হয়নি।" : "Could not upload image."));
        return;
      }
      setAttachmentUrl(data.url);
    } catch {
      setError(isBn ? "নেটওয়ার্ক সমস্যা।" : "Network error during upload.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleStartOrSend() {
    const trimmed = draft.trim();
    if (!trimmed && !attachmentUrl) return;
    setError(null);
    setSending(true);
    emitTyping(false);

    try {
      if (!activeThread || activeThread.status === "CLOSED") {
        const finalName = (user?.name || visitorName).trim();
        if (finalName.length < 2) {
          setError(
            isBn
              ? "চ্যাট শুরু করতে আগে আপনার নাম লিখুন।"
              : "Please enter your name first to start chatting.",
          );
          nameInputRef.current?.focus();
          setSending(false);
          return;
        }
        const res = await fetch("/api/chat/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitorName: finalName,
            visitorPhone: visitorPhone.trim() || undefined,
            department,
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
          setError(data.error || (isBn ? "চ্যাট শুরু করা যায়নি।" : "Could not start chat."));
          return;
        }
        setActiveThread(data.thread);
        setMessages(data.messages ?? []);
        setDraft("");
        setAttachmentUrl(null);
        scrollToBottom();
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
        setError(data.error || (isBn ? "মেসেজ পাঠানো যায়নি।" : "Could not send message."));
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!],
      );
      if (data.thread) setActiveThread(data.thread);
      setDraft("");
      setAttachmentUrl(null);
      scrollToBottom();
    } catch {
      setError(isBn ? "নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন।" : "Network error. Please retry.");
    } finally {
      setSending(false);
    }
  }

  function handleStartNewChat() {
    setActiveThread(null);
    setMessages([]);
    setDraft("");
    setAttachmentUrl(null);
    setError(null);
  }

  if (!open) {
    return (
      <div className="fixed bottom-5 right-5 z-50">
        <button
          aria-label={isBn ? "লাইভ চ্যাট খুলুন" : "Open live chat"}
          className="inline-flex !h-12 cursor-pointer items-center gap-2.5 rounded-full border border-emerald-400/30 bg-[#0C2E28] !px-5 !text-xs !font-semibold !text-white shadow-xl transition hover:scale-[1.03] hover:bg-[#13423A]"
          onClick={() => {
            setOpen(true);
            scrollToBottom();
          }}
          style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
          type="button"
        >
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
          </span>
          <MessageCircle className="size-4 !text-white" />
          <span>{isBn ? "লাইভ চ্যাট" : "Live Chat"}</span>
          {unreadTotal > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
              {unreadTotal > 9 ? "9+" : unreadTotal}
            </span>
          ) : null}
        </button>
      </div>
    );
  }

  const showStartForm = !activeThread;
  const isClosed = activeThread?.status === "CLOSED";

  return (
    <div
      aria-label={isBn ? "লাইভ চ্যাট উইন্ডো" : "Live chat window"}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[550px] sm:w-[385px] sm:rounded-2xl sm:border sm:border-slate-200 dark:bg-slate-950 sm:dark:border-slate-800"
      role="dialog"
    >
      {/* Header */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white"
        style={{ backgroundColor: "#0C2E28" }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full bg-emerald-400" />
            <strong className="truncate text-sm font-semibold text-white">
              {brandName} {isBn ? "লাইভ চ্যাট" : "Live Support"}
            </strong>
          </div>
          <span className="block truncate text-[11px] text-teal-100/85">
            {activeThread
              ? `${activeThread.code} · ${activeThread.status}`
              : isBn
                ? "আমরা এখন অনলাইনে আছি"
                : "We typically reply in real time"}
          </span>
        </div>

        <button
          aria-label={isBn ? "চ্যাট বন্ধ করুন" : "Close live chat"}
          className="inline-flex !size-8 cursor-pointer items-center justify-center rounded-full bg-white/15 !text-white transition hover:bg-white/25"
          onClick={() => setOpen(false)}
          style={{ color: "#ffffff" }}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto bg-[#F7F5EF] p-3.5 dark:bg-slate-900">
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            <Loader2 className="mr-2 size-4 animate-spin" />
            {isBn ? "লোড হচ্ছে..." : "Connecting..."}
          </div>
        ) : showStartForm ? (
          <div className="space-y-3 rounded-xl border border-[#E3DFD4] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-950">
            <div>
              <strong className="block text-sm font-semibold text-slate-900 dark:text-white">
                {isBn ? "কথা শুরু করুন" : "Start a live conversation"}
              </strong>
              <p className="mt-0.5 text-xs text-slate-500">
                {isBn
                  ? "ডাক্তার বুকিং, অর্ডার, কোর্স বা যেকোনো প্রশ্নে সরাসরি লিখুন।"
                  : "Ask about bookings, orders, courses, or prescriptions."}
              </p>
            </div>

            {!user ? (
              <div className="grid grid-cols-1 gap-2.5">
                <label className="space-y-1">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    {isBn ? "আপনার নাম (আবশ্যক)" : "Your name (required)"}
                  </span>
                  <input
                    autoComplete="name"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#0D9488] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    maxLength={80}
                    onChange={(e) => {
                      setVisitorName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={isBn ? "যেমন: রাফি আহমেদ" : "e.g., Rafi Ahmed"}
                    ref={nameInputRef}
                    required
                    value={visitorName}
                  />
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#0D9488] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  inputMode="tel"
                  maxLength={20}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                  placeholder={isBn ? "মোবাইল নম্বর (ঐচ্ছিক)" : "Phone number (optional)"}
                  value={visitorPhone}
                />
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                {isBn ? `লগইনকৃত: ${user.name}` : `Signed in as ${user.name}`}
              </div>
            )}

            <div className="space-y-1.5">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                {isBn ? "বিষয় নির্বাচন করুন" : "Topic"}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CHAT_DEPARTMENTS.map((dept) => {
                  const selected = department === dept.key;
                  return (
                    <button
                      className={cn(
                        "cursor-pointer rounded-full border !px-2.5 !py-1 !text-[11px] !font-semibold transition",
                        selected
                          ? "border-[#0C2E28] bg-[#0C2E28] !text-white"
                          : "border-slate-200 bg-white !text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:!text-slate-200",
                      )}
                      key={dept.key}
                      onClick={() => setDepartment(dept.key)}
                      style={selected ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                      type="button"
                    >
                      {isBn ? dept.bn : dept.en}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((msg) => {
              if (msg.senderType === "SYSTEM") {
                return (
                  <div className="py-1 text-center" key={msg.id}>
                    <span className="inline-block rounded-full border border-[#E3DFD4] bg-white px-3 py-1 text-[10.5px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
                  <span className="mb-0.5 px-1 text-[10px] font-medium text-slate-500">
                    {isMine ? (isBn ? "আপনি" : "You") : msg.senderName}
                  </span>
                  <div
                    className={cn(
                      "max-w-[85%] space-y-1.5 rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs",
                      isMine
                        ? "rounded-br-sm bg-[#0C2E28] text-white"
                        : "rounded-bl-sm border border-[#E3DFD4] bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white",
                    )}
                  >
                    {msg.attachmentUrl ? (
                      <a href={msg.attachmentUrl} rel="noreferrer" target="_blank">
                        <img
                          alt="Attachment"
                          className="max-h-44 w-auto rounded-lg object-cover"
                          src={msg.attachmentUrl}
                        />
                      </a>
                    ) : null}
                    {msg.body ? <p className="whitespace-pre-wrap break-words">{msg.body}</p> : null}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 px-1 text-[9.5px] text-slate-400">
                    <span>{formatTime(msg.createdAt)}</span>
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
              <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[#0D9488]">
                <span className="size-1.5 animate-bounce rounded-full bg-[#0D9488]" />
                <span>{isBn ? "সাপোর্ট লিখছেন..." : "Support is typing..."}</span>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Footer / Composer */}
      <div className="shrink-0 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
        {error ? (
          <p className="mb-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        {isClosed ? (
          <button
            className="inline-flex !h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-[#0C2E28] !text-xs !font-semibold !text-white transition hover:bg-[#13423A]"
            onClick={handleStartNewChat}
            style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
            type="button"
          >
            {isBn ? "নতুন চ্যাট শুরু করুন" : "Start a new conversation"}
          </button>
        ) : (
          <div className="space-y-2">
            {attachmentUrl ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                <img alt="Pending" className="size-9 rounded object-cover" src={attachmentUrl} />
                <button
                  className="inline-flex !size-5 cursor-pointer items-center justify-center rounded-full bg-slate-200 !text-slate-700"
                  onClick={() => setAttachmentUrl(null)}
                  type="button"
                >
                  <X className="size-3" />
                </button>
              </div>
            ) : null}

            <div className="flex items-end gap-1.5">
              <input
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                ref={fileInputRef}
                type="file"
              />
              <button
                aria-label={isBn ? "ছবি যুক্ত করুন" : "Attach image"}
                className="inline-flex !size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 !text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:!text-slate-300"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
              </button>

              <textarea
                className="max-h-24 min-h-[36px] flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0D9488] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleStartOrSend();
                  }
                }}
                placeholder={isBn ? "আপনার মেসেজ লিখুন..." : "Type a message..."}
                rows={1}
                value={draft}
              />

              <button
                aria-label={isBn ? "পাঠান" : "Send"}
                className="inline-flex !size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#0D9488] !text-white transition hover:bg-[#0B7E74] disabled:opacity-50"
                disabled={sending || (!draft.trim() && !attachmentUrl)}
                onClick={() => void handleStartOrSend()}
                style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                type="button"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
