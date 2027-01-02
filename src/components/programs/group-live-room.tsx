"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Pin,
  Radio,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  UserX,
  Users,
  Video,
  VideoOff,
  VolumeX,
  X,
} from "lucide-react";
import { buildRtcConfiguration } from "@/lib/consultation/ice-config";
import type {
  GroupCallMediaState,
  GroupCallPeerInfo,
  GroupCallRole,
  GroupCallSignalEvent,
} from "@/lib/programs/group-call-realtime";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

type ChatEntry = {
  id: string;
  senderName: string;
  senderRole: GroupCallRole;
  text: string;
  sentAt: string;
  isSelf?: boolean;
};

type HealthTipEntry = {
  id: string;
  authorName: string;
  category: string;
  text: string;
  sentAt: string;
};

const ADVICE_CATEGORIES = [
  "Diet & Nutrition",
  "Exercise",
  "Lifestyle",
  "Medicine Safety",
  "Follow-up",
] as const;

type ReactionBubble = {
  id: string;
  emoji: string;
  senderName: string;
};

type LiveRoomSessionMeta = {
  id: string;
  programId: string;
  programName: string;
  programSlug: string;
  title: string;
  description: string | null;
  hostName: string;
  provider: "BUILTIN_GROUP" | "ZOOM" | "GOOGLE_MEET" | "OTHER";
  roomCode: string;
  meetingUrl: string | null;
  recordingUrl: string | null;
  status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
  maxParticipants: number;
  scheduledAtIso: string;
  durationMinutes: number;
};

const QUICK_REACTIONS = ["👍", "👏", "❤️", "🔥", "✋", "😊"];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "HL";
}

function VideoTile({
  name,
  role,
  stream,
  media,
  isSelf,
  isPinned,
  onTogglePin,
  compact = false,
}: {
  name: string;
  role: GroupCallRole;
  stream: MediaStream | null;
  media: GroupCallMediaState;
  isSelf?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => {});
    }
  }, [stream]);

  const showVideo = Boolean(stream && (media.videoEnabled || media.screenSharing) && stream.getVideoTracks().length > 0);

  return (
    <div
      className={cn(
        "group relative flex min-h-[160px] flex-col items-center justify-center overflow-hidden rounded-2xl border bg-slate-900/95 transition-all",
        media.handRaised
          ? "border-amber-400/90 ring-2 ring-amber-400/30"
          : role === "host"
            ? "border-emerald-500/60"
            : "border-white/10",
        isPinned ? "ring-2 ring-emerald-400/60" : "",
        compact ? "min-h-[120px]" : "h-full min-h-[200px]",
      )}
    >
      <video
        autoPlay
        className={cn(
          "h-full w-full object-cover",
          isSelf && !media.screenSharing ? "scale-x-[-1]" : "",
          showVideo ? "opacity-100" : "opacity-0",
        )}
        muted={Boolean(isSelf)}
        playsInline
        ref={videoRef}
      />

      {!showVideo ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950/70">
          <span className="flex size-16 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xl font-bold text-white shadow-inner">
            {initials(name)}
          </span>
          <span className="text-xs font-medium text-slate-300">
            {media.videoEnabled ? "Connecting video…" : "Camera off"}
          </span>
        </div>
      ) : null}

      {/* Top badges */}
      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
        {role === "host" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs backdrop-blur-xs">
            <ShieldCheck className="size-3" />
            Host
          </span>
        ) : null}
        {media.screenSharing ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <MonitorUp className="size-3" />
            Presenting
          </span>
        ) : null}
        {media.handRaised ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-xs">
            <Hand className="size-3" />
            Hand raised
          </span>
        ) : null}
      </div>

      {/* Pin button */}
      {onTogglePin ? (
        <button
          aria-label={isPinned ? "Unpin participant" : "Pin participant"}
          className="absolute right-3 top-3 inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-black/50 text-white opacity-0 backdrop-blur-xs transition hover:bg-black/75 group-hover:opacity-100"
          onClick={onTogglePin}
          type="button"
        >
          <Pin className={cn("size-3.5", isPinned ? "text-emerald-400" : "")} />
        </button>
      ) : null}

      {/* Bottom name bar */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pb-2.5 pt-8">
        <span className="truncate text-xs font-semibold text-white">
          {name}
          {isSelf ? " (You)" : ""}
        </span>
        <span
          className={cn(
            "inline-flex size-6 shrink-0 items-center justify-center rounded-full",
            media.audioEnabled ? "bg-emerald-600/80 text-white" : "bg-rose-600/90 text-white",
          )}
        >
          {media.audioEnabled ? <Mic className="size-3" /> : <MicOff className="size-3" />}
        </span>
      </div>
    </div>
  );
}

