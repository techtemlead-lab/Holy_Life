"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Lock,
  MessageSquare,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import {
  VIDEO_EFFECT_PRESETS,
  VIDEO_QUALITY_OPTIONS,
  type VideoEffectId,
  type VideoQualityPreset,
} from "@/lib/consultation/video-effects";
import { cn } from "@/lib/utils";

export const CALL_REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "👏", "🙏"] as const;

export type FloatingReaction = {
  id: string;
  emoji: string;
  senderName: string;
  offsetX: number;
};

export type CallChatMessage = {
  id: string;
  text: string;
  senderName: string;
  senderRole: "doctor" | "patient";
  isSelf: boolean;
  sentAt: string;
};

export type DrawerTab = "chat" | "effects" | "settings";

function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[words.length - 1]![0] ?? ""}`.toUpperCase();
}

const WAVE_BAR_COLORS = [
  "bg-[#00a884]",
  "bg-emerald-300",
  "bg-teal-300",
  "bg-sky-300",
  "bg-[#25d366]",
];

export function AudioWaveformAvatar({
  name,
  audioLevel,
  isSpeaking,
  muted,
  size = "lg",
}: {
  name: string;
  audioLevel: number;
  isSpeaking: boolean;
  muted?: boolean;
  size?: "sm" | "lg";
}) {
  const clamped = Math.max(0, Math.min(100, audioLevel));
  const bars = [0.55, 0.9, 1.0, 0.85, 0.5];
  const isSmall = size === "sm";

  return (
    <div className="relative flex flex-col items-center justify-center gap-2">
      <div
        className={cn(
          "relative flex items-center justify-center rounded-full bg-gradient-to-br from-[#1f4e46] to-[#0d2b26] font-bold text-white shadow-xl transition-all duration-150",
          isSmall ? "h-12 w-12 text-sm" : "h-24 w-24 text-2xl",
          isSpeaking
            ? "ring-4 ring-[#00a884]/80 shadow-[0_0_28px_rgba(0,168,132,0.55)]"
            : "ring-1 ring-white/15",
        )}
      >
        {isSpeaking ? (
          <span className="absolute inset-0 animate-ping rounded-full bg-[#00a884]/25" />
        ) : null}
        <span className="relative z-10">{initialsFor(name)}</span>
      </div>

      {!muted ? (
        <div
          aria-label={isSpeaking ? `${name} is speaking` : undefined}
          className={cn("flex items-end justify-center gap-1", isSmall ? "h-3.5" : "h-5")}
        >
          {bars.map((weight, idx) => {
            const dynamicPct = isSpeaking
              ? Math.min(100, Math.max(24, Math.round(clamped * weight + (idx % 2) * 14)))
              : 18;
            return (
              <span
                className={cn(
                  "rounded-full transition-all duration-100",
                  isSmall ? "w-1" : "w-1.5",
                  isSpeaking ? WAVE_BAR_COLORS[idx % WAVE_BAR_COLORS.length] : "bg-white/25",
                )}
                key={idx}
                style={{ height: `${dynamicPct}%` }}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function FloatingReactionsOverlay({
  reactions,
}: {
  reactions: FloatingReaction[];
}) {
  if (reactions.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {reactions.map((item) => (
        <div
          className="absolute bottom-20 flex flex-col items-center gap-1"
          key={item.id}
          style={{
            left: `${item.offsetX}%`,
            animation: "hl-reaction-float 2.6s ease-out forwards",
          }}
        >
          <span className="text-4xl drop-shadow-lg">{item.emoji}</span>
          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
            {item.senderName}
          </span>
        </div>
      ))}
    </div>
  );
}

type CallSideDrawerProps = {
  open: boolean;
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  messages: CallChatMessage[];
  onSendMessage: (text: string) => void;
  activeEffect: VideoEffectId;
  onSelectEffect: (effect: VideoEffectId) => void;
  videoQuality: VideoQualityPreset;
  onQualityChange: (preset: VideoQualityPreset) => void;
  noiseSuppression: boolean;
  onNoiseSuppressionChange: (enabled: boolean) => void;
  role: "doctor" | "patient";
  waitingRoomEnabled: boolean;
  onToggleWaitingRoom: (enabled: boolean) => void;
  audioDevices: MediaDeviceInfo[];
  videoDevices: MediaDeviceInfo[];
  selectedAudioDeviceId: string;
  selectedVideoDeviceId: string;
  onSelectAudioDevice: (id: string) => void;
  onSelectVideoDevice: (id: string) => void;
  appointmentCode: string;
  onCopyCallLink: () => void;
  copiedCallLink: boolean;
};

export function CallSideDrawer({
  open,
  activeTab,
  onTabChange,
  onClose,
  messages,
  onSendMessage,
  activeEffect,
  onSelectEffect,
  videoQuality,
  onQualityChange,
  noiseSuppression,
  onNoiseSuppressionChange,
  role,
  waitingRoomEnabled,
  onToggleWaitingRoom,
  audioDevices,
  videoDevices,
  selectedAudioDeviceId,
  selectedVideoDeviceId,
  onSelectAudioDevice,
  onSelectVideoDevice,
  appointmentCode,
  onCopyCallLink,
  copiedCallLink,
}: CallSideDrawerProps) {
  const [draft, setDraft] = useState("");

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft("");
  };

  return (
    <aside className="absolute inset-y-0 right-0 z-40 flex w-full max-w-[340px] flex-col border-l border-white/10 bg-[#111b21]/95 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-1 rounded-xl bg-[#202c33] p-1">
          <button
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              activeTab === "chat"
                ? "bg-[#00a884] text-[#0b141a]"
                : "text-zinc-300 hover:text-white",
            )}
            onClick={() => onTabChange("chat")}
            type="button"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat</span>
          </button>
          <button
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              activeTab === "effects"
                ? "bg-[#00a884] text-[#0b141a]"
                : "text-zinc-300 hover:text-white",
            )}
            onClick={() => onTabChange("effects")}
            type="button"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Effects</span>
          </button>
          <button
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              activeTab === "settings"
                ? "bg-[#00a884] text-[#0b141a]"
                : "text-zinc-300 hover:text-white",
            )}
            onClick={() => onTabChange("settings")}
            type="button"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>Settings</span>
          </button>
        </div>

        <button
          aria-label="Close panel"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {activeTab === "chat" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mx-3 mt-3 flex items-center gap-2 rounded-lg border border-[#00a884]/25 bg-[#00a884]/10 px-3 py-2 text-[11px] text-emerald-100">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#00a884]" />
            <span>Messages stay private inside this active consultation session.</span>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                No messages yet. Send quick notes, report links, or instructions here.
              </p>
            ) : (
              messages.map((msg) => (
                <div
                  className={cn(
                    "flex flex-col",
                    msg.isSelf ? "items-end" : "items-start",
                  )}
                  key={msg.id}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow",
                      msg.isSelf
                        ? "rounded-br-sm bg-[#005c4b] text-white"
                        : "rounded-bl-sm bg-[#202c33] text-zinc-100",
                    )}
                  >
                    <p className="mb-0.5 text-[10px] font-semibold opacity-75">
                      {msg.isSelf ? "You" : msg.senderName}
                    </p>
                    <p className="break-words">{msg.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <form
            className="flex items-center gap-2 border-t border-white/10 p-3"
            onSubmit={handleSubmit}
          >
            <input
              className="h-10 min-w-0 flex-1 rounded-full border border-white/10 bg-[#202c33] px-4 text-xs text-white placeholder:text-zinc-400 focus:border-[#00a884] focus:outline-none"
              maxLength={500}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Type a message..."
              value={draft}
            />
            <button
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-[#0b141a] transition hover:bg-[#06cf9c]"
              type="submit"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : null}

      {activeTab === "effects" ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Filters, backgrounds &amp; fun effects
            </h3>
            <p className="text-[11px] text-zinc-400">
              Applied live to your camera feed and sent directly to the other participant.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {VIDEO_EFFECT_PRESETS.map((preset) => {
              const selected = activeEffect === preset.id;
              return (
                <button
                  className={cn(
                    "group flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition",
                    selected
                      ? "border-[#00a884] bg-[#00a884]/15 text-white ring-1 ring-[#00a884]"
                      : "border-white/10 bg-[#202c33] text-zinc-200 hover:border-white/25",
                  )}
                  key={preset.id}
                  onClick={() => onSelectEffect(preset.id)}
                  type="button"
                >
                  <span
                    className={cn(
                      "flex h-11 w-full items-center justify-center rounded-lg bg-gradient-to-br text-xl",
                      preset.swatch,
                    )}
                  >
                    {preset.emoji}
                  </span>
                  <span className="text-[11px] font-medium leading-tight">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {activeTab === "settings" ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* QuickHD Video Quality */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#202c33]/70 p-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">QuickHD Video Quality</span>
              <span className="rounded bg-[#00a884]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#00a884]">
                {VIDEO_QUALITY_OPTIONS[videoQuality].badge}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.keys(VIDEO_QUALITY_OPTIONS) as VideoQualityPreset[]).map((preset) => (
                <button
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[11px] transition",
                    videoQuality === preset
                      ? "border-[#00a884] bg-[#00a884]/15 font-semibold text-white"
                      : "border-white/10 bg-[#111b21] text-zinc-300 hover:border-white/25",
                  )}
                  key={preset}
                  onClick={() => onQualityChange(preset)}
                  type="button"
                >
                  <span>{VIDEO_QUALITY_OPTIONS[preset].label}</span>
                  {videoQuality === preset ? <Check className="h-3.5 w-3.5 text-[#00a884]" /> : null}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Processing */}
          <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#202c33]/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-white">Noise Suppression</p>
                <p className="text-[11px] text-zinc-400">Reduces background fan &amp; room noise.</p>
              </div>
              <button
                aria-pressed={noiseSuppression}
                className={cn(
                  "h-7 w-12 shrink-0 rounded-full p-0.5 transition",
                  noiseSuppression ? "bg-[#00a884]" : "bg-zinc-600",
                )}
                onClick={() => onNoiseSuppressionChange(!noiseSuppression)}
                type="button"
              >
                <span
                  className={cn(
                    "block h-6 w-6 rounded-full bg-white shadow transition-transform",
                    noiseSuppression ? "translate-x-5" : "translate-x-0",
                  )}
                />
              </button>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#111b21] px-2.5 py-2 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-[#00a884]" />
                <span>Opus HD Voice (FEC + DTX)</span>
              </span>
              <span className="font-semibold text-[#00a884]">Active</span>
            </div>
          </div>

          {/* Waiting Room Toggle (Doctor Only) */}
          {role === "doctor" ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#202c33]/70 p-3">
              <div>
                <p className="font-semibold text-white">Waiting Room</p>
                <p className="text-[11px] text-zinc-400">Require approval before patient joins.</p>
              </div>
              <button
                aria-pressed={waitingRoomEnabled}
                className={cn(
                  "h-7 w-12 shrink-0 rounded-full p-0.5 transition",
                  waitingRoomEnabled ? "bg-[#00a884]" : "bg-zinc-600",
                )}
                onClick={() => onToggleWaitingRoom(!waitingRoomEnabled)}
                type="button"
              >
                <span
                  className={cn(
                    "block h-6 w-6 rounded-full bg-white shadow transition-transform",
                    waitingRoomEnabled ? "translate-x-5" : "translate-x-0",
                  )}
                />
              </button>
            </div>
          ) : null}

          {/* Call Link & Device Transfer */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#202c33]/70 p-3">
            <p className="font-semibold text-white">Call Link &amp; Switch Device</p>
            <p className="text-[11px] text-zinc-400">
              Open this link on your mobile or desktop browser to transfer the live call seamlessly.
            </p>
            <button
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#00a884]/40 bg-[#00a884]/15 text-[11px] font-semibold text-emerald-100 transition hover:bg-[#00a884]/25"
              onClick={onCopyCallLink}
              type="button"
            >
              {copiedCallLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedCallLink ? "Link copied!" : "Copy call / transfer link"}</span>
            </button>
          </div>

          {/* Device selectors */}
          {audioDevices.some((d) => d.label) || videoDevices.some((d) => d.label) ? (
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#202c33]/70 p-3">
              {audioDevices.some((d) => d.label) ? (
                <label className="block space-y-1 text-[11px] text-zinc-300">
                  <span>Microphone</span>
                  <select
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#111b21] px-2 text-xs text-white focus:border-[#00a884] focus:outline-none"
                    onChange={(event) => onSelectAudioDevice(event.target.value)}
                    value={selectedAudioDeviceId}
                  >
                    {audioDevices.map((device, idx) => (
                      <option key={device.deviceId || `mic-${idx}`} value={device.deviceId}>
                        {device.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {videoDevices.some((d) => d.label) ? (
                <label className="block space-y-1 text-[11px] text-zinc-300">
                  <span>Camera</span>
                  <select
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#111b21] px-2 text-xs text-white focus:border-[#00a884] focus:outline-none"
                    onChange={(event) => onSelectVideoDevice(event.target.value)}
                    value={selectedVideoDeviceId}
                  >
                    {videoDevices.map((device, idx) => (
                      <option key={device.deviceId || `cam-${idx}`} value={device.deviceId}>
                        {device.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}

          {/* E2EE badge */}
          <div className="flex items-start gap-2 rounded-xl border border-[#00a884]/30 bg-[#00a884]/10 p-3 text-[11px] text-emerald-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00a884]" />
            <div>
              <p className="font-semibold text-white">End-to-end encrypted (DTLS-SRTP)</p>
              <p className="mt-0.5 text-emerald-100/75">
                Room key fingerprint: <code className="font-mono">{appointmentCode}</code>
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
