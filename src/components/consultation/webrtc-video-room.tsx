"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  CameraOff,
  Check,
  CircleDot,
  ClipboardList,
  Clock,
  Copy,
  Download,
  GripHorizontal,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  MoreVertical,
  PhoneOff,
  PictureInPicture2,
  RefreshCw,
  Settings2,
  ShieldCheck,
  SmilePlus,
  Sparkles,
  Square,
  SwitchCamera,
  UserCheck,
  UserX,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  AudioWaveformAvatar,
  CALL_REACTION_EMOJIS,
  CallSideDrawer,
  FloatingReactionsOverlay,
  type CallChatMessage,
  type DrawerTab,
  type FloatingReaction,
} from "@/components/consultation/call-visuals";
import { buildRtcConfiguration } from "@/lib/consultation/ice-config";
import {
  createCompositeCallRecorder,
  type CompositeCallRecorder,
} from "@/lib/consultation/call-recorder";
import {
  formatRecordingDuration,
  recordingStreamUrl,
} from "@/lib/consultation/recordings";
import {
  createMixedAudioStream,
  createVideoEffectProcessor,
  optimizeOpusSdp,
  VIDEO_QUALITY_OPTIONS,
  type VideoEffectId,
  type VideoEffectProcessor,
  type VideoQualityPreset,
} from "@/lib/consultation/video-effects";
import { cn } from "@/lib/utils";

type CallStage = "lobby" | "in-call" | "ended";
type ConnectionState = "Waiting" | "Connecting" | "Connected" | "Reconnecting" | "Ended";

type MediaStatus = {
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
};

type PeerParticipant = {
  participantId: string;
  userId: string;
  name: string;
  role: "doctor" | "patient";
  media?: MediaStatus;
};

type WaitingKnock = {
  participantId: string;
  userId: string;
  name: string;
  role: "doctor" | "patient";
};

type MediaErrorInfo = {
  kind: "permission" | "not-found" | "busy" | "insecure" | "generic";
  title: string;
  message: string;
};

type DevicePermissionState = "unknown" | "granted" | "prompt" | "denied";

type DeviceDiagnostic = {
  permission: DevicePermissionState;
  count: number | null;
};

type PipPosition = {
  x: number;
  y: number;
};

export type WebRtcVideoRoomProps = {
  roomId: string;
  appointmentCode: string;
  role: "doctor" | "patient";
  selfUserId: string;
  selfName: string;
  peerName: string;
  peerRole: "doctor" | "patient";
  specialty: string;
  departmentName: string;
  dateLabel: string;
  timeLabel: string;
  returnHref: string;
  doctorPatientChartHref: string | null;
  canRecord?: boolean;
};

function formatErrorTag(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  return name ? ` (${name})` : "";
}

function classifyMediaError(error: unknown): MediaErrorInfo {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return {
      kind: "insecure",
      title: "HTTPS connection required",
      message:
        "Browsers block camera and microphone access on insecure HTTP pages. Open this consultation over HTTPS (or localhost during development).",
    };
  }
  const name = error instanceof Error ? error.name : "";
  const tag = formatErrorTag(error);
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      kind: "permission",
      title: `Camera & microphone blocked${tag}`,
      message:
        "Your browser blocked Camera/Microphone access for this site. Click the site settings / camera icon in your address bar, set Camera and Microphone to Allow, then click Allow Camera & Mic.",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return {
      kind: "not-found",
      title: `No camera or microphone found${tag}`,
      message:
        "Connect a working camera/headset or enable them in your system privacy settings, then click Allow Camera & Mic.",
    };
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return {
      kind: "busy",
      title: `Camera or microphone is already in use${tag}`,
      message:
        "Close other apps using your camera/mic (such as Zoom, Teams, or another browser tab) and click Allow Camera & Mic.",
    };
  }
  return {
    kind: "generic",
    title: `Could not access camera or microphone${tag}`,
    message:
      error instanceof Error && error.message
        ? error.message
        : "Check your browser permissions and device connection, then try again.",
  };
}

async function requestTrackWithFallback(
  kind: "audio" | "video",
  facingMode: "user" | "environment",
  noiseSuppression: boolean,
  quality: VideoQualityPreset,
  deviceId?: string,
): Promise<{ stream: MediaStream | null; error: unknown }> {
  if (kind === "audio") {
    const audioConstraint: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression,
      autoGainControl: true,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraint,
        video: false,
      });
      return { stream, error: null };
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { deviceId: { exact: deviceId } } : true,
          video: false,
        });
        return { stream, error: null };
      } catch {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          return { stream, error: null };
        } catch (err) {
          return { stream: null, error: err };
        }
      }
    }
  }

  const preset = VIDEO_QUALITY_OPTIONS[quality];
  const videoConstraint: MediaTrackConstraints = deviceId
    ? {
        deviceId: { exact: deviceId },
        width: { ideal: preset.width },
        height: { ideal: preset.height },
      }
    : {
        facingMode,
        width: { ideal: preset.width },
        height: { ideal: preset.height },
      };

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: videoConstraint,
      audio: false,
    });
    return { stream, error: null };
  } catch {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false,
      });
      return { stream, error: null };
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        return { stream, error: null };
      } catch (err) {
        return { stream: null, error: err };
      }
    }
  }
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function getTransceiverByKind(
  pc: RTCPeerConnection | null,
  kind: "audio" | "video",
): RTCRtpTransceiver | null {
  if (!pc) return null;
  return pc.getTransceivers().find((t) => t.receiver.track.kind === kind) ?? null;
}

function safeOptimizeDescription(
  desc: RTCSessionDescriptionInit,
): RTCSessionDescriptionInit {
  if (!desc.sdp) return desc;
  return {
    type: desc.type,
    sdp: optimizeOpusSdp(desc.sdp),
  };
}

const CONNECTION_BADGE_CLASSES: Record<ConnectionState, string> = {
  Waiting: "border-amber-400/40 bg-amber-500/15 text-amber-100",
  Connecting: "border-sky-400/40 bg-sky-500/15 text-sky-100",
  Connected: "border-[#00a884]/50 bg-[#00a884]/20 text-emerald-100",
  Reconnecting: "border-orange-400/40 bg-orange-500/20 text-orange-100",
  Ended: "border-zinc-500/40 bg-zinc-500/20 text-zinc-200",
};

