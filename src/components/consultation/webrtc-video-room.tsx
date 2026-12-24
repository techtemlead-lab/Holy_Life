"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  ClipboardList,
  Clock,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  UserRound,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { buildRtcConfiguration } from "@/lib/consultation/ice-config";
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
  deviceId?: string,
): Promise<{ stream: MediaStream | null; error: unknown }> {
  if (kind === "audio") {
    const audioConstraint: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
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

  const videoConstraint: MediaTrackConstraints = deviceId
    ? {
        deviceId: { exact: deviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      }
    : {
        facingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 },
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

const CONNECTION_BADGE_CLASSES: Record<ConnectionState, string> = {
  Waiting: "border-amber-400/40 bg-amber-500/15 text-amber-100",
  Connecting: "border-sky-400/40 bg-sky-500/15 text-sky-100",
  Connected: "border-emerald-400/40 bg-emerald-500/20 text-emerald-100",
  Reconnecting: "border-orange-400/40 bg-orange-500/20 text-orange-100",
  Ended: "border-zinc-500/40 bg-zinc-500/20 text-zinc-200",
};

function getTransceiverByKind(
  pc: RTCPeerConnection | null,
  kind: "audio" | "video",
): RTCRtpTransceiver | null {
  if (!pc) return null;
  return pc.getTransceivers().find((t) => t.receiver.track.kind === kind) ?? null;
}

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
}: WebRtcVideoRoomProps) {
  const [stage, setStage] = useState<CallStage>("lobby");
  const [connectionState, setConnectionState] = useState<ConnectionState>("Waiting");
  const [mediaError, setMediaError] = useState<MediaErrorInfo | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [roomFullMessage, setRoomFullMessage] = useState<string | null>(null);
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

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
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

  const attachLocalStream = useCallback((stream: MediaStream | null) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      if (stream) {
        void localVideoRef.current.play().catch(() => undefined);
      }
    }
  }, []);

  const getCurrentMediaStatus = useCallback((): MediaStatus => ({
    audioEnabled: audioEnabledRef.current,
    videoEnabled: videoEnabledRef.current,
    screenSharing: screenSharingRef.current,
  }), []);

  const stopStreamTracks = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }, []);

  const closePeerConnection = useCallback((options?: { preservePendingIce?: boolean }) => {
    if (dataChannelRef.current) {
      dataChannelRef.current.onopen = null;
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
    setAudioPlaybackBlocked(false);
  }, [stopStreamTracks]);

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
        await pc.setLocalDescription(offer);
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
    stopStreamTracks(screenStreamRef.current);
    screenStreamRef.current = null;
    stopStreamTracks(localStreamRef.current);
    localStreamRef.current = null;
    attachLocalStream(null);
  }, [attachLocalStream, closePeerConnection, sendLeaveBeacon, stopStreamTracks]);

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
        // Unsupported in this browser
      }
      try {
        const res = await navigator.permissions.query({ name: "camera" as PermissionName });
        camPerm = res.state as DevicePermissionState;
      } catch {
        // Unsupported in this browser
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
        // Ignore enumeration errors
      }
    }

    if (!mountedRef.current) return;
    setMicStatus({ permission: micPerm, count: audioCount });
    setCamStatus({ permission: camPerm, count: videoCount });
    setAudioDevices(nextAudioDevices);
    setVideoDevices(nextVideoDevices);

    const activeAudioId = localStreamRef.current?.getAudioTracks()[0]?.getSettings?.().deviceId;
    if (activeAudioId) {
      setSelectedAudioDeviceId((prev) => prev || activeAudioId);
    }
    const activeVideoId = localStreamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId;
    if (activeVideoId) {
      setSelectedVideoDeviceId((prev) => prev || activeVideoId);
    }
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
        if (mode === "both") {
          let combined: MediaStream | null = null;
          try {
            combined = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                ...(audioDeviceId ? { deviceId: { exact: audioDeviceId } } : {}),
              },
              video: {
                ...(videoDeviceId
                  ? { deviceId: { exact: videoDeviceId } }
                  : { facingMode }),
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
            });
          } catch {
            try {
              combined = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: true,
              });
            } catch {
              // Request audio & video independently so one missing/busy device never blocks the other
              const [audioRes, videoRes] = await Promise.all([
                requestTrackWithFallback("audio", facingMode, audioDeviceId || undefined),
                requestTrackWithFallback("video", facingMode, videoDeviceId || undefined),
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
          const res = await requestTrackWithFallback("audio", facingMode, audioDeviceId || undefined);
          audioTrack = res.stream?.getAudioTracks()[0] ?? null;
          audioErr = res.error;
        } else {
          const res = await requestTrackWithFallback("video", facingMode, videoDeviceId || undefined);
          videoTrack = res.stream?.getVideoTracks()[0] ?? null;
          videoErr = res.error;
        }

        if (!mountedRef.current) {
          audioTrack?.stop();
          videoTrack?.stop();
          return;
        }

        // Merge newly acquired tracks into localStreamRef without dropping other live tracks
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
        }

        if (currentStream.getTracks().length > 0) {
          localStreamRef.current = currentStream;
        } else {
          localStreamRef.current = null;
        }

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
          attachLocalStream(hasLiveVideo ? localStreamRef.current : null);
        }

        // Wire newly acquired tracks into active RTCPeerConnection transceivers
        const pc = pcRef.current;
        let needsRenegotiation = false;
        if (pc && pc.signalingState !== "closed") {
          if (audioTrack) {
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
            if (videoTransceiver) {
              videoTransceiver.direction = "sendrecv";
              await videoTransceiver.sender.replaceTrack(videoTrack).catch(() => undefined);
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
              // Non-fatal: peer will receive media on next negotiation
            }
          }
        }

        emitMediaState(getCurrentMediaStatus());
        await refreshDeviceDiagnostics();

        // Surface clear, exact error diagnostics for whichever device failed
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
                ? "Your browser blocked Camera access. Click the site settings / camera icon in your address bar, allow Camera, then click Allow Camera & Mic."
                : "You can still join with audio and share your screen. Close other apps using your camera and click Allow Camera & Mic to enable video.",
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
                ? "Your browser blocked Microphone access. Click the site settings icon in your address bar, allow Microphone, then click Allow Camera & Mic."
                : "Your video is ready, but no microphone could be opened. Check your headset/mic settings and click Allow Camera & Mic.",
          };
          setMediaError(partialInfo);
          if (stageRef.current === "in-call") setCallError(partialInfo.title);
        } else if (mode === "audio" && !audioTrack) {
          const info = classifyMediaError(audioErr);
          const micErr: MediaErrorInfo = {
            kind: info.kind,
            title: `Microphone unavailable${formatErrorTag(audioErr)}`,
            message: info.message,
          };
          setMediaError(micErr);
          setCallError(micErr.title);
        } else if (mode === "video" && !videoTrack) {
          const info = classifyMediaError(videoErr);
          const camErr: MediaErrorInfo = {
            kind: info.kind,
            title: `Camera unavailable${formatErrorTag(videoErr)}`,
            message: info.message,
          };
          setMediaError(camErr);
          setCallError(camErr.title);
        } else if (mode === "both" && !hasLiveAudio && !hasLiveVideo) {
          const info = classifyMediaError(videoErr ?? audioErr);
          setMediaError(info);
          if (stageRef.current === "in-call") setCallError(info.title);
        } else {
          setCallError(null);
          if (hasLiveAudio && hasLiveVideo) {
            setMediaError(null);
          }
        }
      } finally {
        acquiringMediaRef.current = false;
        if (mountedRef.current) {
          setIsRequestingMedia(false);
        }
      }
    },
    [
      attachLocalStream,
      emitMediaState,
      facingMode,
      getCurrentMediaStatus,
      refreshDeviceDiagnostics,
      selectedAudioDeviceId,
      selectedVideoDeviceId,
      sendOfferWithOrdering,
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

  // Pre-call camera & mic acquisition (deferred 60ms so React Strict Mode cancels Mount #1 cleanly)
  useEffect(() => {
    mountedRef.current = true;
    if (stageRef.current !== "lobby") return;

    const timer = window.setTimeout(() => {
      if (!mountedRef.current || stageRef.current !== "lobby") return;
      void refreshDiagnosticsRef.current();
      void acquireMediaRef.current("both");
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // Re-attach local stream whenever switching between lobby and active call stage
  useEffect(() => {
    if (stage !== "ended") {
      const displayStream = screenStreamRef.current ?? localStreamRef.current;
      attachLocalStream(displayStream);
    }
  }, [attachLocalStream, stage]);

  // Unmount cleanup (Strict Mode safe)
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      fullCleanup();
    };
  }, [fullCleanup]);

  // Live microphone input level meter (Web Audio API AnalyserNode)
  useEffect(() => {
    if (stage === "ended" || !hasAudioAccess || !audioEnabled) {
      return;
    }
    const audioTrack = localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live");
    if (!audioTrack || typeof window === "undefined") {
      return;
    }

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

      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => undefined);
      }

      intervalId = window.setInterval(() => {
        if (!mountedRef.current) return;
        analyser.getByteTimeDomainData(buffer);
        let sumSquares = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const centered = (buffer[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / buffer.length);
        const scaled = Math.min(100, Math.round(rms * 260));
        setMicLevel(scaled);
      }, 120);
    } catch {
      // Ignore environments where Web Audio API cannot attach to the stream
    }

    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      if (ctx) {
        void ctx.close().catch(() => undefined);
      }
    };
  }, [audioEnabled, hasAudioAccess, selectedAudioDeviceId, stage]);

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
        // Ignore stale ICE candidates from superseded offers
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
      };

      if (mode === "offerer") {
        // Lightweight DataChannel ensures SCTP/DTLS completes reliably even on zero-track calls.
        attachDataChannel(pc.createDataChannel("consultation-sync", { ordered: true }));

        // Always negotiate bidirectional sendrecv audio + video transceivers so peers
        // without a webcam/mic can still receive video, audio, and screen shares cleanly.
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

        const liveScreenTrack =
          screenStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
        const liveCamTrack =
          localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
        const liveVideoTrack = liveScreenTrack ?? liveCamTrack;
        const videoStream = liveScreenTrack ? screenStreamRef.current : localStreamRef.current;

        if (liveVideoTrack) {
          pc.addTransceiver(liveVideoTrack, {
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
        if (remoteVideoRef.current) {
          if (remoteVideoRef.current.srcObject !== videoStream) {
            remoteVideoRef.current.srcObject = videoStream;
          }
          void remoteVideoRef.current.play().catch(() => undefined);
        }

        if (!event.track.muted) {
          setHasRemoteVideo(true);
        }
        event.track.onunmute = () => {
          if (!mountedRef.current) return;
          setHasRemoteVideo(true);
          void remoteVideoRef.current?.play().catch(() => undefined);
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

      pc.onconnectionstatechange = () => {
        syncPeerConnectionState(pc);
      };

      pc.oniceconnectionstatechange = () => {
        syncPeerConnectionState(pc);
      };

      return pc;
    },
    [closePeerConnection, enqueueSignal, playRemoteAudio, sendOfferWithOrdering],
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

  // Stuck-in-connecting automatic recovery watchdog + delayed Retry button
  useEffect(() => {
    if (
      stage !== "in-call" ||
      !remotePeer ||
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
  }, [connectionState, remotePeer, retryConnection, stage]);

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
        const messageEvent = event as MessageEvent<string>;
        return JSON.parse(messageEvent.data) as T;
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

    const onRoomFull = (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ message?: string }>(event);
      participantIdRef.current = null;
      setRoomFullMessage(payload?.message || "This consultation room already has 2 participants.");
      setShowRetryButton(false);
      setConnectionState("Ended");
      es.close();
    };

    // Existing peer deterministically creates and sends the offer (avoids glare)
    const onUserJoined = async (event: Event) => {
      if (!mountedRef.current) return;
      const payload = parseEventData<{ peer?: PeerParticipant }>(event);
      const peer = payload?.peer;
      if (!peer) return;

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
          if (!isPolite) {
            return;
          }
          await pc.setLocalDescription({ type: "rollback" });
        }

        isOffererRef.current = false;
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));

        // Attach local audio/video/screen tracks to the matching transceivers created by the offer
        const liveAudioTrack =
          localStreamRef.current?.getAudioTracks().find((t) => t.readyState === "live") ?? null;
        const audioTransceiver = getTransceiverByKind(pc, "audio");
        if (audioTransceiver) {
          audioTransceiver.direction = "sendrecv";
          await audioTransceiver.sender.replaceTrack(liveAudioTrack).catch(() => undefined);
        }

        const liveScreenTrack =
          screenStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
        const liveCamTrack =
          localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
        const videoTransceiver = getTransceiverByKind(pc, "video");
        if (videoTransceiver) {
          videoTransceiver.direction = "sendrecv";
          await videoTransceiver.sender
            .replaceTrack(liveScreenTrack ?? liveCamTrack)
            .catch(() => undefined);
        }

        await flushPendingIce(pc);

        settingLocalDescriptionRef.current = true;
        bufferedLocalIceRef.current = [];
        let sent = false;
        try {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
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
          // Ignore stale candidate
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
      if (payload.audioEnabled === true) {
        void playRemoteAudio();
      }
    };

    const onUserLeft = () => {
      if (!mountedRef.current) return;
      closePeerConnection();
      setRemotePeer(null);
      setShowRetryButton(false);
      setConnectionState("Waiting");
    };

    es.addEventListener("room-joined", onRoomJoined);
    es.addEventListener("room-full", onRoomFull);
    es.addEventListener("user-joined", onUserJoined);
    es.addEventListener("offer", onOffer);
    es.addEventListener("answer", onAnswer);
    es.addEventListener("ice-candidate", onIceCandidate);
    es.addEventListener("toggle-media", onToggleMedia);
    es.addEventListener("request-offer", onRequestOffer);
    es.addEventListener("user-left", onUserLeft);

    es.onerror = () => {
      if (!mountedRef.current) return;
      if (es.readyState === EventSource.CLOSED) {
        setCallError("Consultation signaling disconnected. Please refresh or rejoin.");
        if (pcRef.current?.connectionState !== "connected") {
          setConnectionState("Reconnecting");
        }
      } else if (es.readyState === EventSource.CONNECTING) {
        if (pcRef.current?.connectionState !== "connected") {
          setConnectionState("Reconnecting");
        }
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
      if (activeParticipantId) {
        sendLeaveBeacon(activeParticipantId);
      }
      es.removeEventListener("room-joined", onRoomJoined);
      es.removeEventListener("room-full", onRoomFull);
      es.removeEventListener("user-joined", onUserJoined);
      es.removeEventListener("offer", onOffer);
      es.removeEventListener("answer", onAnswer);
      es.removeEventListener("ice-candidate", onIceCandidate);
      es.removeEventListener("toggle-media", onToggleMedia);
      es.removeEventListener("request-offer", onRequestOffer);
      es.removeEventListener("user-left", onUserLeft);
      es.close();
      if (eventSourceRef.current === es) {
        eventSourceRef.current = null;
      }
      closePeerConnection();
    };
  }, [
    closePeerConnection,
    createPeerConnection,
    enqueueSignal,
    flushPendingIce,
    getCurrentMediaStatus,
    playRemoteAudio,
    role,
    roomId,
    sendLeaveBeacon,
    sendOfferWithOrdering,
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
    for (const track of liveAudioTracks) {
      track.enabled = next;
    }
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
    for (const track of liveVideoTracks) {
      track.enabled = next;
    }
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

    const cameraTrack =
      localStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") ?? null;
    const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
    if (videoTransceiver) {
      await videoTransceiver.sender.replaceTrack(cameraTrack).catch(() => undefined);
    }

    screenSharingRef.current = false;
    setScreenSharing(false);
    attachLocalStream(localStreamRef.current);
    emitMediaState(getCurrentMediaStatus());
  }, [attachLocalStream, emitMediaState, getCurrentMediaStatus]);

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
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) {
        stopStreamTracks(displayStream);
        return;
      }

      screenStreamRef.current = displayStream;
      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
        await videoTransceiver.sender.replaceTrack(screenTrack);
      }

      screenTrack.onended = () => {
        void stopScreenShare();
      };

      screenSharingRef.current = true;
      setScreenSharing(true);
      attachLocalStream(displayStream);
      emitMediaState(getCurrentMediaStatus());
    } catch {
      // User cancelled screen picker
    }
  }, [attachLocalStream, emitMediaState, getCurrentMediaStatus, stopScreenShare, stopStreamTracks]);

  const switchCamera = useCallback(async () => {
    if (screenSharingRef.current) return;
    const nextFacing: "user" | "environment" = facingMode === "user" ? "environment" : "user";
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextFacing } },
        audio: false,
      }).catch(() =>
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
          audio: false,
        }),
      );
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = videoEnabledRef.current;

      const videoTransceiver = getTransceiverByKind(pcRef.current, "video");
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
        await videoTransceiver.sender.replaceTrack(newVideoTrack);
      }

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

      setHasCameraAccess(true);
      setFacingMode(nextFacing);
      attachLocalStream(localStreamRef.current);
    } catch {
      setCallError("Could not switch camera on this device.");
    }
  }, [attachLocalStream, facingMode]);

  const toggleSpeaker = useCallback(() => {
    const nextMuted = !speakerMutedRef.current;
    speakerMutedRef.current = nextMuted;
    setSpeakerMuted(nextMuted);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = nextMuted;
    }
    if (!nextMuted) {
      void playRemoteAudio();
    }
  }, [playRemoteAudio]);

  const handleJoinCall = useCallback(() => {
    setCallError(null);
    setRoomFullMessage(null);
    setDurationSeconds(0);
    setConnectionState("Waiting");
    setShowRetryButton(false);
    setAudioPlaybackBlocked(false);
    // Unlock audio playback within the direct user click gesture
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = speakerMutedRef.current;
      void remoteAudioRef.current.play().catch(() => undefined);
    }
    setStage("in-call");
  }, []);

  const handleEndCall = useCallback(() => {
    fullCleanup();
    setConnectionState("Ended");
    setStage("ended");
  }, [fullCleanup]);

  const peerLabel = peerRole === "doctor" ? peerName : `${peerName} (Patient)`;
  const displayMicLevel = stage !== "ended" && hasAudioAccess && audioEnabled ? micLevel : 0;
  const showLocalPreview = screenSharing || (videoEnabled && hasCameraAccess);
  const showRemoteVideo =
    Boolean(remotePeer) && hasRemoteVideo && (remoteMedia.videoEnabled || remoteMedia.screenSharing);

  if (stage === "ended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#061815] p-6 text-white">
        <div className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-[#0b2520] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
            <PhoneOff className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-white">
              {roomFullMessage ? "Consultation Room Full" : "Consultation Ended"}
            </h1>
            <p className="text-sm text-emerald-100/75">
              {roomFullMessage
                ? roomFullMessage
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
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 !text-sm !font-semibold !text-white transition hover:opacity-95"
                href={doctorPatientChartHref}
                style={{ backgroundColor: "#0f766e", color: "#ffffff" }}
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
      <div className="flex min-h-screen flex-col bg-[#061815] text-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
              <Video className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">Holy Life Video Consultation</p>
              <p className="text-xs text-emerald-100/70">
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
          {/* Local Camera Preview */}
          <div className="space-y-3">
            <div className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-[#0b2520] shadow-2xl">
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
                    {mediaError ? <AlertTriangle className="h-6 w-6 text-amber-300" /> : <VideoOff className="h-6 w-6" />}
                  </span>
                  <div className="max-w-sm space-y-1.5">
                    <p className="text-sm font-semibold text-white">
                      {isRequestingMedia
                        ? "Requesting camera & microphone permission..."
                        : mediaError
                          ? mediaError.title
                          : "Camera is turned off"}
                    </p>
                    <p className="text-xs leading-relaxed text-emerald-100/70">
                      {micStatus.permission === "denied" || camStatus.permission === "denied"
                        ? "Your browser previously blocked Camera/Mic for this site. Click the site settings icon in the address bar, set Camera & Microphone to Allow, then click Allow Camera & Mic."
                        : mediaError
                          ? mediaError.message
                          : "You can still join with audio only or turn your camera back on anytime."}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                          hasAudioAccess
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                            : micStatus.permission === "denied"
                              ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                              : "border-white/15 bg-white/5 text-emerald-100/75",
                        )}
                      >
                        Mic:{" "}
                        {hasAudioAccess
                          ? "Ready"
                          : micStatus.permission === "denied"
                            ? "Blocked"
                            : micStatus.count === 0
                              ? "Not found"
                              : "Off"}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                          hasCameraAccess
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                            : camStatus.permission === "denied"
                              ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                              : "border-white/15 bg-white/5 text-emerald-100/75",
                        )}
                      >
                        Camera:{" "}
                        {hasCameraAccess
                          ? "Ready"
                          : camStatus.permission === "denied"
                            ? "Blocked"
                            : camStatus.count === 0
                              ? "Not found"
                              : "Off"}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Quick Lobby Mic / Cam Controls */}
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3">
                <button
                  aria-label={audioEnabled ? "Mute microphone" : "Unmute microphone"}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border transition",
                    audioEnabled && hasAudioAccess
                      ? "border-white/20 bg-black/50 !text-white hover:bg-black/70"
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
                      ? "border-white/20 bg-black/50 !text-white hover:bg-black/70"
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
                    className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-300/40 bg-emerald-600/80 px-4 !text-xs !font-semibold !text-white hover:bg-emerald-600 disabled:opacity-60"
                    disabled={isRequestingMedia}
                    onClick={() => void acquireMedia("both")}
                    style={{ color: "#ffffff" }}
                    type="button"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", isRequestingMedia && "animate-spin")} />
                    <span>{isRequestingMedia ? "Requesting..." : "Allow Camera & Mic"}</span>
                  </button>
                ) : null}
              </div>
            </div>
            <p className="text-center text-xs text-emerald-100/60">
              Your video & audio are encrypted peer-to-peer with WebRTC. No recordings are stored.
            </p>
          </div>

          {/* Join Panel */}
          <div className="space-y-5 rounded-3xl border border-white/10 bg-[#0b2520] p-6 shadow-2xl sm:p-7">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Encrypted 1-on-1 Private Room</span>
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {role === "doctor" ? "Ready to start consultation?" : "Ready to join your doctor?"}
              </h1>
              <p className="text-sm text-emerald-100/75">
                {role === "doctor"
                  ? `Patient: ${peerName}`
                  : `${peerName} · ${specialty}`}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-4 text-xs text-emerald-100/80">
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
                <span className="font-medium text-white">{dateLabel} · {timeLabel}</span>
              </div>
            </div>

            {/* Live Mic Test Level Bar */}
            {hasAudioAccess ? (
              <div className="space-y-1.5 rounded-2xl border border-white/10 bg-black/20 p-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-100/85">
                    {audioEnabled ? (
                      <Mic className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <MicOff className="h-3.5 w-3.5 text-rose-300" />
                    )}
                    <span>{audioEnabled ? "Speak to test mic" : "Microphone muted"}</span>
                  </span>
                  <span className="font-mono text-[10px] text-emerald-200/70">
                    {audioEnabled ? (displayMicLevel > 8 ? "Voice detected" : "Listening...") : "Muted"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-100",
                      displayMicLevel > 8 ? "bg-emerald-400" : "bg-emerald-600/60",
                    )}
                    style={{ width: `${audioEnabled ? Math.max(displayMicLevel > 0 ? 4 : 0, displayMicLevel) : 0}%` }}
                  />
                </div>
              </div>
            ) : null}

            {/* Microphone & Camera Device Selectors */}
            {audioDevices.some((d) => d.label) || videoDevices.some((d) => d.label) ? (
              <div className="grid grid-cols-1 gap-2.5">
                {audioDevices.some((d) => d.label) ? (
                  <label className="block space-y-1 text-[11px] text-emerald-100/75">
                    <span>Microphone</span>
                    <select
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#061815] px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setSelectedAudioDeviceId(nextId);
                        void acquireMedia("audio", { audioDeviceId: nextId });
                      }}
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
                  <label className="block space-y-1 text-[11px] text-emerald-100/75">
                    <span>Camera</span>
                    <select
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#061815] px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setSelectedVideoDeviceId(nextId);
                        void acquireMedia("video", { videoDeviceId: nextId });
                      }}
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

            <button
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 !text-sm !font-bold !text-white shadow-lg transition hover:opacity-95"
              onClick={handleJoinCall}
              style={{ backgroundColor: "#0f766e", color: "#ffffff" }}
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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#051412] text-white">
      {/* Top Status Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#071c19]/95 px-4 py-2.5 sm:px-6">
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
                  <Clock className="h-3 w-3 text-emerald-300" />
                  {formatDuration(durationSeconds)}
                </span>
              ) : null}
            </div>
            <p className="text-[11px] text-emerald-100/60">
              {appointmentCode} · Free Raw WebRTC (P2P)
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

          {doctorPatientChartHref ? (
            <a
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25 sm:inline-flex"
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

      {/* Dedicated Remote Audio Element (decoupled from video for reliable playback) */}
      <audio ref={remoteAudioRef} autoPlay className="hidden" playsInline />

      {/* Autoplay Blocked Sound Unblock Banner */}
      {audioPlaybackBlocked ? (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-emerald-400/40 bg-emerald-600/25 px-4 py-2 text-xs font-medium text-emerald-50">
          <div className="flex items-center gap-2">
            <VolumeX className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>Browser muted incoming audio until you click to enable sound.</span>
          </div>
          <button
            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-emerald-500 px-3 !text-[11px] !font-bold !text-white transition hover:bg-emerald-400"
            onClick={() => void playRemoteAudio()}
            style={{ backgroundColor: "#10b981", color: "#ffffff" }}
            type="button"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Enable Sound</span>
          </button>
        </div>
      ) : null}

      {/* Alert Banner */}
      {callError ? (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-amber-400/30 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{callError}</span>
          </div>
          {!hasCameraAccess || !hasAudioAccess ? (
            <button
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-600/80 px-3 !text-[11px] !font-semibold !text-white hover:bg-emerald-600 disabled:opacity-60"
              disabled={isRequestingMedia}
              onClick={() => void acquireMedia("both")}
              style={{ color: "#ffffff" }}
              type="button"
            >
              <RefreshCw className={cn("h-3 w-3", isRequestingMedia && "animate-spin")} />
              <span>{isRequestingMedia ? "Requesting..." : "Allow Camera & Mic"}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Main Video Stage */}
      <main className="relative flex-1 overflow-hidden p-3 sm:p-4">
        <div className="relative h-full w-full overflow-hidden rounded-3xl border border-white/10 bg-[#09201c]">
          {/* Remote Video (strictly muted — audio plays through dedicated <audio> element) */}
          <video
            ref={remoteVideoRef}
            autoPlay
            className={cn(
              "h-full w-full",
              remoteMedia.screenSharing ? "bg-black object-contain" : "object-contain sm:object-cover",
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

          {/* Waiting / Connecting / Connected Without Video Overlay */}
          {!showRemoteVideo ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#09201c] p-6 text-center">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/10">
                {!remotePeer || connectionState === "Connecting" || connectionState === "Reconnecting" ? (
                  <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/10" />
                ) : null}
                {remotePeer && connectionState === "Connected" && !remoteMedia.screenSharing ? (
                  <VideoOff className="h-10 w-10 text-emerald-200" />
                ) : (
                  <UserRound className="h-10 w-10 text-emerald-200" />
                )}
              </div>
              <div className="max-w-sm space-y-1.5">
                <h2 className="text-lg font-bold text-white">
                  {!remotePeer
                    ? `Waiting for the ${peerRole} to join...`
                    : connectionState === "Reconnecting"
                      ? `Reconnecting to ${peerName}...`
                      : connectionState === "Connecting"
                        ? `Connecting to ${peerName}...`
                        : remoteMedia.screenSharing
                          ? `Loading ${peerName}'s shared screen...`
                          : `Connected with ${peerName}`}
                </h2>
                <p className="text-xs leading-relaxed text-emerald-100/70">
                  {!remotePeer ? (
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
                    className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-600/80 px-4 !text-xs !font-semibold !text-white transition hover:bg-emerald-600"
                    onClick={() => void retryConnection()}
                    style={{ color: "#ffffff" }}
                    type="button"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry connection</span>
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Remote Participant Name Tag */}
          {remotePeer ? (
            <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
              <span>{peerName}</span>
              {!remoteMedia.audioEnabled ? <MicOff className="h-3 w-3 text-rose-400" /> : null}
            </div>
          ) : null}

          {/* Floating Local Self-Preview (PiP) */}
          <div className="absolute bottom-4 right-4 h-28 w-20 overflow-hidden rounded-2xl border-2 border-white/25 bg-[#061815] shadow-2xl sm:h-36 sm:w-52">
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
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-emerald-100/70">
                <VideoOff className="h-5 w-5" />
                <span className="text-[10px]">You</span>
              </div>
            ) : (
              <span className="absolute bottom-1.5 left-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                {screenSharing ? "Screen" : "You"}
              </span>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Controls Bar */}
      <footer className="border-t border-white/10 bg-[#071c19]/95 px-4 py-3 sm:py-3.5">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
          <button
            aria-label={audioEnabled ? "Mute microphone" : "Unmute microphone"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 !text-xs !font-semibold transition",
              audioEnabled
                ? "border-white/15 bg-white/10 !text-white hover:bg-white/20"
                : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
            )}
            onClick={() => void toggleAudio()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {audioEnabled && hasAudioAccess ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {audioEnabled && hasAudioAccess && displayMicLevel > 8 ? (
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            ) : null}
            <span className="hidden sm:inline">{audioEnabled && hasAudioAccess ? "Mute" : "Unmute"}</span>
          </button>

          <button
            aria-label={speakerMuted ? "Unmute speaker" : "Mute speaker"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 !text-xs !font-semibold transition",
              speakerMuted || audioPlaybackBlocked
                ? "border-amber-400/60 bg-amber-600/80 !text-white hover:bg-amber-600"
                : "border-white/15 bg-white/10 !text-white hover:bg-white/20",
            )}
            onClick={toggleSpeaker}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {speakerMuted || audioPlaybackBlocked ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {speakerMuted ? "Sound off" : audioPlaybackBlocked ? "Enable sound" : "Sound"}
            </span>
          </button>

          <button
            aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 !text-xs !font-semibold transition",
              videoEnabled && hasCameraAccess
                ? "border-white/15 bg-white/10 !text-white hover:bg-white/20"
                : "border-rose-400 bg-rose-600 !text-white hover:bg-rose-700",
            )}
            onClick={() => void toggleVideo()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {videoEnabled && hasCameraAccess ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            <span className="hidden sm:inline">{videoEnabled && hasCameraAccess ? "Camera" : "Cam off"}</span>
          </button>

          <button
            aria-label={screenSharing ? "Stop screen share" : "Share screen"}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 !text-xs !font-semibold transition",
              screenSharing
                ? "border-sky-400 bg-sky-600 !text-white hover:bg-sky-700"
                : "border-white/15 bg-white/10 !text-white hover:bg-white/20",
            )}
            onClick={() => void toggleScreenShare()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            {screenSharing ? <MonitorOff className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
            <span className="hidden sm:inline">{screenSharing ? "Stop share" : "Share"}</span>
          </button>

          <button
            aria-label="Switch front or back camera"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 !text-xs !font-semibold !text-white transition hover:bg-white/20"
            onClick={() => void switchCamera()}
            style={{ color: "#ffffff" }}
            type="button"
          >
            <SwitchCamera className="h-4 w-4" />
            <span className="hidden sm:inline">Flip</span>
          </button>

          <button
            aria-label="End consultation call"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-rose-600 px-5 !text-xs !font-bold !text-white shadow-lg transition hover:bg-rose-700"
            onClick={handleEndCall}
            style={{ backgroundColor: "#e11d48", color: "#ffffff" }}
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