export function GroupLiveRoom({
  session,
  currentUser,
  role,
  backHref,
}: {
  session: LiveRoomSessionMeta;
  currentUser: { id: string; name: string };
  role: GroupCallRole;
  backHref: string;
}) {
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [sessionEndedMsg, setSessionEndedMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peers, setPeers] = useState<GroupCallPeerInfo[]>([]);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const [sideTab, setSideTab] = useState<"advice" | "chat" | "people" | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [healthTips, setHealthTips] = useState<HealthTipEntry[]>([]);
  const [tipCategory, setTipCategory] = useState<string>(ADVICE_CATEGORIES[0]);
  const [tipInput, setTipInput] = useState("");
  const [showReactions, setShowReactions] = useState(false);
  const [bubbles, setBubbles] = useState<ReactionBubble[]>([]);

  const participantIdRef = useRef<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const mediaStateRef = useRef<GroupCallMediaState>({
    audioEnabled: true,
    videoEnabled: true,
    screenSharing: false,
    handRaised: false,
  });

  useEffect(() => {
    mediaStateRef.current = { audioEnabled, videoEnabled, screenSharing, handRaised };
  }, [audioEnabled, videoEnabled, screenSharing, handRaised]);

  const sendSignal = useCallback(
    async (payload: Record<string, unknown>) => {
      const from = participantIdRef.current;
      if (!from) return;
      await fetch(`/api/programs/live/${encodeURIComponent(session.roomCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, ...payload }),
      }).catch(() => {});
    },
    [session.roomCode],
  );

  const closePeerConnection = useCallback((remoteId: string) => {
    const pc = peerConnectionsRef.current.get(remoteId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      peerConnectionsRef.current.delete(remoteId);
    }
    pendingIceRef.current.delete(remoteId);
    setRemoteStreams((prev) => {
      if (!(remoteId in prev)) return prev;
      const next = { ...prev };
      delete next[remoteId];
      return next;
    });
  }, []);

  const cleanupCall = useCallback(
    (notifyLeave = true) => {
      if (notifyLeave && participantIdRef.current) {
        void sendSignal({ type: "leave" });
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      for (const remoteId of Array.from(peerConnectionsRef.current.keys())) {
        closePeerConnection(remoteId);
      }
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.stop();
        }
        localStreamRef.current = null;
      }
      cameraTrackRef.current = null;
      participantIdRef.current = null;
      setLocalStream(null);
      setPeers([]);
      setRemoteStreams({});
      setScreenSharing(false);
      setJoined(false);
    },
    [closePeerConnection, sendSignal],
  );

  useEffect(() => {
    return () => {
      cleanupCall(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createPeerConnection = useCallback(
    (remoteId: string) => {
      const existing = peerConnectionsRef.current.get(remoteId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(buildRtcConfiguration());
      peerConnectionsRef.current.set(remoteId, pc);

      const stream = localStreamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal({
            type: "ice-candidate",
            to: remoteId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const [inbound] = event.streams;
        if (inbound) {
          setRemoteStreams((prev) => ({ ...prev, [remoteId]: inbound }));
        } else {
          setRemoteStreams((prev) => {
            const current = prev[remoteId] ?? new MediaStream();
            current.addTrack(event.track);
            return { ...prev, [remoteId]: new MediaStream(current.getTracks()) };
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeerConnection(remoteId);
        }
      };

      return pc;
    },
    [closePeerConnection, sendSignal],
  );

  const flushPendingIce = useCallback(async (remoteId: string, pc: RTCPeerConnection) => {
    const queue = pendingIceRef.current.get(remoteId);
    if (!queue?.length) return;
    pendingIceRef.current.delete(remoteId);
    for (const candidate of queue) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
  }, []);

  const initiateOfferTo = useCallback(
    async (remoteId: string) => {
      const pc = createPeerConnection(remoteId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      await sendSignal({ type: "offer", to: remoteId, sdp: offer });
    },
    [createPeerConnection, sendSignal],
  );

  const pushBubble = useCallback((emoji: string, senderName: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setBubbles((prev) => [...prev.slice(-6), { id, emoji, senderName }]);
    setTimeout(() => {
      setBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 3200);
  }, []);

  const handleSignalEvent = useCallback(
    async (event: GroupCallSignalEvent) => {
      if (event.type === "room-joined") {
        participantIdRef.current = event.participantId;
        setPeers(event.peers);
        setJoined(true);
        setJoining(false);
        // Joining peer sends offers to every existing peer immediately.
        for (const existingPeer of event.peers) {
          void initiateOfferTo(existingPeer.participantId).catch(() => {});
        }
        return;
      }

      if (event.type === "room-full") {
        toast.error(event.message);
        cleanupCall(false);
        setJoining(false);
        return;
      }

      if (event.type === "peer-joined") {
        setPeers((prev) => [
          ...prev.filter((p) => p.participantId !== event.peer.participantId),
          event.peer,
        ]);
        toast.info(`${event.peer.name} joined the live class`);
        return;
      }

      if (event.type === "peer-left") {
        setPeers((prev) => prev.filter((p) => p.participantId !== event.participantId));
        closePeerConnection(event.participantId);
        return;
      }

      if (event.type === "offer") {
        const pc = createPeerConnection(event.from);
        await pc.setRemoteDescription(new RTCSessionDescription(event.sdp as RTCSessionDescriptionInit));
        await flushPendingIce(event.from, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal({ type: "answer", to: event.from, sdp: answer });
        return;
      }

      if (event.type === "answer") {
        const pc = peerConnectionsRef.current.get(event.from);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(event.sdp as RTCSessionDescriptionInit));
        await flushPendingIce(event.from, pc);
        return;
      }

      if (event.type === "ice-candidate") {
        const pc = peerConnectionsRef.current.get(event.from);
        const cand = event.candidate as RTCIceCandidateInit;
        if (!pc || !pc.remoteDescription) {
          const list = pendingIceRef.current.get(event.from) ?? [];
          list.push(cand);
          pendingIceRef.current.set(event.from, list);
          return;
        }
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        return;
      }

      if (event.type === "media-updated") {
        setPeers((prev) =>
          prev.map((p) =>
            p.participantId === event.from ? { ...p, media: { ...event.media } } : p,
          ),
        );
        return;
      }

      if (event.type === "hand-updated") {
        setPeers((prev) =>
          prev.map((p) =>
            p.participantId === event.from
              ? { ...p, media: { ...p.media, handRaised: event.handRaised } }
              : p,
          ),
        );
        if (event.handRaised) {
          toast.info(`${event.name} raised their hand ✋`);
        }
        return;
      }

      if (event.type === "chat-message") {
        setMessages((prev) => [
          ...prev.slice(-150),
          {
            id: event.id,
            senderName: event.senderName,
            senderRole: event.senderRole,
            text: event.text,
            sentAt: event.sentAt,
            isSelf: event.from === participantIdRef.current,
          },
        ]);
        return;
      }

      if (event.type === "health-tip") {
        setHealthTips((prev) => [
          {
            id: event.id,
            authorName: event.authorName,
            category: event.category,
            text: event.text,
            sentAt: event.sentAt,
          },
          ...prev.slice(0, 49),
        ]);
        toast.success(`${event.authorName} shared a ${event.category} tip`);
        return;
      }

      if (event.type === "reaction") {
        pushBubble(event.emoji, event.senderName);
        return;
      }

      if (event.type === "host-mute-all") {
        const stream = localStreamRef.current;
        if (stream) {
          for (const track of stream.getAudioTracks()) {
            track.enabled = false;
          }
        }
        setAudioEnabled(false);
        toast.warning(`${event.byName} muted all participants.`);
        return;
      }

      if (event.type === "host-kicked") {
        toast.error(event.message);
        cleanupCall(false);
        setSessionEndedMsg(event.message);
        return;
      }

      if (event.type === "session-ended") {
        toast.info(`Live session ended by ${event.byName}.`);
        cleanupCall(false);
        setSessionEndedMsg(`This live session was ended by ${event.byName}.`);
      }
    },
    [cleanupCall, closePeerConnection, createPeerConnection, flushPendingIce, initiateOfferTo, pushBubble, sendSignal],
  );

  async function joinRoom() {
    setJoining(true);
    setSessionEndedMsg(null);
    try {
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { width: { ideal: 640 }, height: { ideal: 360 } },
        });
      } catch {
        // Allow join in listen-only / audio-only mode if camera or mic is unavailable
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          setVideoEnabled(false);
          toast.warning("Camera unavailable — joining with audio only.");
        } catch {
          setAudioEnabled(false);
          setVideoEnabled(false);
          toast.warning("No camera/mic detected — joining in listen-only mode.");
        }
      }

      if (stream) {
        for (const t of stream.getAudioTracks()) t.enabled = audioEnabled;
        for (const t of stream.getVideoTracks()) t.enabled = videoEnabled;
        cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
        localStreamRef.current = stream;
        setLocalStream(stream);
      }

      const url = `/api/programs/live/${encodeURIComponent(session.roomCode)}/stream?audio=${audioEnabled ? "1" : "0"}&video=${videoEnabled ? "1" : "0"}`;
      const es = new EventSource(url);
      eventSourceRef.current = es;

      es.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as GroupCallSignalEvent;
          void handleSignalEvent(parsed);
        } catch {
          // ignore malformed event
        }
      };

      es.onerror = () => {
        if (!participantIdRef.current) {
          toast.error("Could not connect to the live class room. Please refresh and try again.");
          cleanupCall(false);
          setJoining(false);
        }
      };
    } catch {
      toast.error("Could not join the live class.");
      setJoining(false);
    }
  }

  function toggleAudio() {
    const next = !audioEnabled;
    setAudioEnabled(next);
    const stream = localStreamRef.current;
    if (stream) {
      for (const track of stream.getAudioTracks()) track.enabled = next;
    }
    void sendSignal({ type: "toggle-media", audioEnabled: next });
  }

  function toggleVideo() {
    const next = !videoEnabled;
    setVideoEnabled(next);
    const stream = localStreamRef.current;
    if (stream) {
      for (const track of stream.getVideoTracks()) track.enabled = next;
    }
    void sendSignal({ type: "toggle-media", videoEnabled: next });
  }

  function toggleHand() {
    const next = !handRaised;
    setHandRaised(next);
    void sendSignal({ type: "toggle-media", handRaised: next });
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      const screenTrack = screenTrackRef.current;
      if (screenTrack) {
        screenTrack.stop();
        screenTrackRef.current = null;
      }
      const camTrack = cameraTrackRef.current;
      if (camTrack && localStreamRef.current) {
        const oldTracks = localStreamRef.current.getVideoTracks();
        for (const t of oldTracks) localStreamRef.current.removeTrack(t);
        localStreamRef.current.addTrack(camTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
        for (const pc of peerConnectionsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) await sender.replaceTrack(camTrack).catch(() => {});
        }
      }
      setScreenSharing(false);
      void sendSignal({ type: "toggle-media", screenSharing: false });
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        void toggleScreenShare();
      };
      if (localStreamRef.current) {
        const oldTracks = localStreamRef.current.getVideoTracks();
        for (const t of oldTracks) localStreamRef.current.removeTrack(t);
        localStreamRef.current.addTrack(screenTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        const newStream = new MediaStream([screenTrack]);
        localStreamRef.current = newStream;
        setLocalStream(newStream);
      }
      for (const pc of peerConnectionsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(screenTrack).catch(() => {});
        } else {
          pc.addTrack(screenTrack, localStreamRef.current);
        }
      }
      setScreenSharing(true);
      void sendSignal({ type: "toggle-media", screenSharing: true });
    } catch {
      toast.error("Screen sharing was cancelled or blocked by your browser.");
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput("");
    await sendSignal({ type: "chat-message", text });
  }

  async function handleSendHealthTip(e: React.FormEvent) {
    e.preventDefault();
    const text = tipInput.trim();
    if (!text) return;
    setTipInput("");
    await sendSignal({ type: "health-tip", category: tipCategory, text });
  }

  async function handleCopyAllTips() {
    if (healthTips.length === 0) return;
    const text = healthTips
      .map((tip) => `[${tip.category}] ${tip.text} — ${tip.authorName}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("All doctor health suggestions copied!");
    } catch {
      toast.error("Could not copy health suggestions.");
    }
  }

  async function handleCopyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success("Live class link copied!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleHostEndSession() {
    const res = await fetch(
      `/api/admin/healthcare/programs/${encodeURIComponent(session.programId)}/sessions/${encodeURIComponent(session.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ENDED" }),
      },
    );
    if (!res.ok) {
      toast.error("Could not end the live session.");
      return;
    }
    cleanupCall(false);
    setSessionEndedMsg("You ended this live class.");
    toast.success("Live class ended.");
  }

  const allTiles = useMemo(() => {
    const selfTile = {
      id: "__self__",
      name: currentUser.name,
      role,
      stream: localStream,
      media: { audioEnabled, videoEnabled, screenSharing, handRaised },
      isSelf: true,
    };
    const remoteTiles = peers.map((peer) => ({
      id: peer.participantId,
      name: peer.name,
      role: peer.role,
      stream: remoteStreams[peer.participantId] ?? null,
      media: peer.media,
      isSelf: false,
    }));
    return [selfTile, ...remoteTiles];
  }, [audioEnabled, currentUser.name, handRaised, localStream, peers, remoteStreams, role, screenSharing, videoEnabled]);

  const pinnedTile = pinnedId ? allTiles.find((t) => t.id === pinnedId) ?? null : null;
  const gridColsClass =
    allTiles.length <= 1
      ? "grid-cols-1 max-w-4xl mx-auto"
      : allTiles.length === 2
        ? "grid-cols-1 md:grid-cols-2"
        : allTiles.length <= 4
          ? "grid-cols-1 sm:grid-cols-2"
          : allTiles.length <= 9
            ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4";

  // External Zoom / Google Meet view
  if (session.provider !== "BUILTIN_GROUP") {
    return (
      <div className="flex min-h-screen flex-col bg-slate-950 text-white">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <Link className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white" href={backHref}>
            <ArrowLeft className="size-4" />
            Back to {session.programName}
          </Link>
          <span className="rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            {session.provider.replace("_", " ")}
          </span>
        </header>
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center p-6 text-center">
          <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-emerald-600/20 text-emerald-400">
            <Video className="size-8" />
          </span>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">{session.programName}</p>
          <h1 className="mt-2 text-2xl font-bold">{session.title}</h1>
          {session.description ? (
            <p className="mt-2 text-sm text-slate-300">{session.description}</p>
          ) : null}
          <p className="mt-3 text-xs text-slate-400">
            Host: {session.hostName} · {new Date(session.scheduledAtIso).toLocaleString()} · {session.durationMinutes} min
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {session.meetingUrl && session.status !== "ENDED" ? (
              <a
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white transition hover:bg-emerald-500"
                href={session.meetingUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                Join {session.provider.replace("_", " ")} Class
                <ExternalLink className="size-4" />
              </a>
            ) : null}
            {session.recordingUrl ? (
              <a
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
                href={session.recordingUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                Watch Replay Recording
                <ExternalLink className="size-4" />
              </a>
            ) : null}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-900/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10"
            href={backHref}
            onClick={() => cleanupCall(true)}
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-white sm:text-base">{session.title}</h1>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                <Radio className="size-3 animate-pulse" />
                {session.status === "LIVE" ? "Live" : session.status}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {session.programName} · Host: {session.hostName} · Up to {session.maxParticipants} participants
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 tabular-nums">
            <Users className="size-3.5 text-emerald-400" />
            {joined ? allTiles.length : 0}
          </span>
          <button
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-semibold text-white transition hover:bg-white/10"
            onClick={() => void handleCopyInvite()}
            type="button"
          >
            {copiedLink ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? "Copied" : "Copy link"}</span>
          </button>
          {role === "host" && joined ? (
            <button
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-500"
              onClick={() => void handleHostEndSession()}
              type="button"
            >
              End class
            </button>
          ) : null}
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Reaction bubbles */}
        {bubbles.length > 0 ? (
          <div className="pointer-events-none absolute bottom-20 left-5 z-30 flex flex-col gap-2">
            {bubbles.map((b) => (
              <div
                className="flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md animate-in fade-in-0 slide-in-from-bottom-2"
                key={b.id}
              >
                <span className="text-base">{b.emoji}</span>
                <span>{b.senderName}</span>
              </div>
            ))}
          </div>
        ) : null}

        {!joined ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-slate-900/90 p-7 shadow-2xl">
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-600/20 text-emerald-400 ring-1 ring-emerald-500/30">
                <Video className="size-8" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  {role === "host" ? "Host Control Room" : "Group Live Classroom"}
                </p>
                <h2 className="text-xl font-bold text-white">{session.title}</h2>
                {sessionEndedMsg ? (
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    {sessionEndedMsg}
                  </p>
                ) : (
                  <p className="text-sm text-slate-300">
                    Join up to {session.maxParticipants} participants in a live group video class with screen sharing, live chat, and raise hand.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  className={cn(
                    "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition",
                    audioEnabled
                      ? "border-emerald-500/40 bg-emerald-600/20 text-emerald-200"
                      : "border-rose-500/40 bg-rose-600/20 text-rose-200",
                  )}
                  onClick={() => setAudioEnabled((v) => !v)}
                  type="button"
                >
                  {audioEnabled ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                  {audioEnabled ? "Mic On" : "Mic Off"}
                </button>
                <button
                  className={cn(
                    "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition",
                    videoEnabled
                      ? "border-emerald-500/40 bg-emerald-600/20 text-emerald-200"
                      : "border-rose-500/40 bg-rose-600/20 text-rose-200",
                  )}
                  onClick={() => setVideoEnabled((v) => !v)}
                  type="button"
                >
                  {videoEnabled ? <Video className="size-4" /> : <VideoOff className="size-4" />}
                  {videoEnabled ? "Cam On" : "Cam Off"}
                </button>
              </div>

              <button
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-500 disabled:opacity-60"
                disabled={joining}
                onClick={() => void joinRoom()}
                type="button"
              >
                <Video className="size-4" />
                {joining ? "Joining live class…" : "Join Group Live Class"}
              </button>

              {session.recordingUrl ? (
                <a
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  href={session.recordingUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Watch Replay Recording
                  <ExternalLink className="size-3.5" />
                </a>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-4">
            {pinnedTile ? (
              <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
                <div className="min-h-[320px]">
                  <VideoTile
                    isPinned
                    isSelf={pinnedTile.isSelf}
                    media={pinnedTile.media}
                    name={pinnedTile.name}
                    onTogglePin={() => setPinnedId(null)}
                    role={pinnedTile.role}
                    stream={pinnedTile.stream}
                  />
                </div>
                <div className="flex gap-2.5 overflow-x-auto lg:flex-col lg:overflow-y-auto">
                  {allTiles
                    .filter((t) => t.id !== pinnedTile.id)
                    .map((tile) => (
                      <div className="w-48 shrink-0 lg:w-full" key={tile.id}>
                        <VideoTile
                          compact
                          isSelf={tile.isSelf}
                          media={tile.media}
                          name={tile.name}
                          onTogglePin={() => setPinnedId(tile.id)}
                          role={tile.role}
                          stream={tile.stream}
                        />
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className={cn("grid flex-1 gap-3", gridColsClass)}>
                {allTiles.map((tile) => (
                  <VideoTile
                    isSelf={tile.isSelf}
                    key={tile.id}
                    media={tile.media}
                    name={tile.name}
                    onTogglePin={() => setPinnedId(tile.id)}
                    role={tile.role}
                    stream={tile.stream}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Pinned Doctor Advice Banner */}
        {joined && healthTips.length > 0 ? (
          <div className="pointer-events-auto absolute left-4 top-3 z-20 flex max-w-lg items-start gap-2.5 rounded-2xl border border-emerald-400/40 bg-emerald-950/85 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur-md">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-emerald-300" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Doctor Suggestion · {healthTips[0]!.category}
              </p>
              <p className="mt-0.5 line-clamp-2 leading-snug text-emerald-50">
                {healthTips[0]!.text}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
              onClick={() => setSideTab("advice")}
              type="button"
            >
              All ({healthTips.length})
            </button>
          </div>
        ) : null}

        {/* Side Drawer (Advice / Chat / People) */}
        {joined && sideTab ? (
          <aside className="flex w-80 shrink-0 flex-col border-l border-white/10 bg-slate-900/95 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-white/10 px-3 py-3">
              <div className="flex gap-1">
                <button
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition",
                    sideTab === "advice" ? "bg-emerald-600 text-white" : "text-slate-300 hover:bg-white/10",
                  )}
                  onClick={() => setSideTab("advice")}
                  type="button"
                >
                  Advice ({healthTips.length})
                </button>
                <button
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition",
                    sideTab === "chat" ? "bg-emerald-600 text-white" : "text-slate-300 hover:bg-white/10",
                  )}
                  onClick={() => setSideTab("chat")}
                  type="button"
                >
                  Chat ({messages.length})
                </button>
                <button
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition",
                    sideTab === "people" ? "bg-emerald-600 text-white" : "text-slate-300 hover:bg-white/10",
                  )}
                  onClick={() => setSideTab("people")}
                  type="button"
                >
                  People ({allTiles.length})
                </button>
              </div>
              <button
                aria-label="Close panel"
                className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                onClick={() => setSideTab(null)}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>

            {sideTab === "advice" ? (
              <>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Doctor Health Tips
                    </span>
                    {healthTips.length > 0 ? (
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
                        onClick={() => void handleCopyAllTips()}
                        type="button"
                      >
                        <Copy className="size-3" />
                        Copy all
                      </button>
                    ) : null}
                  </div>
                  {healthTips.length === 0 ? (
                    <p className="py-8 text-center text-xs leading-relaxed text-slate-400">
                      {role === "host"
                        ? "Share practical health suggestions below. Every participant sees them live and can copy them."
                        : "Health suggestions shared by the doctor during this live class will appear here."}
                    </p>
                  ) : (
                    healthTips.map((tip) => (
                      <div
                        className="rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-3 text-xs"
                        key={tip.id}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-emerald-300">
                          <span className="font-bold uppercase tracking-wide">{tip.category}</span>
                          <span className="text-slate-400">{tip.authorName}</span>
                        </div>
                        <p className="break-words leading-relaxed text-emerald-50">{tip.text}</p>
                      </div>
                    ))
                  )}
                </div>
                {role === "host" ? (
                  <form className="space-y-2 border-t border-white/10 p-3" onSubmit={(e) => void handleSendHealthTip(e)}>
                    <select
                      className="h-8 w-full rounded-lg border border-white/15 bg-slate-800 px-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      onChange={(e) => setTipCategory(e.target.value)}
                      value={tipCategory}
                    >
                      {ADVICE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        className="h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                        onChange={(e) => setTipInput(e.target.value)}
                        placeholder="Share a health suggestion for patients…"
                        value={tipInput}
                      />
                      <button
                        aria-label="Send health suggestion"
                        className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                        type="submit"
                      >
                        <Send className="size-3.5" />
                      </button>
                    </div>
                  </form>
                ) : null}
              </>
            ) : sideTab === "chat" ? (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                  {messages.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      Say hello to everyone in the live class!
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        className={cn(
                          "rounded-xl px-3 py-2 text-xs",
                          m.isSelf ? "ml-6 bg-emerald-700/80 text-white" : "mr-6 bg-white/10 text-slate-100",
                        )}
                        key={m.id}
                      >
                        <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] opacity-75">
                          <span className="font-bold">
                            {m.senderName}
                            {m.senderRole === "host" ? " · Host" : ""}
                          </span>
                          <span>
                            {new Date(m.sentAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="break-words leading-relaxed">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>
                <form className="flex gap-2 border-t border-white/10 p-3" onSubmit={(e) => void handleSendChat(e)}>
                  <input
                    className="h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message…"
                    value={chatInput}
                  />
                  <button
                    aria-label="Send message"
                    className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                    type="submit"
                  >
                    <Send className="size-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                {role === "host" && peers.length > 0 ? (
                  <button
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/15 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                    onClick={() => void sendSignal({ type: "host-mute-all" })}
                    type="button"
                  >
                    <VolumeX className="size-3.5" />
                    Mute all participants
                  </button>
                ) : null}
                <div className="space-y-2">
                  {allTiles.map((tile) => (
                    <div
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                      key={tile.id}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {tile.name}
                          {tile.isSelf ? " (You)" : ""}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {tile.role === "host" ? "Host" : "Subscriber"}
                          {tile.media.handRaised ? " · ✋ Hand raised" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {tile.media.audioEnabled ? (
                          <Mic className="size-3.5 text-emerald-400" />
                        ) : (
                          <MicOff className="size-3.5 text-rose-400" />
                        )}
                        {role === "host" && !tile.isSelf && tile.role !== "host" ? (
                          <button
                            aria-label={`Remove ${tile.name}`}
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/20"
                            onClick={() =>
                              void sendSignal({
                                type: "host-kick",
                                targetParticipantId: tile.id,
                              })
                            }
                            type="button"
                          >
                            <UserX className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        ) : null}
      </div>

      {/* Bottom Controls Dock */}
      {joined ? (
        <footer className="relative flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-slate-900/95 px-4 py-3 backdrop-blur-md">
          {showReactions ? (
            <div className="absolute bottom-16 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-slate-900 px-3 py-1.5 shadow-2xl">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  className="cursor-pointer rounded-full p-1.5 text-lg transition hover:scale-125 hover:bg-white/10"
                  key={emoji}
                  onClick={() => {
                    void sendSignal({ type: "reaction", emoji });
                    setShowReactions(false);
                  }}
                  type="button"
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : null}

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              audioEnabled ? "bg-white/10 text-white hover:bg-white/20" : "bg-rose-600 text-white hover:bg-rose-500",
            )}
            onClick={toggleAudio}
            type="button"
          >
            {audioEnabled ? <Mic className="size-4" /> : <MicOff className="size-4" />}
            <span className="hidden sm:inline">{audioEnabled ? "Mute" : "Unmute"}</span>
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              videoEnabled ? "bg-white/10 text-white hover:bg-white/20" : "bg-rose-600 text-white hover:bg-rose-500",
            )}
            onClick={toggleVideo}
            type="button"
          >
            {videoEnabled ? <Video className="size-4" /> : <VideoOff className="size-4" />}
            <span className="hidden sm:inline">{videoEnabled ? "Stop cam" : "Start cam"}</span>
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              screenSharing ? "bg-sky-600 text-white hover:bg-sky-500" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={() => void toggleScreenShare()}
            type="button"
          >
            <MonitorUp className="size-4" />
            <span className="hidden sm:inline">{screenSharing ? "Stop share" : "Share"}</span>
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              handRaised ? "bg-amber-500 text-slate-950 hover:bg-amber-400" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={toggleHand}
            type="button"
          >
            <Hand className="size-4" />
            <span className="hidden sm:inline">{handRaised ? "Lower hand" : "Raise hand"}</span>
          </button>

          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/20"
            onClick={() => setShowReactions((v) => !v)}
            type="button"
          >
            <Smile className="size-4" />
            <span className="hidden sm:inline">React</span>
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              sideTab === "advice" ? "bg-emerald-600 text-white" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={() => setSideTab((prev) => (prev === "advice" ? null : "advice"))}
            type="button"
          >
            <Sparkles className="size-4" />
            <span className="hidden sm:inline">Advice</span>
            {healthTips.length > 0 ? (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                {healthTips.length}
              </span>
            ) : null}
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              sideTab === "chat" ? "bg-emerald-600 text-white" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={() => setSideTab((prev) => (prev === "chat" ? null : "chat"))}
            type="button"
          >
            <MessageSquare className="size-4" />
            <span className="hidden sm:inline">Chat</span>
          </button>

          <button
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition",
              sideTab === "people" ? "bg-emerald-600 text-white" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={() => setSideTab((prev) => (prev === "people" ? null : "people"))}
            type="button"
          >
            <Users className="size-4" />
            <span className="hidden sm:inline">People</span>
          </button>

          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white transition hover:bg-rose-500"
            onClick={() => {
              cleanupCall(true);
              toast.info("You left the live class.");
            }}
            type="button"
          >
            <PhoneOff className="size-4" />
            <span>Leave</span>
          </button>
        </footer>
      ) : null}
    </div>
  );
}