export function WebRtcVideoRoom({
  roomId,
  appointmentCode,
  role,
  selfUserId,
  selfName,
  peerName,
  peerRole,
  specialty,
  departmentName,
  dateLabel,
  timeLabel,
  returnHref,
  doctorPatientChartHref,
  canRecord = false,
}: WebRtcVideoRoomProps) {
  const [stage, setStage] = useState<CallStage>("lobby");
  const [connectionState, setConnectionState] = useState<ConnectionState>("Waiting");
  const [mediaError, setMediaError] = useState<MediaErrorInfo | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [roomFullMessage, setRoomFullMessage] = useState<string | null>(null);
  const [waitingRoomPendingMsg, setWaitingRoomPendingMsg] = useState<string | null>(null);
  const [waitingRoomRejectedMsg, setWaitingRoomRejectedMsg] = useState<string | null>(null);
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [knockRequests, setKnockRequests] = useState<WaitingKnock[]>([]);

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [hasRemoteAudio, setHasRemoteAudio] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [remoteAudioLevel, setRemoteAudioLevel] = useState(0);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState("");
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState("");
  const [remotePeer, setRemotePeer] = useState<PeerParticipant | null>(null);
  const [remoteMedia, setRemoteMedia] = useState<MediaStatus>({
    audioEnabled: true,
    videoEnabled: true,
    screenSharing: false,
  });
  const [hasAudioAccess, setHasAudioAccess] = useState(false);
  const [hasCameraAccess, setHasCameraAccess] = useState(false);
  const [isRequestingMedia, setIsRequestingMedia] = useState(false);
  const [showRetryButton, setShowRetryButton] = useState(false);
  const [micStatus, setMicStatus] = useState<DeviceDiagnostic>({ permission: "unknown", count: null });
  const [camStatus, setCamStatus] = useState<DeviceDiagnostic>({ permission: "unknown", count: null });

  // WhatsApp-style interactive features
  const [swappedView, setSwappedView] = useState(false);
  const [pipPos, setPipPos] = useState<PipPosition | null>(null);
  const [isDraggingPip, setIsDraggingPip] = useState(false);
  const [activeEffect, setActiveEffect] = useState<VideoEffectId>("none");
  const [videoQuality, setVideoQuality] = useState<VideoQualityPreset>("hd");
  const [noiseSuppression, setNoiseSuppression] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("chat");
  const [showReactionsPicker, setShowReactionsPicker] = useState(false);
  const [showRemoteMenu, setShowRemoteMenu] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatMessages, setChatMessages] = useState<CallChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [copiedCallLink, setCopiedCallLink] = useState(false);
  const [pipActive, setPipActive] = useState(false);

  // Super Admin-controlled video call recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingSaving, setRecordingSaving] = useState(false);
  const [recordingNotice, setRecordingNotice] = useState<{
    tone: "info" | "success" | "error";
    text: string;
    downloadUrl?: string;
    fileName?: string;
  } | null>(null);
  const [remoteRecording, setRemoteRecording] = useState<{
    name: string;
    role: "doctor" | "patient";
  } | null>(null);
  const recorderRef = useRef<CompositeCallRecorder | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const pipRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const mixedAudioCleanupRef = useRef<(() => void) | null>(null);
  const effectProcessorRef = useRef<VideoEffectProcessor | null>(null);
  const remoteAudioStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const participantIdRef = useRef<string | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const signalQueueRef = useRef<Promise<void>>(Promise.resolve());
  const settingLocalDescriptionRef = useRef(false);
  const bufferedLocalIceRef = useRef<RTCIceCandidateInit[]>([]);
  const isOffererRef = useRef(false);
  const iceRestartAttemptedRef = useRef(false);
  const acquiringMediaRef = useRef(false);

  const audioEnabledRef = useRef(true);
  const videoEnabledRef = useRef(true);
  const speakerMutedRef = useRef(false);
  const screenSharingRef = useRef(false);
  const stageRef = useRef<CallStage>("lobby");
  const activeEffectRef = useRef<VideoEffectId>("none");
  const videoQualityRef = useRef<VideoQualityPreset>("hd");
  const noiseSuppressionRef = useRef(true);
  const drawerOpenRef = useRef(false);
  const drawerTabRef = useRef<DrawerTab>("chat");
  const mountedRef = useRef(true);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);
  useEffect(() => {
    videoEnabledRef.current = videoEnabled;
  }, [videoEnabled]);
  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
  }, [speakerMuted]);
  useEffect(() => {
    screenSharingRef.current = screenSharing;
  }, [screenSharing]);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);
  useEffect(() => {
    activeEffectRef.current = activeEffect;
  }, [activeEffect]);
  useEffect(() => {
    videoQualityRef.current = videoQuality;
  }, [videoQuality]);
  useEffect(() => {
    noiseSuppressionRef.current = noiseSuppression;
  }, [noiseSuppression]);
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);
  useEffect(() => {
    drawerTabRef.current = drawerTab;
  }, [drawerTab]);

  const getCurrentLocalVideoStream = useCallback((): MediaStream | null => {
    if (screenSharingRef.current && screenStreamRef.current) {
      return screenStreamRef.current;
    }
    if (effectProcessorRef.current) {
      return effectProcessorRef.current.stream;
    }
    return localStreamRef.current;
  }, []);

  const attachLocalStream = useCallback((stream: MediaStream | null) => {
    const videoEl = localVideoRef.current;
    if (!videoEl) return;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    if (stream) {
      void videoEl.play().catch(() => undefined);
    }
  }, []);

  const attachRemoteVideoStream = useCallback(() => {
    const videoEl = remoteVideoRef.current;
    const stream = remoteVideoStreamRef.current;
    if (!videoEl || !stream) return;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    void videoEl.play().catch(() => undefined);
  }, []);

  const playRemoteAudio = useCallback(async () => {
    const audioEl = remoteAudioRef.current;
    const audioStream = remoteAudioStreamRef.current;
    if (!audioEl || !audioStream) return;
    if (audioEl.srcObject !== audioStream) {
      audioEl.srcObject = audioStream;
    }
    audioEl.volume = 1;
    audioEl.muted = speakerMutedRef.current;
    try {
      await audioEl.play();
      if (mountedRef.current) {
        setAudioPlaybackBlocked(false);
      }
    } catch {
      if (mountedRef.current) {
        setAudioPlaybackBlocked(true);
      }
    }
  }, []);

  const getCurrentMediaStatus = useCallback(
    (): MediaStatus => ({
      audioEnabled: audioEnabledRef.current,
      videoEnabled: videoEnabledRef.current,
      screenSharing: screenSharingRef.current,
    }),
    [],
  );

  const stopStreamTracks = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }, []);

  const spawnFloatingReaction = useCallback((emoji: string, senderName: string) => {
    if (!mountedRef.current) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const offsetX = 18 + Math.round(Math.random() * 64);
    setReactions((prev) => [...prev.slice(-10), { id, emoji, senderName, offsetX }]);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      setReactions((prev) => prev.filter((item) => item.id !== id));
    }, 2700);
  }, []);

  const closePeerConnection = useCallback(
    (options?: { preservePendingIce?: boolean }) => {
      if (dataChannelRef.current) {
        dataChannelRef.current.onopen = null;
        dataChannelRef.current.onmessage = null;
        dataChannelRef.current.onclose = null;
        dataChannelRef.current.onerror = null;
        dataChannelRef.current.close();
        dataChannelRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.ondatachannel = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.close();
        pcRef.current = null;
      }
      settingLocalDescriptionRef.current = false;
      bufferedLocalIceRef.current = [];
      if (!options?.preservePendingIce) {
        pendingIceRef.current = [];
      }
      if (remoteAudioStreamRef.current) {
        stopStreamTracks(remoteAudioStreamRef.current);
        remoteAudioStreamRef.current = null;
      }
      if (remoteVideoStreamRef.current) {
        stopStreamTracks(remoteVideoStreamRef.current);
        remoteVideoStreamRef.current = null;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = null;
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      setHasRemoteStream(false);
      setHasRemoteAudio(false);
      setHasRemoteVideo(false);
      setRemoteAudioLevel(0);
      setAudioPlaybackBlocked(false);
    },
    [stopStreamTracks],
  );

  const sendLeaveBeacon = useCallback(
    (participantId: string) => {
      if (!participantId) return;
      void fetch(`/api/consultation/${encodeURIComponent(roomId)}/signal`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "leave-room", participantId }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [roomId],
  );

  const postSignal = useCallback(
    async (
      payload: Record<string, unknown>,
      options?: { keepalive?: boolean },
    ): Promise<boolean> => {
      const participantId = participantIdRef.current;
      if (!participantId) return false;
      try {
        const response = await fetch(`/api/consultation/${encodeURIComponent(roomId)}/signal`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ participantId, ...payload }),
          keepalive: Boolean(options?.keepalive),
        });
        return response.ok;
      } catch {
        return false;
      }
    },
    [roomId],
  );

  const enqueueSignal = useCallback(
    (payload: Record<string, unknown>): Promise<boolean> => {
      const run = () => postSignal(payload);
      const next = signalQueueRef.current.then(run, run);
      signalQueueRef.current = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    },
    [postSignal],
  );

  const sendOfferWithOrdering = useCallback(
    async (
      pc: RTCPeerConnection,
      options?: { iceRestart?: boolean },
    ): Promise<boolean> => {
      settingLocalDescriptionRef.current = true;
      bufferedLocalIceRef.current = [];
      try {
        const offer = await pc.createOffer(options);
        let localDesc: RTCSessionDescriptionInit = safeOptimizeDescription(offer);
        try {
          await pc.setLocalDescription(localDesc);
        } catch {
          localDesc = offer;
          await pc.setLocalDescription(offer);
        }
        const offerPromise = enqueueSignal({ type: "offer", sdp: pc.localDescription });
        settingLocalDescriptionRef.current = false;
        const queuedLocalIce = bufferedLocalIceRef.current;
        bufferedLocalIceRef.current = [];
        for (const candidate of queuedLocalIce) {
          void enqueueSignal({ type: "ice-candidate", candidate });
        }
        return await offerPromise;
      } catch (err) {
        settingLocalDescriptionRef.current = false;
        bufferedLocalIceRef.current = [];
        throw err;
      }
    },
    [enqueueSignal],
  );

  const applyVideoQualityToSender = useCallback(
    async (preset: VideoQualityPreset) => {
      const opt = VIDEO_QUALITY_OPTIONS[preset];
      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver?.sender) {
        try {
          const params = videoTransceiver.sender.getParameters();
          if (params.encodings && params.encodings.length > 0) {
            params.encodings[0] = {
              ...params.encodings[0],
              maxBitrate: opt.maxBitrate,
              scaleResolutionDownBy: opt.scaleDownBy,
            };
            await videoTransceiver.sender.setParameters(params);
          }
        } catch {
          // Some browsers restrict setParameters before negotiation completes
        }
      }
      const rawCamTrack = localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live");
      if (rawCamTrack && !screenSharingRef.current) {
        await rawCamTrack
          .applyConstraints({
            width: { ideal: opt.width },
            height: { ideal: opt.height },
          })
          .catch(() => undefined);
      }
    },
    [],
  );

  const getOutboundVideoTrack = useCallback((): MediaStreamTrack | null => {
    const screenTrack =
      screenStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
    if (screenTrack) return screenTrack;
    if (effectProcessorRef.current?.track.readyState === "live") {
      return effectProcessorRef.current.track;
    }
    return localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
  }, []);

  const stopEffectProcessor = useCallback(() => {
    if (effectProcessorRef.current) {
      effectProcessorRef.current.stop();
      effectProcessorRef.current = null;
    }
  }, []);

  const fullCleanup = useCallback(() => {
    const activeParticipantId = participantIdRef.current;
    participantIdRef.current = null;
    signalQueueRef.current = Promise.resolve();
    if (activeParticipantId) {
      sendLeaveBeacon(activeParticipantId);
    }
    const es = eventSourceRef.current;
    if (es) {
      es.close();
      eventSourceRef.current = null;
    }
    closePeerConnection();
    if (mixedAudioCleanupRef.current) {
      mixedAudioCleanupRef.current();
      mixedAudioCleanupRef.current = null;
    }
    stopEffectProcessor();
    stopStreamTracks(screenStreamRef.current);
    screenStreamRef.current = null;
    stopStreamTracks(localStreamRef.current);
    localStreamRef.current = null;
    attachLocalStream(null);
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (recorderRef.current) {
      void recorderRef.current.stop().catch(() => undefined);
      recorderRef.current = null;
    }
  }, [attachLocalStream, closePeerConnection, sendLeaveBeacon, stopEffectProcessor, stopStreamTracks]);

  const emitMediaState = useCallback(
    (next: MediaStatus) => {
      void enqueueSignal({ type: "toggle-media", ...next });
    },
    [enqueueSignal],
  );

  const refreshDeviceDiagnostics = useCallback(async () => {
    let micPerm: DevicePermissionState = "unknown";
    let camPerm: DevicePermissionState = "unknown";
    let audioCount: number | null = null;
    let videoCount: number | null = null;
    let nextAudioDevices: MediaDeviceInfo[] = [];
    let nextVideoDevices: MediaDeviceInfo[] = [];

    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      try {
        const res = await navigator.permissions.query({ name: "microphone" as PermissionName });
        micPerm = res.state as DevicePermissionState;
      } catch {
        // Unsupported
      }
      try {
        const res = await navigator.permissions.query({ name: "camera" as PermissionName });
        camPerm = res.state as DevicePermissionState;
      } catch {
        // Unsupported
      }
    }

    if (typeof navigator !== "undefined" && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        nextAudioDevices = devices.filter((d) => d.kind === "audioinput");
        nextVideoDevices = devices.filter((d) => d.kind === "videoinput");
        audioCount = nextAudioDevices.length;
        videoCount = nextVideoDevices.length;
      } catch {
        // Ignore
      }
    }

    if (!mountedRef.current) return;
    setMicStatus({ permission: micPerm, count: audioCount });
    setCamStatus({ permission: camPerm, count: videoCount });
    setAudioDevices(nextAudioDevices);
    setVideoDevices(nextVideoDevices);

    const activeAudioId = localStreamRef.current?.getAudioTracks()[0]?.getSettings?.().deviceId;
    if (activeAudioId) setSelectedAudioDeviceId((prev) => prev || activeAudioId);
    const activeVideoId = localStreamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId;
    if (activeVideoId) setSelectedVideoDeviceId((prev) => prev || activeVideoId);
  }, []);

  const acquireMedia = useCallback(
    async (
      mode: "both" | "audio" | "video",
      overrides?: { audioDeviceId?: string; videoDeviceId?: string },
    ) => {
      if (acquiringMediaRef.current) return;

      const audioDeviceId = overrides?.audioDeviceId ?? selectedAudioDeviceId;
      const videoDeviceId = overrides?.videoDeviceId ?? selectedVideoDeviceId;

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        const errInfo = classifyMediaError(
          new Error("Your browser does not support WebRTC camera/microphone access."),
        );
        setMediaError(errInfo);
        if (stageRef.current === "in-call") setCallError(errInfo.title);
        return;
      }

      if (typeof window !== "undefined" && !window.isSecureContext) {
        const errInfo = classifyMediaError(null);
        setMediaError(errInfo);
        if (stageRef.current === "in-call") setCallError(errInfo.title);
        return;
      }

      acquiringMediaRef.current = true;
      setIsRequestingMedia(true);

      let audioTrack: MediaStreamTrack | null = null;
      let videoTrack: MediaStreamTrack | null = null;
      let audioErr: unknown = null;
      let videoErr: unknown = null;

      try {
        const qualityOpt = VIDEO_QUALITY_OPTIONS[videoQualityRef.current];
        if (mode === "both") {
          let combined: MediaStream | null = null;
          try {
            combined = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: noiseSuppressionRef.current,
                autoGainControl: true,
                ...(audioDeviceId ? { deviceId: { exact: audioDeviceId } } : {}),
              },
              video: {
                ...(videoDeviceId ? { deviceId: { exact: videoDeviceId } } : { facingMode }),
                width: { ideal: qualityOpt.width },
                height: { ideal: qualityOpt.height },
              },
            });
          } catch {
            try {
              combined = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
              });
            } catch {
              const [audioRes, videoRes] = await Promise.all([
                requestTrackWithFallback(
                  "audio",
                  facingMode,
                  noiseSuppressionRef.current,
                  videoQualityRef.current,
                  audioDeviceId || undefined,
                ),
                requestTrackWithFallback(
                  "video",
                  facingMode,
                  noiseSuppressionRef.current,
                  videoQualityRef.current,
                  videoDeviceId || undefined,
                ),
              ]);
              audioTrack = audioRes.stream?.getAudioTracks()[0] ?? null;
              videoTrack = videoRes.stream?.getVideoTracks()[0] ?? null;
              audioErr = audioRes.error;
              videoErr = videoRes.error;
            }
          }

          if (combined) {
            audioTrack = combined.getAudioTracks()[0] ?? null;
            videoTrack = combined.getVideoTracks()[0] ?? null;
          }
        } else if (mode === "audio") {
          const res = await requestTrackWithFallback(
            "audio",
            facingMode,
            noiseSuppressionRef.current,
            videoQualityRef.current,
            audioDeviceId || undefined,
          );
          audioTrack = res.stream?.getAudioTracks()[0] ?? null;
          audioErr = res.error;
        } else {
          const res = await requestTrackWithFallback(
            "video",
            facingMode,
            noiseSuppressionRef.current,
            videoQualityRef.current,
            videoDeviceId || undefined,
          );
          videoTrack = res.stream?.getVideoTracks()[0] ?? null;
          videoErr = res.error;
        }

        if (!mountedRef.current) {
          audioTrack?.stop();
          videoTrack?.stop();
          return;
        }

        const currentStream = localStreamRef.current ?? new MediaStream();
        if (audioTrack) {
          for (const oldTrack of currentStream.getAudioTracks()) {
            currentStream.removeTrack(oldTrack);
            oldTrack.stop();
          }
          audioTrack.enabled = true;
          currentStream.addTrack(audioTrack);
          const nextAudioId = audioTrack.getSettings?.().deviceId;
          if (overrides?.audioDeviceId) {
            setSelectedAudioDeviceId(overrides.audioDeviceId);
          } else if (nextAudioId) {
            setSelectedAudioDeviceId((prev) => prev || nextAudioId);
          }
        }
        if (videoTrack) {
          for (const oldTrack of currentStream.getVideoTracks()) {
            currentStream.removeTrack(oldTrack);
            oldTrack.stop();
          }
          videoTrack.enabled = true;
          currentStream.addTrack(videoTrack);
          const nextVideoId = videoTrack.getSettings?.().deviceId;
          if (overrides?.videoDeviceId) {
            setSelectedVideoDeviceId(overrides.videoDeviceId);
          } else if (nextVideoId) {
            setSelectedVideoDeviceId((prev) => prev || nextVideoId);
          }

          if (activeEffectRef.current !== "none" && !screenSharingRef.current) {
            stopEffectProcessor();
            effectProcessorRef.current = createVideoEffectProcessor(
              videoTrack,
              activeEffectRef.current,
            );
          }
        }

        localStreamRef.current = currentStream.getTracks().length > 0 ? currentStream : null;

        const hasLiveAudio =
          localStreamRef.current?.getAudioTracks().some((t) => t.readyState === "live") ?? false;
        const hasLiveVideo =
          localStreamRef.current?.getVideoTracks().some((t) => t.readyState === "live") ?? false;

        setHasAudioAccess(hasLiveAudio);
        setHasCameraAccess(hasLiveVideo);

        if (audioTrack) {
          audioEnabledRef.current = true;
          setAudioEnabled(true);
        } else if (!hasLiveAudio) {
          audioEnabledRef.current = false;
          setAudioEnabled(false);
        }

        if (videoTrack) {
          videoEnabledRef.current = true;
          setVideoEnabled(true);
        } else if (!hasLiveVideo) {
          videoEnabledRef.current = false;
          setVideoEnabled(false);
        }

        if (!screenSharingRef.current) {
          attachLocalStream(hasLiveVideo ? getCurrentLocalVideoStream() : null);
        }

        const pc = pcRef.current;
        let needsRenegotiation = false;
        if (pc && pc.signalingState !== "closed") {
          if (audioTrack && !screenSharingRef.current) {
            const audioTransceiver = getTransceiverByKind(pc, "audio");
            if (audioTransceiver) {
              audioTransceiver.direction = "sendrecv";
              await audioTransceiver.sender.replaceTrack(audioTrack).catch(() => undefined);
              if (
                audioTransceiver.currentDirection !== "sendrecv" &&
                audioTransceiver.currentDirection !== "sendonly"
              ) {
                needsRenegotiation = true;
              }
            }
          }
          if (videoTrack && !screenSharingRef.current) {
            const videoTransceiver = getTransceiverByKind(pc, "video");
            const outTrack = getOutboundVideoTrack() ?? videoTrack;
            if (videoTransceiver) {
              videoTransceiver.direction = "sendrecv";
              await videoTransceiver.sender.replaceTrack(outTrack).catch(() => undefined);
              if (
                videoTransceiver.currentDirection !== "sendrecv" &&
                videoTransceiver.currentDirection !== "sendonly"
              ) {
                needsRenegotiation = true;
              }
            }
          }
          if (needsRenegotiation && pc.signalingState === "stable" && participantIdRef.current) {
            try {
              await sendOfferWithOrdering(pc);
            } catch {
              // Non-fatal
            }
          }
          void applyVideoQualityToSender(videoQualityRef.current);
        }

        emitMediaState(getCurrentMediaStatus());
        await refreshDeviceDiagnostics();

        if (mode === "both" && hasLiveAudio && hasLiveVideo) {
          setMediaError(null);
          setCallError(null);
        } else if (mode === "both" && hasLiveAudio && !hasLiveVideo) {
          const info = classifyMediaError(videoErr);
          const partialInfo: MediaErrorInfo = {
            kind: info.kind,
            title: `Microphone ready — Camera unavailable${formatErrorTag(videoErr)}`,
            message:
              info.kind === "permission"
                ? "Your browser blocked Camera access. Allow Camera in site settings, then click Allow Camera & Mic."
                : "You can still join with audio and share your screen.",
          };
          setMediaError(partialInfo);
          if (stageRef.current === "in-call") setCallError(partialInfo.title);
        } else if (mode === "both" && !hasLiveAudio && hasLiveVideo) {
          const info = classifyMediaError(audioErr);
          const partialInfo: MediaErrorInfo = {
            kind: info.kind,
            title: `Camera ready — Microphone unavailable${formatErrorTag(audioErr)}`,
            message:
              info.kind === "permission"
                ? "Your browser blocked Microphone access. Allow Microphone in site settings, then click Allow Camera & Mic."
                : "Your video is ready, but no microphone could be opened.",
          };
          setMediaError(partialInfo);
          if (stageRef.current === "in-call") setCallError(partialInfo.title);
        } else if (mode === "audio" && !audioTrack) {
          const info = classifyMediaError(audioErr);
          setMediaError({
            kind: info.kind,
            title: `Microphone unavailable${formatErrorTag(audioErr)}`,
            message: info.message,
          });
          setCallError(`Microphone unavailable${formatErrorTag(audioErr)}`);
        } else if (mode === "video" && !videoTrack) {
          const info = classifyMediaError(videoErr);
          setMediaError({
            kind: info.kind,
            title: `Camera unavailable${formatErrorTag(videoErr)}`,
            message: info.message,
          });
          setCallError(`Camera unavailable${formatErrorTag(videoErr)}`);
        } else if (mode === "both" && !hasLiveAudio && !hasLiveVideo) {
          const info = classifyMediaError(videoErr ?? audioErr);
          setMediaError(info);
          if (stageRef.current === "in-call") setCallError(info.title);
        } else {
          setCallError(null);
          if (hasLiveAudio && hasLiveVideo) setMediaError(null);
        }
      } finally {
        acquiringMediaRef.current = false;
        if (mountedRef.current) setIsRequestingMedia(false);
      }
    },
    [
      applyVideoQualityToSender,
      attachLocalStream,
      emitMediaState,
      facingMode,
      getCurrentLocalVideoStream,
      getCurrentMediaStatus,
      getOutboundVideoTrack,
      refreshDeviceDiagnostics,
      selectedAudioDeviceId,
      selectedVideoDeviceId,
      sendOfferWithOrdering,
      stopEffectProcessor,
    ],
  );

  const acquireMediaRef = useRef(acquireMedia);
  const refreshDiagnosticsRef = useRef(refreshDeviceDiagnostics);

  useEffect(() => {
    acquireMediaRef.current = acquireMedia;
  }, [acquireMedia]);
  useEffect(() => {
    refreshDiagnosticsRef.current = refreshDeviceDiagnostics;
  }, [refreshDeviceDiagnostics]);

  // Pre-call camera & mic acquisition (Strict Mode safe)
  useEffect(() => {
    mountedRef.current = true;
    if (stageRef.current !== "lobby") return;
    const timer = window.setTimeout(() => {
      if (!mountedRef.current || stageRef.current !== "lobby") return;
      void refreshDiagnosticsRef.current();
      void acquireMediaRef.current("both");
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  // Re-attach local & remote video streams smoothly across lobby / in-call / swappedView transitions
  useEffect(() => {
    if (stage === "ended") return;
    attachLocalStream(getCurrentLocalVideoStream());
    if (stage === "in-call") {
      attachRemoteVideoStream();
    }
  }, [attachLocalStream, attachRemoteVideoStream, getCurrentLocalVideoStream, stage, swappedView, screenSharing, activeEffect, hasRemoteVideo]);

  // Re-clamp draggable PiP position on window resize
  useEffect(() => {
    const handleResize = () => {
      setPipPos((prev) => {
        if (!prev || !stageContainerRef.current || !pipRef.current) return prev;
        const containerRect = stageContainerRef.current.getBoundingClientRect();
        const pipRect = pipRef.current.getBoundingClientRect();
        const maxX = Math.max(8, containerRect.width - pipRect.width - 8);
        const maxY = Math.max(8, containerRect.height - pipRect.height - 8);
        return {
          x: Math.min(Math.max(8, prev.x), maxX),
          y: Math.min(Math.max(8, prev.y), maxY),
        };
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Unmount cleanup (Strict Mode safe)
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      fullCleanup();
    };
  }, [fullCleanup]);

  // Live microphone input level meter (Web Audio API AnalyserNode)
  useEffect(() => {
    if (stage === "ended" || !hasAudioAccess || !audioEnabled) return;
    const audioTrack = localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live");
    if (!audioTrack || typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let intervalId: number | null = null;
    try {
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

      intervalId = window.setInterval(() => {
        if (!mountedRef.current) return;
        analyser.getByteTimeDomainData(buffer);
        let sumSquares = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const centered = (buffer[i]! - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / buffer.length);
        setMicLevel(Math.min(100, Math.round(rms * 260)));
      }, 120);
    } catch {
      // Ignore unsupported audio contexts
    }

    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, [audioEnabled, hasAudioAccess, selectedAudioDeviceId, stage]);

  // Live remote speaker audio level meter (for Speaker Spotlight & colorful waveform)
  useEffect(() => {
    if (stage !== "in-call" || !hasRemoteAudio || !remoteAudioStreamRef.current) return;
    const audioStream = remoteAudioStreamRef.current;
    if (audioStream.getAudioTracks().length === 0 || typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let intervalId: number | null = null;
    try {
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(audioStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

      intervalId = window.setInterval(() => {
        if (!mountedRef.current) return;
        analyser.getByteTimeDomainData(buffer);
        let sumSquares = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const centered = (buffer[i]! - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / buffer.length);
        setRemoteAudioLevel(Math.min(100, Math.round(rms * 280)));
      }, 120);
    } catch {
      // Ignore
    }

    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, [hasRemoteAudio, stage]);

  // Duration timer starts strictly when Connected
  useEffect(() => {
    if (connectionState !== "Connected") return;
    const interval = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [connectionState]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    const queue = pendingIceRef.current;
    pendingIceRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidates
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (mode: "offerer" | "answerer", options?: { preservePendingIce?: boolean }) => {
      closePeerConnection({ preservePendingIce: options?.preservePendingIce });
      const pc = new RTCPeerConnection(buildRtcConfiguration());
      pcRef.current = pc;

      const remoteAudioStream = new MediaStream();
      const remoteVideoStream = new MediaStream();
      remoteAudioStreamRef.current = remoteAudioStream;
      remoteVideoStreamRef.current = remoteVideoStream;
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteAudioStream;
        remoteAudioRef.current.muted = speakerMutedRef.current;
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteVideoStream;
      }

      const markConnected = () => {
        iceRestartAttemptedRef.current = false;
        setConnectionState("Connected");
        setCallError(null);
        setShowRetryButton(false);
        void playRemoteAudio();
        void remoteVideoRef.current?.play().catch(() => undefined);
        void applyVideoQualityToSender(videoQualityRef.current);
      };

      const syncPeerConnectionState = (targetPc: RTCPeerConnection) => {
        if (!mountedRef.current || pcRef.current !== targetPc) return;
        const connState = targetPc.connectionState;
        const iceState = targetPc.iceConnectionState;

        if (
          connState === "connected" ||
          (typeof connState !== "string" &&
            (iceState === "connected" || iceState === "completed"))
        ) {
          markConnected();
          return;
        }

        if (connState === "failed" || iceState === "failed") {
          setConnectionState("Reconnecting");
          if (!iceRestartAttemptedRef.current) {
            iceRestartAttemptedRef.current = true;
            if (isOffererRef.current) {
              void sendOfferWithOrdering(targetPc, { iceRestart: true }).catch(() => {
                if (mountedRef.current) {
                  setCallError("Connection interrupted. Please check your internet or rejoin.");
                }
              });
            } else {
              void enqueueSignal({ type: "request-offer" });
            }
          }
          return;
        }

        if (connState === "disconnected" || iceState === "disconnected") {
          setConnectionState("Reconnecting");
          return;
        }

        if (connState === "connecting") {
          setConnectionState("Connecting");
        }
      };

      const attachDataChannel = (channel: RTCDataChannel) => {
        dataChannelRef.current = channel;
        channel.onopen = () => {
          if (!mountedRef.current || pcRef.current !== pc) return;
          syncPeerConnectionState(pc);
          if (
            pc.connectionState === "connected" ||
            pc.iceConnectionState === "connected" ||
            pc.iceConnectionState === "completed"
          ) {
            markConnected();
          }
        };
        channel.onmessage = (event) => {
          if (!mountedRef.current || typeof event.data !== "string") return;
          try {
            const parsed = JSON.parse(event.data) as {
              type?: string;
              emoji?: string;
              senderName?: string;
            };
            if (parsed.type === "reaction" && parsed.emoji) {
              spawnFloatingReaction(parsed.emoji, parsed.senderName || peerName);
            }
          } catch {
            // Ignore malformed data channel payloads
          }
        };
      };

      if (mode === "offerer") {
        // Lightweight DataChannel ensures SCTP/DTLS completes reliably even on zero-track calls.
        attachDataChannel(pc.createDataChannel("consultation-sync", { ordered: true }));

        const liveAudioTrack =
          localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
        if (liveAudioTrack) {
          pc.addTransceiver(liveAudioTrack, {
            direction: "sendrecv",
            streams: localStreamRef.current ? [localStreamRef.current] : [],
          });
        } else {
          pc.addTransceiver("audio", { direction: "sendrecv" });
        }

        const outVideoTrack = getOutboundVideoTrack();
        const videoStream = screenSharingRef.current
          ? screenStreamRef.current
          : effectProcessorRef.current
            ? effectProcessorRef.current.stream
            : localStreamRef.current;

        if (outVideoTrack) {
          pc.addTransceiver(outVideoTrack, {
            direction: "sendrecv",
            streams: videoStream ? [videoStream] : [],
          });
        } else {
          pc.addTransceiver("video", { direction: "sendrecv" });
        }
      } else {
        pc.ondatachannel = (event) => {
          attachDataChannel(event.channel);
        };
      }

      pc.ontrack = (event) => {
        setHasRemoteStream(true);

        if (event.track.kind === "audio") {
          const audioStream = remoteAudioStreamRef.current;
          if (!audioStream) return;
          for (const existing of audioStream.getAudioTracks()) {
            if (existing.id !== event.track.id && existing.readyState === "ended") {
              audioStream.removeTrack(existing);
            }
          }
          if (!audioStream.getAudioTracks().some((t) => t.id === event.track.id)) {
            audioStream.addTrack(event.track);
          }
          setHasRemoteAudio(true);
          void playRemoteAudio();

          event.track.onunmute = () => {
            if (!mountedRef.current) return;
            setHasRemoteAudio(true);
            void playRemoteAudio();
          };
          event.track.onended = () => {
            if (!mountedRef.current) return;
            setHasRemoteAudio(false);
          };
          return;
        }

        const videoStream = remoteVideoStreamRef.current;
        if (!videoStream) return;
        if (!videoStream.getVideoTracks().some((t) => t.id === event.track.id)) {
          videoStream.addTrack(event.track);
        }
        attachRemoteVideoStream();

        if (!event.track.muted) {
          setHasRemoteVideo(true);
        }
        event.track.onunmute = () => {
          if (!mountedRef.current) return;
          setHasRemoteVideo(true);
          attachRemoteVideoStream();
        };
        event.track.onmute = () => {
          if (!mountedRef.current) return;
          if (!remoteVideoRef.current?.videoWidth) {
            setHasRemoteVideo(false);
          }
        };
        event.track.onended = () => {
          if (!mountedRef.current) return;
          setHasRemoteVideo(false);
        };
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const json = event.candidate.toJSON();
        if (settingLocalDescriptionRef.current) {
          bufferedLocalIceRef.current.push(json);
          return;
        }
        void enqueueSignal({
          type: "ice-candidate",
          candidate: json,
        });
      };

      pc.onconnectionstatechange = () => syncPeerConnectionState(pc);
      pc.oniceconnectionstatechange = () => syncPeerConnectionState(pc);

      return pc;
    },
    [
      applyVideoQualityToSender,
      attachRemoteVideoStream,
      closePeerConnection,
      enqueueSignal,
      getOutboundVideoTrack,
      peerName,
      playRemoteAudio,
      sendOfferWithOrdering,
      spawnFloatingReaction,
    ],
  );

  const retryConnection = useCallback(async () => {
    const pc = pcRef.current;
    if (!mountedRef.current || stageRef.current !== "in-call") return;
    if (pc?.connectionState === "connected") {
      setConnectionState("Connected");
      setShowRetryButton(false);
      return;
    }
    setCallError(null);
    setConnectionState("Connecting");
    if (isOffererRef.current || role === "doctor") {
      isOffererRef.current = true;
      try {
        const canRestartInPlace =
          pc &&
          pc.signalingState === "stable" &&
          pc.connectionState !== "failed" &&
          pc.connectionState !== "closed";
        const targetPc = canRestartInPlace
          ? pc
          : createPeerConnection("offerer", { preservePendingIce: !pc });
        await sendOfferWithOrdering(
          targetPc,
          canRestartInPlace ? { iceRestart: true } : undefined,
        );
      } catch {
        if (mountedRef.current) {
          setCallError("Connection interrupted. Please check your internet or rejoin.");
        }
      }
    } else {
      await enqueueSignal({ type: "request-offer" });
    }
  }, [createPeerConnection, enqueueSignal, role, sendOfferWithOrdering]);

  // Stuck-in-connecting recovery watchdog + delayed Retry button
  useEffect(() => {
    if (
      stage !== "in-call" ||
      !remotePeer ||
      waitingRoomPendingMsg ||
      (connectionState !== "Connecting" && connectionState !== "Reconnecting")
    ) {
      return;
    }
    const firstAttempt = window.setTimeout(() => {
      if (!mountedRef.current || pcRef.current?.connectionState === "connected") return;
      void retryConnection();
    }, 6_000);
    const showRetryTimer = window.setTimeout(() => {
      if (!mountedRef.current || pcRef.current?.connectionState === "connected") return;
      setShowRetryButton(true);
    }, 8_000);
    const secondAttempt = window.setTimeout(() => {
      if (!mountedRef.current || pcRef.current?.connectionState === "connected") return;
      void retryConnection();
    }, 14_000);
    return () => {
      window.clearTimeout(firstAttempt);
      window.clearTimeout(showRetryTimer);
      window.clearTimeout(secondAttempt);
    };
  }, [connectionState, remotePeer, retryConnection, stage, waitingRoomPendingMsg]);

  // Built-in Next.js SSE + POST signaling lifecycle while in-call
  useEffect(() => {
    if (stage !== "in-call") return;

    const params = new URLSearchParams({
      audio: audioEnabledRef.current ? "1" : "0",
      video: videoEnabledRef.current ? "1" : "0",
      screen: screenSharingRef.current ? "1" : "0",
    });
    const streamUrl = `/api/consultation/${encodeURIComponent(roomId)}/stream?${params.toString()}`;
    const es = new EventSource(streamUrl);
    eventSourceRef.current = es;

    const parseEventData = <T,>(event: Event): T | null => {
      try {
        return JSON.parse((event as MessageEvent<string>).data) as T;
      } catch {
        return null;
      }
    };

    const sendMediaSync = () => {
      void enqueueSignal({
        type: "toggle-media",
        ...getCurrentMediaStatus(),
      });
    };

    const onRoomJoined = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ participantId?: string; peers?: PeerParticipant[] }>(event);
      if (!payload?.participantId) return;

      participantIdRef.current = payload.participantId;
      setWaitingRoomPendingMsg(null);
      setWaitingRoomRejectedMsg(null);
      setCallError(null);
      setRoomFullMessage(null);
      setShowRetryButton(false);

      const peer = payload.peers?.[0] ?? null;
      if (peer) {
        setRemotePeer(peer);
        if (peer.media) setRemoteMedia(peer.media);
        setConnectionState("Connecting");
      } else {
        setRemotePeer(null);
        setConnectionState("Waiting");
      }
      sendMediaSync();
    };

    const onWaitingPending = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ participantId?: string; message?: string }>(event);
      if (payload?.participantId) {
        participantIdRef.current = payload.participantId;
      }
      setWaitingRoomPendingMsg(payload?.message || "Waiting for the doctor to approve your entry...");
      setConnectionState("Waiting");
    };

    const onWaitingStatus = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ enabled?: boolean }>(event);
      if (typeof payload?.enabled === "boolean") {
        setWaitingRoomEnabled(payload.enabled);
      }
    };

    const onKnockRequest = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ participant?: WaitingKnock }>(event);
      const participant = payload?.participant;
      if (!participant) return;
      setKnockRequests((prev) =>
        prev.some((p) => p.participantId === participant.participantId)
          ? prev
          : [...prev, participant],
      );
    };

    const onWaitingRejected = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ message?: string }>(event);
      participantIdRef.current = null;
      setWaitingRoomPendingMsg(null);
      setWaitingRoomRejectedMsg(payload?.message || "The doctor declined this request to join.");
      setConnectionState("Ended");
      setStage("ended");
      es.close();
    };

    const onRoomFull = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ message?: string }>(event);
      participantIdRef.current = null;
      setRoomFullMessage(payload?.message || "This consultation room already has 2 participants.");
      setShowRetryButton(false);
      setConnectionState("Ended");
      es.close();
    };

    const onUserJoined = async (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ peer?: PeerParticipant }>(event);
      const peer = payload?.peer;
      if (!peer) return;

      setKnockRequests((prev) => prev.filter((item) => item.participantId !== peer.participantId));
      isOffererRef.current = true;
      iceRestartAttemptedRef.current = false;
      setShowRetryButton(false);
      setRemotePeer(peer);
      if (peer.media) setRemoteMedia(peer.media);
      setConnectionState("Connecting");
      try {
        const pc = createPeerConnection("offerer");
        const sent = await sendOfferWithOrdering(pc);
        if (!sent && mountedRef.current) {
          setCallError("Failed to send video offer. Check your connection and try rejoining.");
        }
        sendMediaSync();
      } catch (err) {
        console.error("Failed creating WebRTC offer", err);
        setCallError("Failed to start the video handshake. Try rejoining.");
      }
    };

    const onOffer = async (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ sdp?: RTCSessionDescriptionInit }>(event);
      if (!payload?.sdp) return;

      const isPolite = role === "patient";
      const existingPc = pcRef.current;
      if (existingPc?.connectionState !== "connected") {
        setConnectionState("Connecting");
      }

      try {
        const shouldCreateNew =
          !existingPc ||
          existingPc.signalingState === "closed" ||
          existingPc.connectionState === "failed";
        const pc = shouldCreateNew
          ? createPeerConnection("answerer", { preservePendingIce: !existingPc })
          : existingPc;

        if (pc.signalingState !== "stable") {
          if (!isPolite) return;
          await pc.setLocalDescription({ type: "rollback" });
        }

        isOffererRef.current = false;
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));

        const liveAudioTrack =
          localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
        const audioTransceiver = getTransceiverByKind(pc, "audio");
        if (audioTransceiver) {
          audioTransceiver.direction = "sendrecv";
          await audioTransceiver.sender.replaceTrack(liveAudioTrack).catch(() => undefined);
        }

        const outVideoTrack = getOutboundVideoTrack();
        const videoTransceiver = getTransceiverByKind(pc, "video");
        if (videoTransceiver) {
          videoTransceiver.direction = "sendrecv";
          await videoTransceiver.sender.replaceTrack(outVideoTrack).catch(() => undefined);
        }

        await flushPendingIce(pc);

        settingLocalDescriptionRef.current = true;
        bufferedLocalIceRef.current = [];
        let sent = false;
        try {
          const answer = await pc.createAnswer();
          let localAnswer: RTCSessionDescriptionInit = safeOptimizeDescription(answer);
          try {
            await pc.setLocalDescription(localAnswer);
          } catch {
            localAnswer = answer;
            await pc.setLocalDescription(answer);
          }
          const answerPromise = enqueueSignal({ type: "answer", sdp: pc.localDescription });
          settingLocalDescriptionRef.current = false;
          const queuedLocalIce = bufferedLocalIceRef.current;
          bufferedLocalIceRef.current = [];
          for (const candidate of queuedLocalIce) {
            void enqueueSignal({ type: "ice-candidate", candidate });
          }
          sent = await answerPromise;
        } catch (answerErr) {
          settingLocalDescriptionRef.current = false;
          bufferedLocalIceRef.current = [];
          throw answerErr;
        }

        if (!sent && mountedRef.current) {
          setCallError("Failed to respond to video offer. Check your connection.");
        }
        sendMediaSync();
      } catch (err) {
        console.error("Failed handling WebRTC offer", err);
        setCallError("Failed to connect to the other participant.");
      }
    };

    const onRequestOffer = async () => {
      if (!mountedRef.current) return;
      isOffererRef.current = true;
      iceRestartAttemptedRef.current = false;
      setConnectionState((current) => (current === "Connected" ? current : "Connecting"));
      try {
        const existingPc = pcRef.current;
        const canRestartInPlace =
          existingPc &&
          existingPc.signalingState === "stable" &&
          existingPc.connectionState !== "failed" &&
          existingPc.connectionState !== "closed";
        const pc = canRestartInPlace
          ? existingPc
          : createPeerConnection("offerer", { preservePendingIce: !existingPc });
        const sent = await sendOfferWithOrdering(
          pc,
          canRestartInPlace ? { iceRestart: true } : undefined,
        );
        if (!sent && mountedRef.current) {
          setCallError("Failed to send video offer. Check your connection and try rejoining.");
        }
        sendMediaSync();
      } catch (err) {
        console.error("Failed recreating WebRTC offer", err);
        setCallError("Failed to start the video handshake. Try rejoining.");
      }
    };

    const onAnswer = async (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ sdp?: RTCSessionDescriptionInit }>(event);
      if (!payload?.sdp || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingIce(pcRef.current);
      } catch (err) {
        console.error("Failed handling WebRTC answer", err);
      }
    };

    const onIceCandidate = async (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ candidate?: RTCIceCandidateInit }>(event);
      if (!payload?.candidate) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // Ignore stale
        }
      } else {
        pendingIceRef.current.push(payload.candidate);
      }
    };

    const onToggleMedia = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<Partial<MediaStatus>>(event);
      if (!payload) return;
      setRemoteMedia((prev) => ({
        audioEnabled: typeof payload.audioEnabled === "boolean" ? payload.audioEnabled : prev.audioEnabled,
        videoEnabled: typeof payload.videoEnabled === "boolean" ? payload.videoEnabled : prev.videoEnabled,
        screenSharing: typeof payload.screenSharing === "boolean" ? payload.screenSharing : prev.screenSharing,
      }));
      if (payload.audioEnabled === true) void playRemoteAudio();
    };

    const onReaction = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ emoji?: string; senderName?: string }>(event);
      if (!payload?.emoji) return;
      spawnFloatingReaction(payload.emoji, payload.senderName || peerName);
    };

    const onChatMessage = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{
        id?: string;
        text?: string;
        senderName?: string;
        senderRole?: "doctor" | "patient";
        sentAt?: string;
      }>(event);
      if (!payload?.text || !payload.id) return;
      const msg: CallChatMessage = {
        id: payload.id,
        text: payload.text,
        senderName: payload.senderName || peerName,
        senderRole: payload.senderRole || peerRole,
        isSelf: false,
        sentAt: payload.sentAt || new Date().toISOString(),
      };
      setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      if (!drawerOpenRef.current || drawerTabRef.current !== "chat") {
        setUnreadChatCount((prev) => prev + 1);
      }
    };

    const onRecordingStatus = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{
        isRecording?: boolean;
        recorderName?: string;
        recorderRole?: "doctor" | "patient";
      }>(event);
      if (!payload) return;
      if (payload.isRecording) {
        setRemoteRecording({
          name: payload.recorderName || peerName,
          role: payload.recorderRole || peerRole,
        });
      } else {
        setRemoteRecording(null);
      }
    };

    const onUserLeft = () => {
      if (!mountedRef.current) return;
      closePeerConnection();
      setRemotePeer(null);
      setRemoteRecording(null);
      setShowRetryButton(false);
      setConnectionState("Waiting");
    };

    es.addEventListener("room-joined", onRoomJoined);
    es.addEventListener("waiting-room-pending", onWaitingPending);
    es.addEventListener("waiting-room-status", onWaitingStatus);
    es.addEventListener("knock-request", onKnockRequest);
    es.addEventListener("waiting-room-rejected", onWaitingRejected);
    es.addEventListener("room-full", onRoomFull);
    es.addEventListener("user-joined", onUserJoined);
    es.addEventListener("offer", onOffer);
    es.addEventListener("answer", onAnswer);
    es.addEventListener("ice-candidate", onIceCandidate);
    es.addEventListener("toggle-media", onToggleMedia);
    es.addEventListener("request-offer", onRequestOffer);
    es.addEventListener("reaction", onReaction);
    es.addEventListener("chat-message", onChatMessage);
    es.addEventListener("recording-status", onRecordingStatus);
    es.addEventListener("user-left", onUserLeft);

    es.onerror = () => {
      if (!mountedRef.current) return;
      if (es.readyState === EventSource.CLOSED) {
        setCallError("Consultation signaling disconnected. Please refresh or rejoin.");
        if (pcRef.current?.connectionState !== "connected") setConnectionState("Reconnecting");
      } else if (es.readyState === EventSource.CONNECTING) {
        if (pcRef.current?.connectionState !== "connected") setConnectionState("Reconnecting");
      }
    };

    const onPageHide = () => {
      const activeParticipantId = participantIdRef.current;
      if (!activeParticipantId) return;
      participantIdRef.current = null;
      sendLeaveBeacon(activeParticipantId);
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.removeEventListener("pagehide", onPageHide);
      const activeParticipantId = participantIdRef.current;
      participantIdRef.current = null;
      signalQueueRef.current = Promise.resolve();
      if (activeParticipantId) sendLeaveBeacon(activeParticipantId);
      es.removeEventListener("room-joined", onRoomJoined);
      es.removeEventListener("waiting-room-pending", onWaitingPending);
      es.removeEventListener("waiting-room-status", onWaitingStatus);
      es.removeEventListener("knock-request", onKnockRequest);
      es.removeEventListener("waiting-room-rejected", onWaitingRejected);
      es.removeEventListener("room-full", onRoomFull);
      es.removeEventListener("user-joined", onUserJoined);
      es.removeEventListener("offer", onOffer);
      es.removeEventListener("answer", onAnswer);
      es.removeEventListener("ice-candidate", onIceCandidate);
      es.removeEventListener("toggle-media", onToggleMedia);
      es.removeEventListener("request-offer", onRequestOffer);
      es.removeEventListener("reaction", onReaction);
      es.removeEventListener("chat-message", onChatMessage);
      es.removeEventListener("recording-status", onRecordingStatus);
      es.removeEventListener("user-left", onUserLeft);
      es.close();
      if (eventSourceRef.current === es) eventSourceRef.current = null;
      closePeerConnection();
    };
  }, [
    closePeerConnection,
    createPeerConnection,
    enqueueSignal,
    flushPendingIce,
    getCurrentMediaStatus,
    getOutboundVideoTrack,
    peerName,
    peerRole,
    playRemoteAudio,
    role,
    roomId,
    sendLeaveBeacon,
    sendOfferWithOrdering,
    spawnFloatingReaction,
    stage,
  ]);

  const toggleAudio = useCallback(async () => {
    const liveAudioTracks =
      localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === "live") ?? [];
    if (liveAudioTracks.length === 0) {
      await acquireMedia("audio");
      return;
    }
    const next = !audioEnabledRef.current;
    for (const track of liveAudioTracks) track.enabled = next;
    audioEnabledRef.current = next;
    setAudioEnabled(next);
    emitMediaState(getCurrentMediaStatus());
  }, [acquireMedia, emitMediaState, getCurrentMediaStatus]);

  const toggleVideo = useCallback(async () => {
    const liveVideoTracks =
      localStreamRef.current?.getVideoTracks().filter((t) => t.readyState === "live") ?? [];
    if (liveVideoTracks.length === 0) {
      await acquireMedia("video");
      return;
    }
    const next = !videoEnabledRef.current;
    for (const track of liveVideoTracks) track.enabled = next;
    videoEnabledRef.current = next;
    setVideoEnabled(next);
    emitMediaState(getCurrentMediaStatus());
  }, [acquireMedia, emitMediaState, getCurrentMediaStatus]);

  const stopScreenShare = useCallback(async () => {
    const screenStream = screenStreamRef.current;
    if (screenStream) {
      for (const track of screenStream.getTracks()) {
        track.onended = null;
        track.stop();
      }
      screenStreamRef.current = null;
    }

    if (mixedAudioCleanupRef.current) {
      mixedAudioCleanupRef.current();
      mixedAudioCleanupRef.current = null;
    }

    const rawMicTrack =
      localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
    const audioTransceiver = getTransceiverByKind(pcRef.current, "audio");
    if (audioTransceiver) {
      await audioTransceiver.sender.replaceTrack(rawMicTrack).catch(() => undefined);
    }

    const rawCamTrack =
      localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
    if (rawCamTrack && activeEffectRef.current !== "none" && !effectProcessorRef.current) {
      effectProcessorRef.current = createVideoEffectProcessor(rawCamTrack, activeEffectRef.current);
    }
    const outVideoTrack = effectProcessorRef.current?.track ?? rawCamTrack;
    const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
    if (videoTransceiver) {
      await videoTransceiver.sender.replaceTrack(outVideoTrack).catch(() => undefined);
    }

    screenSharingRef.current = false;
    setScreenSharing(false);
    attachLocalStream(getCurrentLocalVideoStream());
    emitMediaState(getCurrentMediaStatus());
  }, [attachLocalStream, emitMediaState, getCurrentLocalVideoStream, getCurrentMediaStatus]);

  const toggleScreenShare = useCallback(async () => {
    if (screenSharingRef.current) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCallError("Screen sharing is not supported on this browser.");
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices
        .getDisplayMedia({ video: true, audio: true })
        .catch(() => navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }));

      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) {
        stopStreamTracks(displayStream);
        return;
      }

      // Pause canvas video effect while sharing screen for crisp raw screen resolution
      stopEffectProcessor();
      screenStreamRef.current = displayStream;

      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
        await videoTransceiver.sender.replaceTrack(screenTrack).catch(() => undefined);
      }

      // Screen Sharing with Audio: mix mic + display system audio seamlessly
      const displayAudioTrack = displayStream.getAudioTracks()[0] ?? null;
      if (displayAudioTrack) {
        const rawMicTrack =
          localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
        const mixed = createMixedAudioStream(rawMicTrack, displayAudioTrack);
        if (mixed) {
          mixedAudioCleanupRef.current = mixed.cleanup;
          const audioTransceiver = getTransceiverByKind(pcRef.current, "audio");
          if (audioTransceiver) {
            audioTransceiver.direction = "sendrecv";
            await audioTransceiver.sender.replaceTrack(mixed.track).catch(() => undefined);
          }
        }
      }

      screenTrack.onended = () => {
        void stopScreenShare();
      };

      screenSharingRef.current = true;
      setScreenSharing(true);
      attachLocalStream(displayStream);
      emitMediaState(getCurrentMediaStatus());
    } catch {
      // User cancelled picker
    }
  }, [attachLocalStream, emitMediaState, getCurrentMediaStatus, stopEffectProcessor, stopScreenShare, stopStreamTracks]);

  const switchCamera = useCallback(async () => {
    if (screenSharingRef.current) return;
    const nextFacing: "user" | "environment" = facingMode === "user" ? "environment" : "user";
    try {
      const newStream = await navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { exact: nextFacing } }, audio: false })
        .catch(() =>
          navigator.mediaDevices.getUserMedia({ video: { facingMode: nextFacing }, audio: false }),
        );
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = videoEnabledRef.current;

      const currentStream = localStreamRef.current;
      if (currentStream) {
        for (const oldTrack of currentStream.getVideoTracks()) {
          currentStream.removeTrack(oldTrack);
          oldTrack.stop();
        }
        currentStream.addTrack(newVideoTrack);
      } else {
        localStreamRef.current = newStream;
      }

      stopEffectProcessor();
      if (activeEffectRef.current !== "none") {
        effectProcessorRef.current = createVideoEffectProcessor(
          newVideoTrack,
          activeEffectRef.current,
        );
      }

      const outVideoTrack = effectProcessorRef.current?.track ?? newVideoTrack;
      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
        await videoTransceiver.sender.replaceTrack(outVideoTrack).catch(() => undefined);
      }

      setHasCameraAccess(true);
      setFacingMode(nextFacing);
      attachLocalStream(getCurrentLocalVideoStream());
    } catch {
      setCallError("Could not switch camera on this device.");
    }
  }, [attachLocalStream, facingMode, getCurrentLocalVideoStream, stopEffectProcessor]);

  const handleSelectEffect = useCallback(
    async (nextEffect: VideoEffectId) => {
      setActiveEffect(nextEffect);
      activeEffectRef.current = nextEffect;
      if (screenSharingRef.current) return;

      const rawCamTrack =
        localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
      if (!rawCamTrack) return;

      let outTrack: MediaStreamTrack = rawCamTrack;
      if (nextEffect === "none") {
        stopEffectProcessor();
      } else if (effectProcessorRef.current) {
        effectProcessorRef.current.setEffect(nextEffect);
        outTrack = effectProcessorRef.current.track;
      } else {
        const processor = createVideoEffectProcessor(rawCamTrack, nextEffect);
        effectProcessorRef.current = processor;
        if (processor) outTrack = processor.track;
      }

      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver) {
        await videoTransceiver.sender.replaceTrack(outTrack).catch(() => undefined);
      }
      attachLocalStream(getCurrentLocalVideoStream());
    },
    [attachLocalStream, getCurrentLocalVideoStream, stopEffectProcessor],
  );

  const handleQualityChange = useCallback(
    async (preset: VideoQualityPreset) => {
      setVideoQuality(preset);
      videoQualityRef.current = preset;
      await applyVideoQualityToSender(preset);
    },
    [applyVideoQualityToSender],
  );

  const handleNoiseSuppressionChange = useCallback(async (enabled: boolean) => {
    setNoiseSuppression(enabled);
    noiseSuppressionRef.current = enabled;
    const micTrack =
      localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
    if (micTrack) {
      await micTrack
        .applyConstraints({
          noiseSuppression: enabled,
          echoCancellation: true,
          autoGainControl: true,
        })
        .catch(() => undefined);
    }
  }, []);

  const handleToggleWaitingRoom = useCallback(
    async (enabled: boolean) => {
      setWaitingRoomEnabled(enabled);
      await enqueueSignal({ type: "set-waiting-room", enabled });
    },
    [enqueueSignal],
  );

  const handleAdmitKnock = useCallback(
    async (participantId: string) => {
      setKnockRequests((prev) => prev.filter((k) => k.participantId !== participantId));
      await enqueueSignal({ type: "admit-participant", targetParticipantId: participantId });
    },
    [enqueueSignal],
  );

  const handleRejectKnock = useCallback(
    async (participantId: string) => {
      setKnockRequests((prev) => prev.filter((k) => k.participantId !== participantId));
      await enqueueSignal({ type: "reject-participant", targetParticipantId: participantId });
    },
    [enqueueSignal],
  );

  const handleSendReaction = useCallback(
    (emoji: string) => {
      setShowReactionsPicker(false);
      spawnFloatingReaction(emoji, "You");
      const dc = dataChannelRef.current;
      if (dc && dc.readyState === "open") {
        try {
          dc.send(JSON.stringify({ type: "reaction", emoji, senderName: selfName }));
        } catch {
          // Fallback to SSE relay
        }
      }
      void enqueueSignal({ type: "reaction", emoji });
    },
    [enqueueSignal, selfName, spawnFloatingReaction],
  );

  const handleSendChatMessage = useCallback(
    (text: string) => {
      const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const msg: CallChatMessage = {
        id,
        text,
        senderName: selfName,
        senderRole: role,
        isSelf: true,
        sentAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, msg]);
      void enqueueSignal({ type: "chat-message", id, text });
    },
    [enqueueSignal, role, selfName],
  );

  const handleCopyCallLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/consultation/${encodeURIComponent(roomId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCallLink(true);
      window.setTimeout(() => {
        if (mountedRef.current) setCopiedCallLink(false);
      }, 2200);
    } catch {
      setCallError(`Copy this call link manually: ${url}`);
    }
  }, [roomId]);

  const toggleBrowserPip = useCallback(async () => {
    if (typeof document === "undefined") return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setPipActive(false);
        return;
      }
      const targetVideo =
        (remoteVideoRef.current && remoteVideoRef.current.readyState >= 2
          ? remoteVideoRef.current
          : localVideoRef.current) ?? null;
      if (targetVideo && typeof targetVideo.requestPictureInPicture === "function") {
        await targetVideo.requestPictureInPicture();
        setPipActive(true);
      } else {
        setCallError("Browser Picture-in-Picture is not supported on this video right now.");
      }
    } catch {
      setCallError("Turn on a video stream before opening Picture-in-Picture.");
    }
  }, []);

  const toggleSpeaker = useCallback(() => {
    const nextMuted = !speakerMutedRef.current;
    speakerMutedRef.current = nextMuted;
    setSpeakerMuted(nextMuted);
    if (remoteAudioRef.current) remoteAudioRef.current.muted = nextMuted;
    if (!nextMuted) void playRemoteAudio();
  }, [playRemoteAudio]);

  const openDrawer = useCallback((tab: DrawerTab) => {
    if (drawerOpenRef.current && drawerTabRef.current === tab) {
      setDrawerOpen(false);
      return;
    }
    setDrawerTab(tab);
    setDrawerOpen(true);
    setShowReactionsPicker(false);
    setShowRemoteMenu(false);
    if (tab === "chat") setUnreadChatCount(0);
  }, []);

  // Draggable Floating PiP pointer handlers (mouse + touch smooth drag)
  const handlePipPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
    const container = stageContainerRef.current;
    const pip = pipRef.current;
    if (!container || !pip) return;

    const containerRect = container.getBoundingClientRect();
    const pipRect = pip.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pipRect.left - containerRect.left,
      originY: pipRect.top - containerRect.top,
      moved: false,
    };
    pip.setPointerCapture(event.pointerId);
    setIsDraggingPip(true);
  }, []);

  const handlePipPointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const container = stageContainerRef.current;
    const pip = pipRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !container || !pip) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const containerRect = container.getBoundingClientRect();
    const pipRect = pip.getBoundingClientRect();
    const maxX = Math.max(8, containerRect.width - pipRect.width - 8);
    const maxY = Math.max(8, containerRect.height - pipRect.height - 8);
    setPipPos({
      x: Math.min(Math.max(8, drag.originX + dx), maxX),
      y: Math.min(Math.max(8, drag.originY + dy), maxY),
    });
  }, []);

  const handlePipPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    setIsDraggingPip(false);
    try {
      pipRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if already released
    }
  }, []);

  // Remote tile long-press (500ms) opens quick Mute / Message / Swap menu
  const handleRemoteLongPressStart = useCallback(() => {
    if (!remotePeer) return;
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setShowRemoteMenu(true);
    }, 500);
  }, [remotePeer]);

  const handleRemoteLongPressEnd = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleJoinCall = useCallback(() => {
    setCallError(null);
    setRoomFullMessage(null);
    setWaitingRoomPendingMsg(null);
    setWaitingRoomRejectedMsg(null);
    setDurationSeconds(0);
    setConnectionState("Waiting");
    setShowRetryButton(false);
    setAudioPlaybackBlocked(false);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = speakerMutedRef.current;
      void remoteAudioRef.current.play().catch(() => undefined);
    }
    setStage("in-call");
  }, []);

  const stopAndUploadRecording = useCallback(async () => {
    const activeRecorder = recorderRef.current;
    if (!activeRecorder) return;
    recorderRef.current = null;
    setIsRecording(false);
    setRecordingSaving(true);
    setRecordingNotice({
      tone: "info",
      text: "Saving recording securely...",
    });
    void enqueueSignal({ type: "recording-status", isRecording: false });

    try {
      const clip = await activeRecorder.stop();
      const ext = clip.mimeType.includes("mp4") ? "mp4" : "webm";
      const fileName = `${appointmentCode}-${role}-${Date.now()}.${ext}`;
      const formData = new FormData();
      formData.append("file", new File([clip.blob], fileName, { type: clip.mimeType }));
      formData.append("durationSeconds", String(clip.durationSeconds));

      const response = await fetch(
        `/api/consultation/${encodeURIComponent(roomId)}/recordings`,
        { method: "POST", body: formData },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        recording?: { id: string };
      } | null;

      if (!mountedRef.current) return;

      if (!response.ok || !data?.recording) {
        const localUrl = URL.createObjectURL(clip.blob);
        setRecordingNotice({
          tone: "error",
          text: data?.error ?? "Upload failed. You can download your recording locally.",
          downloadUrl: localUrl,
          fileName,
        });
        return;
      }

      setRecordingNotice({
        tone: "success",
        text:
          role === "doctor"
            ? "Recording saved — visible to both you and the patient on the appointment page."
            : "Recording saved privately — visible ONLY to you on your appointment page.",
        downloadUrl: recordingStreamUrl(roomId, data.recording.id, { download: true }),
        fileName,
      });
    } catch {
      if (mountedRef.current) {
        setRecordingNotice({
          tone: "error",
          text: "Could not save recording. Please check your connection.",
        });
      }
    } finally {
      if (mountedRef.current) {
        setRecordingSaving(false);
        setRecordingSeconds(0);
      }
    }
  }, [appointmentCode, enqueueSignal, role, roomId]);

  const toggleRecording = useCallback(() => {
    if (!canRecord || recordingSaving) return;
    if (recorderRef.current) {
      void stopAndUploadRecording();
      return;
    }

    setRecordingNotice(null);
    const recorder = createCompositeCallRecorder({
      getPrimaryVideo: () => (swappedView ? localVideoRef.current : remoteVideoRef.current),
      getSecondaryVideo: () => (swappedView ? remoteVideoRef.current : localVideoRef.current),
      getLocalAudioTrack: () =>
        localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null,
      getRemoteAudioStream: () => remoteAudioStreamRef.current,
      getLabels: () => ({
        primary: swappedView ? selfName : peerName,
        secondary: swappedView ? peerName : selfName,
        code: appointmentCode,
      }),
      onDurationTick: (seconds) => {
        if (mountedRef.current) setRecordingSeconds(seconds);
      },
    });

    if (!recorder) {
      setRecordingNotice({
        tone: "error",
        text: "Your browser does not support in-call video recording.",
      });
      return;
    }

    recorderRef.current = recorder;
    setRecordingSeconds(0);
    setIsRecording(true);
    setRecordingNotice({
      tone: "info",
      text:
        role === "doctor"
          ? "Recording started — this video will be shared with both you and the patient."
          : "Private recording started — only you will be able to view this video.",
    });
    void enqueueSignal({ type: "recording-status", isRecording: true });
  }, [
    appointmentCode,
    canRecord,
    enqueueSignal,
    peerName,
    recordingSaving,
    role,
    selfName,
    stopAndUploadRecording,
    swappedView,
  ]);

  const handleEndCall = useCallback(async () => {
    if (recorderRef.current) {
      await stopAndUploadRecording();
    }
    fullCleanup();
    setConnectionState("Ended");
    setStage("ended");
  }, [fullCleanup, stopAndUploadRecording]);

  const peerLabel = peerRole === "doctor" ? peerName : `${peerName} (Patient)`;
  const displayMicLevel = stage !== "ended" && hasAudioAccess && audioEnabled ? micLevel : 0;
  const displayRemoteLevel =
    stage === "in-call" && remotePeer && hasRemoteAudio && remoteMedia.audioEnabled
      ? remoteAudioLevel
      : 0;
  const localIsSpeaking = displayMicLevel > 10;
  const remoteIsSpeaking = displayRemoteLevel > 10;
  const showLocalPreview = screenSharing || (videoEnabled && hasCameraAccess);
  const showRemoteVideo =
    Boolean(remotePeer) && hasRemoteVideo && (remoteMedia.videoEnabled || remoteMedia.screenSharing);

  // Dynamic placement classes so EITHER video can be large (Main Stage) or small (Draggable Floating PiP)
  const remoteContainerClass = swappedView
    ? cn(
        "h-full w-full overflow-hidden rounded-2xl bg-[#111b21]",
        remoteIsSpeaking && "ring-2 ring-[#00a884]",
      )
    : cn(
        "relative h-full w-full overflow-hidden rounded-3xl bg-[#0e1a20]",
        remoteIsSpeaking && "ring-2 ring-[#00a884]",
      );

  const localContainerClass = swappedView
    ? cn(
        "relative h-full w-full overflow-hidden rounded-3xl bg-[#0e1a20]",
        localIsSpeaking && "ring-2 ring-[#00a884]",
      )
    : cn(
        "h-full w-full overflow-hidden rounded-2xl bg-[#111b21]",
        localIsSpeaking && "ring-2 ring-[#00a884]",
      );

  const renderRemoteTile = (asPip: boolean) => (
    <div
      className={remoteContainerClass}
      onDoubleClick={() => {
        if (asPip) setSwappedView((prev) => !prev);
      }}
      onPointerCancel={handleRemoteLongPressEnd}
      onPointerDown={asPip ? undefined : handleRemoteLongPressStart}
      onPointerUp={handleRemoteLongPressEnd}
    >
      <video
        ref={remoteVideoRef}
        autoPlay
        className={cn(
          "h-full w-full",
          remoteMedia.screenSharing ? "bg-black object-contain" : asPip ? "object-cover" : "object-contain sm:object-cover",
          showRemoteVideo ? "opacity-100" : "opacity-0",
        )}
        muted
        onLoadedData={(event) => {
          if (event.currentTarget.videoWidth > 0 && event.currentTarget.videoHeight > 0) {
            setHasRemoteVideo(true);
          }
        }}
        onResize={(event) => {
          if (event.currentTarget.videoWidth > 0 && event.currentTarget.videoHeight > 0) {
            setHasRemoteVideo(true);
          }
        }}
        playsInline
      />

      {!showRemoteVideo ? (
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center bg-[#0e1a20] text-center",
            asPip ? "gap-1.5 p-2" : "gap-4 p-6",
          )}
        >
          {remotePeer ? (
            <AudioWaveformAvatar
              audioLevel={displayRemoteLevel}
              isSpeaking={remoteIsSpeaking}
              muted={!remoteMedia.audioEnabled}
              name={peerName}
              size={asPip ? "sm" : "lg"}
            />
          ) : (
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-[#00a884]/35 bg-[#00a884]/10">
              <span className="absolute inset-0 animate-ping rounded-full bg-[#00a884]/10" />
              <Video className="h-9 w-9 text-[#00a884]" />
            </div>
          )}

          {!asPip ? (
            <div className="max-w-sm space-y-1.5">
              <h2 className="text-lg font-bold text-white">
                {waitingRoomPendingMsg
                  ? "Waiting Room"
                  : !remotePeer
                    ? `Waiting for the ${peerRole} to join...`
                    : connectionState === "Reconnecting"
                      ? `Reconnecting to ${peerName}...`
                      : connectionState === "Connecting"
                        ? `Connecting to ${peerName}...`
                        : remoteMedia.screenSharing
                          ? `Loading ${peerName}'s shared screen...`
                          : `Connected with ${peerName}`}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-300/80">
                {waitingRoomPendingMsg ? (
                  waitingRoomPendingMsg
                ) : !remotePeer ? (
                  <>
                    Keep this window open. Video and audio will start automatically as soon as{" "}
                    <strong>{peerName}</strong> joins room <code>{appointmentCode}</code>.
                  </>
                ) : connectionState === "Connected" ? (
                  hasRemoteAudio && remoteMedia.audioEnabled
                    ? "Audio is live. Camera is off or unavailable — either side can share screen anytime."
                    : hasRemoteStream && remoteMedia.audioEnabled
                      ? "Connected — waiting for remote microphone audio."
                      : `${peerName}'s camera and microphone are currently off.`
                ) : (
                  `Establishing encrypted peer-to-peer connection with ${peerName}...`
                )}
              </p>
              {remotePeer &&
              showRetryButton &&
              (connectionState === "Connecting" || connectionState === "Reconnecting") ? (
                <button
                  className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#00a884]/50 bg-[#00a884]/20 px-4 !text-xs !font-semibold !text-white transition hover:bg-[#00a884]/35"
                  onClick={() => void retryConnection()}
                  style={{ color: "#ffffff" }}
                  type="button"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry connection</span>
                </button>
              ) : null}
            </div>
          ) : (
            <span className="max-w-full truncate text-[10px] font-medium text-zinc-200">
              {remotePeer ? peerName : "Waiting..."}
            </span>
          )}
        </div>
      ) : null}

      {remotePeer ? (
        <div
          className={cn(
            "absolute left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-0.5 font-medium text-white backdrop-blur-sm",
            asPip ? "bottom-1.5 text-[10px]" : "bottom-4 text-xs",
          )}
        >
          <span className="max-w-[140px] truncate">{peerName}</span>
          {!remoteMedia.audioEnabled ? <MicOff className="h-3 w-3 text-rose-400" /> : null}
          {remoteIsSpeaking ? (
            <span className="h-2 w-2 rounded-full bg-[#00a884] shadow-[0_0_8px_#00a884]" />
          ) : null}
        </div>
      ) : null}

      {!asPip && remotePeer ? (
        <div className="absolute right-4 top-4 z-20">
          <button
            aria-label="Participant options"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/65"
            onClick={() => setShowRemoteMenu((prev) => !prev)}
            type="button"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
          {showRemoteMenu ? (
            <div className="mt-1.5 w-48 space-y-0.5 rounded-xl border border-white/10 bg-[#111b21]/95 p-1.5 text-xs shadow-2xl backdrop-blur-md">
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-zinc-100 hover:bg-white/10"
                onClick={() => {
                  toggleSpeaker();
                  setShowRemoteMenu(false);
                }}
                type="button"
              >
                {speakerMuted ? <Volume2 className="h-3.5 w-3.5 text-[#00a884]" /> : <VolumeX className="h-3.5 w-3.5 text-amber-300" />}
                <span>{speakerMuted ? "Unmute participant" : "Mute participant"}</span>
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-zinc-100 hover:bg-white/10"
                onClick={() => openDrawer("chat")}
                type="button"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#00a884]" />
                <span>Message participant</span>
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-zinc-100 hover:bg-white/10"
                onClick={() => {
                  setSwappedView((prev) => !prev);
                  setShowRemoteMenu(false);
                }}
                type="button"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />
                <span>Swap video size</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const renderLocalTile = (asPip: boolean) => (
    <div
      className={localContainerClass}
      onDoubleClick={() => {
        if (asPip) setSwappedView((prev) => !prev);
      }}
    >
      <video
        ref={localVideoRef}
        autoPlay
        className={cn(
          "h-full w-full",
          screenSharing ? "bg-black object-contain" : "object-cover",
          facingMode === "user" && !screenSharing && "-scale-x-100",
          showLocalPreview ? "opacity-100" : "opacity-0",
        )}
        muted
        playsInline
      />
      {!showLocalPreview ? (
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center bg-[#0e1a20] text-zinc-200",
            asPip ? "gap-1 p-2" : "gap-3 p-6",
          )}
        >
          <AudioWaveformAvatar
            audioLevel={displayMicLevel}
            isSpeaking={localIsSpeaking}
            muted={!audioEnabled || !hasAudioAccess}
            name={selfName}
            size={asPip ? "sm" : "lg"}
          />
          <span className={cn("font-medium text-zinc-300", asPip ? "text-[10px]" : "text-sm")}>
            {asPip ? "You" : `${selfName} (You)`}
          </span>
        </div>
      ) : (
        <span
          className={cn(
            "absolute left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 font-medium text-white backdrop-blur-sm",
            asPip ? "bottom-1.5 text-[10px]" : "bottom-4 text-xs",
          )}
        >
          <span>{screenSharing ? "Your screen" : "You"}</span>
          {activeEffect !== "none" && !screenSharing ? (
            <Sparkles className="h-3 w-3 text-[#00a884]" />
          ) : null}
          {localIsSpeaking ? (
            <span className="h-1.5 w-1.5 rounded-full bg-[#00a884]" />
          ) : null}
        </span>
      )}
    </div>
  );

  if (stage === "ended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b141a] p-6 text-white">
        <div className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-[#111b21] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00a884]/15 text-[#00a884] ring-1 ring-[#00a884]/30">
            <PhoneOff className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-white">
              {roomFullMessage
                ? "Consultation Room Full"
                : waitingRoomRejectedMsg
                  ? "Entry Declined"
                  : "Consultation Ended"}
            </h1>
            <p className="text-sm text-zinc-300">
              {roomFullMessage
                ? roomFullMessage
                : waitingRoomRejectedMsg
                  ? waitingRoomRejectedMsg
                  : `Appointment ${appointmentCode} · Duration ${formatDuration(durationSeconds)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-5 !text-sm !font-semibold !text-white transition hover:bg-white/15"
              href={returnHref}
              style={{ color: "#ffffff" }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to Appointment</span>
            </Link>
            {doctorPatientChartHref ? (
              <Link
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#00a884] px-5 !text-sm !font-semibold !text-[#0b141a] transition hover:bg-[#06cf9c]"
                href={doctorPatientChartHref}
              >
                <ClipboardList className="h-4 w-4" />
                <span>Write Prescription</span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (stage === "lobby") {
    return (
      <div className="flex min-h-screen flex-col bg-[#0b141a] text-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#111b21] px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00a884]/20 text-[#00a884] ring-1 ring-[#00a884]/30">
              <Video className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">Holy Life Video Consultation</p>
              <p className="text-xs text-zinc-400">
                {appointmentCode} · {departmentName} · {dateLabel} ({timeLabel})
              </p>
            </div>
          </div>
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 !text-xs !font-semibold !text-white transition hover:bg-white/10"
            href={returnHref}
            style={{ color: "#ffffff" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        </header>

        <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:px-8">
          <div className="space-y-3">
            <div className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-[#111b21] shadow-2xl">
              <video
                ref={localVideoRef}
                autoPlay
                className={cn(
                  "h-full w-full object-cover",
                  facingMode === "user" && "-scale-x-100",
                  !videoEnabled || !hasCameraAccess ? "opacity-0" : "opacity-100",
                )}
                muted
                playsInline
              />

              {!videoEnabled || !hasCameraAccess ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 pb-20 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-emerald-200">
                    {mediaError ? (
                      <AlertTriangle className="h-6 w-6 text-amber-300" />
                    ) : (
                      <VideoOff className="h-6 w-6" />
                    )}
                  </span>
                  <div className="max-w-sm space-y-1.5">
                    <p className="text-sm font-semibold text-white">
                      {isRequestingMedia
                        ? "Requesting camera & microphone permission..."
                        : mediaError
                          ? mediaError.title
                          : "Camera is turned off"}
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      {micStatus.permission === "denied" || camStatus.permission === "denied"
                        ? "Your browser previously blocked Camera/Mic for this site. Allow Camera & Microphone in site settings, then click Allow Camera & Mic."
                        : mediaError
                          ? mediaError.message
                          : "You can still join with audio only or turn your camera back on anytime."}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3">
                <button
                  aria-label={audioEnabled ? "Mute microphone" : "Unmute microphone"}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border transition",
                    audioEnabled && hasAudioAccess
                      ? "border-white/20 bg-black/55 !text-white hover:bg-black/75"
                      : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
                  )}
                  onClick={() => void toggleAudio()}
                  style={{ color: "#ffffff" }}
                  type="button"
                >
                  {audioEnabled && hasAudioAccess ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </button>
                <button
                  aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border transition",
                    videoEnabled && hasCameraAccess
                      ? "border-white/20 bg-black/55 !text-white hover:bg-black/75"
                      : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
                  )}
                  onClick={() => void toggleVideo()}
                  style={{ color: "#ffffff" }}
                  type="button"
                >
                  {videoEnabled && hasCameraAccess ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
                </button>
                {!hasCameraAccess || !hasAudioAccess ? (
                  <button
                    className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#00a884] px-4 !text-xs !font-bold !text-[#0b141a] hover:bg-[#06cf9c] disabled:opacity-60"
                    disabled={isRequestingMedia}
                    onClick={() => void acquireMedia("both")}
                    type="button"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", isRequestingMedia && "animate-spin")} />
                    <span>{isRequestingMedia ? "Requesting..." : "Allow Camera & Mic"}</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-400">
              <Lock className="h-3.5 w-3.5 text-[#00a884]" />
              <span>End-to-end encrypted with DTLS-SRTP. No recordings are stored.</span>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-white/10 bg-[#111b21] p-6 shadow-2xl sm:p-7">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00a884]/35 bg-[#00a884]/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5 text-[#00a884]" />
                <span>End-to-end encrypted · QuickHD</span>
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {role === "doctor" ? "Ready to start consultation?" : "Ready to join your doctor?"}
              </h1>
              <p className="text-sm text-zinc-300">
                {role === "doctor" ? `Patient: ${peerName}` : `${peerName} · ${specialty}`}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-[#0b141a]/70 p-4 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span>Consultation ID</span>
                <code className="font-mono font-semibold text-white">{appointmentCode}</code>
              </div>
              <div className="flex items-center justify-between">
                <span>Joining as</span>
                <span className="font-semibold text-white">
                  {selfName} ({role === "doctor" ? "Doctor" : "Patient"})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Schedule</span>
                <span className="font-medium text-white">
                  {dateLabel} · {timeLabel}
                </span>
              </div>
            </div>

            {hasAudioAccess ? (
              <div className="space-y-1.5 rounded-2xl border border-white/10 bg-[#0b141a]/70 p-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                    {audioEnabled ? (
                      <Mic className="h-3.5 w-3.5 text-[#00a884]" />
                    ) : (
                      <MicOff className="h-3.5 w-3.5 text-rose-300" />
                    )}
                    <span>{audioEnabled ? "Speak to test mic" : "Microphone muted"}</span>
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {audioEnabled ? (displayMicLevel > 8 ? "Voice detected" : "Listening...") : "Muted"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-100",
                      displayMicLevel > 8 ? "bg-[#00a884]" : "bg-[#00a884]/40",
                    )}
                    style={{
                      width: `${audioEnabled ? Math.max(displayMicLevel > 0 ? 4 : 0, displayMicLevel) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#202c33] px-3 text-xs font-medium text-zinc-100 transition hover:bg-white/10"
                onClick={() => void handleCopyCallLink()}
                type="button"
              >
                {copiedCallLink ? <Check className="h-3.5 w-3.5 text-[#00a884]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCallLink ? "Call link copied" : "Copy call link"}</span>
              </button>
              {role === "doctor" ? (
                <button
                  aria-pressed={waitingRoomEnabled}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
                    waitingRoomEnabled
                      ? "border-[#00a884] bg-[#00a884]/20 text-emerald-100"
                      : "border-white/15 bg-[#202c33] text-zinc-300 hover:bg-white/10",
                  )}
                  onClick={() => setWaitingRoomEnabled((prev) => !prev)}
                  type="button"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{waitingRoomEnabled ? "Approval ON" : "Waiting Room"}</span>
                </button>
              ) : null}
            </div>

            <button
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] px-6 !text-sm !font-bold !text-[#0b141a] shadow-lg transition hover:bg-[#06cf9c]"
              onClick={handleJoinCall}
              type="button"
            >
              <Video className="h-4 w-4" />
              <span>{role === "doctor" ? "Start Consultation" : "Join Video Call"}</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#0b141a] text-white">
      {/* Top WhatsApp-style Status Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111b21] px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-bold text-white">{peerLabel}</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  CONNECTION_BADGE_CLASSES[connectionState],
                )}
              >
                {connectionState === "Connected" ? (
                  <Wifi className="h-3 w-3" />
                ) : connectionState === "Reconnecting" ? (
                  <WifiOff className="h-3 w-3" />
                ) : (
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                )}
                <span>{connectionState}</span>
              </span>
              {connectionState === "Connected" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                  <Clock className="h-3 w-3 text-[#00a884]" />
                  {formatDuration(durationSeconds)}
                </span>
              ) : null}
              {isRecording ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-600/30 px-2.5 py-0.5 font-mono text-[11px] font-bold text-rose-100">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                  <span>REC {formatRecordingDuration(recordingSeconds)}</span>
                </span>
              ) : null}
              {remoteRecording ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                  <CircleDot className="h-3 w-3 animate-pulse text-amber-300" />
                  <span>
                    {remoteRecording.role === "doctor"
                      ? `${remoteRecording.name} is recording (shared)`
                      : `${remoteRecording.name} is recording (private)`}
                  </span>
                </span>
              ) : null}
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Lock className="h-3 w-3 text-[#00a884]" />
              <span>End-to-end encrypted · {appointmentCode} · QuickHD</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {remotePeer ? (
            <>
              {!remoteMedia.audioEnabled ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/30">
                  <MicOff className="h-3 w-3" />
                  <span>{peerRole === "doctor" ? "Doctor muted" : "Patient muted"}</span>
                </span>
              ) : null}
              {!remoteMedia.videoEnabled && !remoteMedia.screenSharing ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-500/25 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 ring-1 ring-white/15">
                  <VideoOff className="h-3 w-3" />
                  <span>Camera off</span>
                </span>
              ) : null}
              {remoteMedia.screenSharing ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 ring-1 ring-sky-400/30">
                  <MonitorUp className="h-3 w-3" />
                  <span>Sharing screen</span>
                </span>
              ) : null}
            </>
          ) : null}

          <button
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#202c33] px-2.5 text-xs font-medium text-zinc-100 transition hover:bg-white/10 sm:inline-flex"
            onClick={() => setSwappedView((prev) => !prev)}
            title="Swap main and small video"
            type="button"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#00a884]" />
            <span>{swappedView ? "Show peer big" : "Show me big"}</span>
          </button>

          {doctorPatientChartHref ? (
            <a
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#00a884]/35 bg-[#00a884]/15 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-[#00a884]/25 md:inline-flex"
              href={doctorPatientChartHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Open Rx Pad</span>
            </a>
          ) : null}
        </div>
      </header>

      {/* Dedicated Remote Audio Element */}
      <audio ref={remoteAudioRef} autoPlay className="hidden" playsInline />

      {/* Autoplay Unblock Banner */}
      {audioPlaybackBlocked ? (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-[#00a884]/40 bg-[#00a884]/20 px-4 py-2 text-xs font-medium text-emerald-50">
          <div className="flex items-center gap-2">
            <VolumeX className="h-4 w-4 shrink-0 text-[#00a884]" />
            <span>Browser muted incoming audio until you click to enable sound.</span>
          </div>
          <button
            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#00a884] px-3 !text-[11px] !font-bold !text-[#0b141a] transition hover:bg-[#06cf9c]"
            onClick={() => void playRemoteAudio()}
            type="button"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Enable Sound</span>
          </button>
        </div>
      ) : null}

      {/* Waiting Room Knock Requests (Doctor Host Approval) */}
      {role === "doctor" && knockRequests.length > 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-[#00a884]/40 bg-[#111b21] px-4 py-2.5 text-xs">
          {knockRequests.map((req) => (
            <div
              className="flex flex-wrap items-center gap-3 rounded-xl border border-[#00a884]/40 bg-[#00a884]/15 px-3 py-1.5"
              key={req.participantId}
            >
              <span className="font-semibold text-white">
                {req.name} is waiting to join
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#00a884] px-2.5 text-[11px] font-bold text-[#0b141a] hover:bg-[#06cf9c]"
                  onClick={() => void handleAdmitKnock(req.participantId)}
                  type="button"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Admit
                </button>
                <button
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/35"
                  onClick={() => void handleRejectKnock(req.participantId)}
                  type="button"
                >
                  <UserX className="h-3.5 w-3.5" />
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Recording Status / Upload Banner */}
      {recordingNotice ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-center gap-3 border-b px-4 py-2 text-xs font-medium",
            recordingNotice.tone === "success"
              ? "border-[#00a884]/40 bg-[#00a884]/20 text-emerald-50"
              : recordingNotice.tone === "error"
                ? "border-rose-400/40 bg-rose-500/20 text-rose-100"
                : "border-sky-400/35 bg-sky-500/15 text-sky-100",
          )}
          role="status"
        >
          <span>{recordingNotice.text}</span>
          {recordingNotice.downloadUrl ? (
            <a
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11px] font-semibold text-white transition hover:bg-white/25"
              download={recordingNotice.fileName}
              href={recordingNotice.downloadUrl}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
          ) : null}
        </div>
      ) : null}

      {/* Media Alert Banner */}
      {callError ? (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-amber-400/30 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{callError}</span>
          </div>
          {!hasCameraAccess || !hasAudioAccess ? (
            <button
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#00a884] px-3 !text-[11px] !font-bold !text-[#0b141a] hover:bg-[#06cf9c] disabled:opacity-60"
              disabled={isRequestingMedia}
              onClick={() => void acquireMedia("both")}
              type="button"
            >
              <RefreshCw className={cn("h-3 w-3", isRequestingMedia && "animate-spin")} />
              <span>{isRequestingMedia ? "Requesting..." : "Allow Camera & Mic"}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Main Interactive Video Stage */}
      <main className="relative flex-1 overflow-hidden p-2.5 sm:p-4">
        <div
          className="relative h-full w-full overflow-hidden rounded-3xl border border-white/10 bg-[#0e1a20]"
          ref={stageContainerRef}
        >
          {/* Large Main Slot (Remote by default, Local when swapped) */}
          {swappedView ? renderLocalTile(false) : renderRemoteTile(false)}

          {/* Floating Draggable & Swappable PiP Tile */}
          <div
            className={cn(
              "group absolute z-20 h-32 w-24 touch-none select-none overflow-hidden rounded-2xl border-2 border-white/30 bg-[#111b21] shadow-2xl transition-shadow sm:h-40 sm:w-56",
              isDraggingPip ? "cursor-grabbing shadow-[0_12px_36px_rgba(0,0,0,0.65)] ring-2 ring-[#00a884]" : "cursor-grab",
              !pipPos && "bottom-4 right-4",
            )}
            onPointerCancel={handlePipPointerUp}
            onPointerDown={handlePipPointerDown}
            onPointerMove={handlePipPointerMove}
            onPointerUp={handlePipPointerUp}
            ref={pipRef}
            style={pipPos ? { left: `${pipPos.x}px`, top: `${pipPos.y}px` } : undefined}
            title="Drag to move anywhere · Double-click or click swap icon to enlarge"
          >
            {swappedView ? renderRemoteTile(true) : renderLocalTile(true)}

            {/* Drag Handle Indicator */}
            <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 rounded-full bg-black/50 px-1.5 py-0.5 text-white/80 opacity-80 backdrop-blur-sm">
              <GripHorizontal className="h-3 w-3" />
            </span>

            {/* One-tap Swap Button inside PiP */}
            <button
              aria-label="Swap video view"
              className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-[#00a884] hover:text-[#0b141a]"
              onClick={(event) => {
                event.stopPropagation();
                setSwappedView((prev) => !prev);
              }}
              title="Swap big & small video"
              type="button"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Floating Emoji Reactions */}
          <FloatingReactionsOverlay reactions={reactions} />

          {/* Slide-over Chat / Effects / Settings Drawer */}
          <CallSideDrawer
            activeEffect={activeEffect}
            activeTab={drawerTab}
            appointmentCode={appointmentCode}
            audioDevices={audioDevices}
            copiedCallLink={copiedCallLink}
            messages={chatMessages}
            noiseSuppression={noiseSuppression}
            onClose={() => setDrawerOpen(false)}
            onCopyCallLink={() => void handleCopyCallLink()}
            onNoiseSuppressionChange={(enabled) => void handleNoiseSuppressionChange(enabled)}
            onQualityChange={(preset) => void handleQualityChange(preset)}
            onSelectAudioDevice={(id) => {
              setSelectedAudioDeviceId(id);
              void acquireMedia("audio", { audioDeviceId: id });
            }}
            onSelectEffect={(effect) => void handleSelectEffect(effect)}
            onSelectVideoDevice={(id) => {
              setSelectedVideoDeviceId(id);
              void acquireMedia("video", { videoDeviceId: id });
            }}
            onSendMessage={handleSendChatMessage}
            onTabChange={(tab) => {
              setDrawerTab(tab);
              if (tab === "chat") setUnreadChatCount(0);
            }}
            onToggleWaitingRoom={(enabled) => void handleToggleWaitingRoom(enabled)}
            open={drawerOpen}
            role={role}
            selectedAudioDeviceId={selectedAudioDeviceId}
            selectedVideoDeviceId={selectedVideoDeviceId}
            videoDevices={videoDevices}
            videoQuality={videoQuality}
            waitingRoomEnabled={waitingRoomEnabled}
          />
        </div>
      </main>

      {/* Bottom WhatsApp-style Floating Control Dock */}
      <footer className="relative border-t border-white/10 bg-[#111b21] px-3 py-2.5 sm:px-5 sm:py-3">
        {showReactionsPicker ? (
          <div className="absolute -top-14 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-[#202c33] px-2.5 py-1.5 shadow-2xl">
            {CALL_REACTION_EMOJIS.map((emoji) => (
              <button
                className="flex h-9 w-9 items-center justify-center rounded-full text-xl transition hover:scale-125 hover:bg-white/10"
                key={emoji}
                onClick={() => handleSendReaction(emoji)}
                type="button"
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-1.5 sm:gap-2.5">
          <button
            aria-label={audioEnabled ? "Mute microphone" : "Unmute microphone"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 !text-xs !font-semibold transition",
              audioEnabled
                ? "border-white/10 bg-[#202c33] !text-white hover:bg-white/15"
                : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
            )}
            onClick={() => void toggleAudio()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {audioEnabled && hasAudioAccess ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {audioEnabled && hasAudioAccess && localIsSpeaking ? (
              <span className="h-2 w-2 rounded-full bg-[#00a884] shadow-[0_0_8px_#00a884]" />
            ) : null}
            <span className="hidden lg:inline">{audioEnabled && hasAudioAccess ? "Mute" : "Unmute"}</span>
          </button>

          <button
            aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 !text-xs !font-semibold transition",
              videoEnabled && hasCameraAccess
                ? "border-white/10 bg-[#202c33] !text-white hover:bg-white/15"
                : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
            )}
            onClick={() => void toggleVideo()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {videoEnabled && hasCameraAccess ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            <span className="hidden lg:inline">{videoEnabled && hasCameraAccess ? "Camera" : "Cam off"}</span>
          </button>

          <button
            aria-label={speakerMuted ? "Unmute speaker" : "Mute speaker"}
            className={cn(
              "inline-flex h-11 items-center justify-center rounded-full border px-3.5 !text-xs !font-semibold transition",
              speakerMuted || audioPlaybackBlocked
                ? "border-amber-400/60 bg-amber-600/80 !text-white hover:bg-amber-600"
                : "border-white/10 bg-[#202c33] !text-white hover:bg-white/15",
            )}
            onClick={toggleSpeaker}
            style={{ color: "#ffffff" }}
            title="Toggle speaker sound"
            type="button"
          >
            {speakerMuted || audioPlaybackBlocked ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            aria-label={screenSharing ? "Stop screen share" : "Share screen"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 !text-xs !font-semibold transition",
              screenSharing
                ? "border-sky-400 bg-sky-600 !text-white hover:bg-sky-700"
                : "border-white/10 bg-[#202c33] !text-white hover:bg-white/15",
            )}
            onClick={() => void toggleScreenShare()}
            style={{ color: "#ffffff" }}
            title="Share screen with audio"
            type="button"
          >
            {screenSharing ? <MonitorOff className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
            <span className="hidden lg:inline">{screenSharing ? "Stop" : "Share"}</span>
          </button>

          <button
            aria-label="Send emoji reaction"
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border transition",
              showReactionsPicker
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => setShowReactionsPicker((prev) => !prev)}
            title="Emoji reaction"
            type="button"
          >
            <SmilePlus className="h-4 w-4" />
          </button>

          <button
            aria-label="Video filters and effects"
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border transition",
              drawerOpen && drawerTab === "effects"
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => openDrawer("effects")}
            title="Filters & effects"
            type="button"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            aria-label="In-call chat"
            className={cn(
              "relative inline-flex h-11 w-11 items-center justify-center rounded-full border transition",
              drawerOpen && drawerTab === "chat"
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => openDrawer("chat")}
            title="In-call chat"
            type="button"
          >
            <MessageSquare className="h-4 w-4" />
            {unreadChatCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#00a884] px-1 text-[10px] font-bold text-[#0b141a]">
                {unreadChatCount}
              </span>
            ) : null}
          </button>

          <button
            aria-label="Swap video size"
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border transition",
              swappedView
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => setSwappedView((prev) => !prev)}
            title="Swap main & floating video"
            type="button"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <button
            aria-label="Toggle Picture-in-Picture"
            className={cn(
              "hidden h-11 w-11 items-center justify-center rounded-full border transition sm:inline-flex",
              pipActive
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => void toggleBrowserPip()}
            title="Picture-in-Picture multitasking"
            type="button"
          >
            <PictureInPicture2 className="h-4 w-4" />
          </button>

          <button
            aria-label="Switch front or back camera"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#202c33] text-white transition hover:bg-white/15"
            onClick={() => void switchCamera()}
            title="Flip camera"
            type="button"
          >
            <SwitchCamera className="h-4 w-4" />
          </button>

          <button
            aria-label="Call settings"
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border transition",
              drawerOpen && drawerTab === "settings"
                ? "border-[#00a884] bg-[#00a884]/25 text-[#00a884]"
                : "border-white/10 bg-[#202c33] text-white hover:bg-white/15",
            )}
            onClick={() => openDrawer("settings")}
            title="Call settings & link"
            type="button"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          {canRecord ? (
            <button
              aria-label={isRecording ? "Stop recording" : "Start recording"}
              className={cn(
                "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 !text-xs !font-semibold transition disabled:opacity-60",
                isRecording
                  ? "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700"
                  : "border-white/10 bg-[#202c33] !text-white hover:bg-white/15",
              )}
              disabled={recordingSaving}
              onClick={toggleRecording}
              style={{ color: "#ffffff" }}
              title={
                role === "doctor"
                  ? "Record call (shared with Doctor & Patient)"
                  : "Record call (private — only you can view)"
              }
              type="button"
            >
              {recordingSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isRecording ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <CircleDot className="h-4 w-4 text-rose-400" />
              )}
              <span className="hidden lg:inline">
                {recordingSaving ? "Saving..." : isRecording ? "Stop Rec" : "Record"}
              </span>
            </button>
          ) : null}

          <button
            aria-label="End consultation call"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ea0038] px-5 !text-xs !font-bold !text-white shadow-lg transition hover:bg-[#c80030]"
            onClick={() => void handleEndCall()}
            style={{ backgroundColor: "#ea0038", color: "#ffffff" }}
            type="button"
          >
            <PhoneOff className="h-4 w-4" />
            <span>End Call</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
