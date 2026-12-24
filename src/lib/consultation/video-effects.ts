export type VideoEffectId =
  | "none"
  | "warm"
  | "cool"
  | "vivid"
  | "noir"
  | "underwater"
  | "soft-blur"
  | "puppy-ears"
  | "karaoke-mic";

export type VideoEffectPreset = {
  id: VideoEffectId;
  label: string;
  category: "filter" | "background" | "fun";
  emoji: string;
  swatch: string;
};

export const VIDEO_EFFECT_PRESETS: ReadonlyArray<VideoEffectPreset> = [
  { id: "none", label: "Natural", category: "filter", emoji: "✨", swatch: "from-zinc-700 to-zinc-900" },
  { id: "warm", label: "Warm Glow", category: "filter", emoji: "☀️", swatch: "from-amber-500/80 to-orange-700/80" },
  { id: "cool", label: "Studio Cool", category: "filter", emoji: "❄️", swatch: "from-sky-500/80 to-blue-800/80" },
  { id: "vivid", label: "Vivid HD", category: "filter", emoji: "🌈", swatch: "from-emerald-500/80 to-teal-700/80" },
  { id: "noir", label: "Classic Noir", category: "filter", emoji: "🎬", swatch: "from-neutral-500 to-neutral-900" },
  { id: "soft-blur", label: "Soft Focus", category: "background", emoji: "🫧", swatch: "from-teal-700/80 to-slate-900/90" },
  { id: "underwater", label: "Underwater", category: "fun", emoji: "🌊", swatch: "from-cyan-500/80 to-blue-900/90" },
  { id: "puppy-ears", label: "Puppy Ears", category: "fun", emoji: "🐶", swatch: "from-amber-400/80 to-stone-700/80" },
  { id: "karaoke-mic", label: "Karaoke Mic", category: "fun", emoji: "🎤", swatch: "from-fuchsia-500/80 to-indigo-900/90" },
];

export type VideoQualityPreset = "hd" | "standard" | "saver";

export const VIDEO_QUALITY_OPTIONS: Record<
  VideoQualityPreset,
  { label: string; badge: string; width: number; height: number; maxBitrate: number; scaleDownBy: number }
> = {
  hd: {
    label: "QuickHD (720p)",
    badge: "HD",
    width: 1280,
    height: 720,
    maxBitrate: 2_500_000,
    scaleDownBy: 1,
  },
  standard: {
    label: "Balanced (480p)",
    badge: "SD",
    width: 854,
    height: 480,
    maxBitrate: 1_000_000,
    scaleDownBy: 1.5,
  },
  saver: {
    label: "Data Saver (360p)",
    badge: "Low",
    width: 640,
    height: 360,
    maxBitrate: 450_000,
    scaleDownBy: 2,
  },
};

/**
 * Safely tunes Opus fmtp parameters for clearer, low-bandwidth voice calls
 * (Forward Error Correction + Discontinuous Transmission), the browser-standard
 * equivalent to proprietary low-bitrate voice codecs.
 */
export function optimizeOpusSdp(sdp: string): string {
  if (!sdp || typeof sdp !== "string") return sdp;
  const lineBreak = sdp.includes("\r\n") ? "\r\n" : "\n";
  const lines = sdp.split(/\r?\n/);

  const opusPayloadMatch = lines.find((line) => /^a=rtpmap:(\d+)\s+opus\/48000/i.test(line));
  if (!opusPayloadMatch) return sdp;

  const pt = opusPayloadMatch.match(/^a=rtpmap:(\d+)\s+/i)?.[1];
  if (!pt) return sdp;

  const fmtpPrefix = `a=fmtp:${pt} `;
  let updated = false;

  const nextLines = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    updated = true;
    const rawParams = line.slice(fmtpPrefix.length).trim();
    const parts = rawParams ? rawParams.split(";").map((p) => p.trim()).filter(Boolean) : [];
    const map = new Map<string, string>();
    for (const part of parts) {
      const [key, ...rest] = part.split("=");
      if (key) map.set(key.trim().toLowerCase(), rest.join("=").trim());
    }
    map.set("useinbandfec", "1");
    map.set("usedtx", "1");
    const serialized = Array.from(map.entries())
      .map(([k, v]) => (v ? `${k}=${v}` : k))
      .join(";");
    return `${fmtpPrefix}${serialized}`;
  });

  if (!updated) {
    const rtpmapIndex = nextLines.findIndex((line) => line === opusPayloadMatch);
    if (rtpmapIndex >= 0) {
      nextLines.splice(rtpmapIndex + 1, 0, `${fmtpPrefix}minptime=10;useinbandfec=1;usedtx=1`);
    }
  }

  return nextLines.join(lineBreak);
}

export type VideoEffectProcessor = {
  track: MediaStreamTrack;
  stream: MediaStream;
  setEffect: (next: VideoEffectId) => void;
  stop: () => void;
};

function drawFunOverlay(
  ctx: CanvasRenderingContext2D,
  effect: VideoEffectId,
  width: number,
  height: number,
  timeSec: number,
): void {
  if (effect === "soft-blur") {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.24,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.65,
    );
    grad.addColorStop(0, "rgba(11, 20, 26, 0)");
    grad.addColorStop(1, "rgba(11, 20, 26, 0.58)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (effect === "underwater") {
    ctx.fillStyle = "rgba(0, 140, 190, 0.22)";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const x = ((i * 137 + Math.sin(timeSec + i) * 28) % Math.max(1, width));
      const y = height - (((timeSec * (35 + i * 6) + i * 90) % (height + 40)) - 20);
      const radius = 5 + (i % 4) * 3.5;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  if (effect === "puppy-ears") {
    const earW = width * 0.12;
    const earH = height * 0.22;
    const topY = height * 0.1;
    ctx.save();
    ctx.fillStyle = "#8d5524";
    // Left floppy ear
    ctx.beginPath();
    ctx.ellipse(width * 0.34, topY + earH * 0.45, earW * 0.45, earH * 0.55, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Right floppy ear
    ctx.beginPath();
    ctx.ellipse(width * 0.66, topY + earH * 0.45, earW * 0.45, earH * 0.55, -0.35, 0, Math.PI * 2);
    ctx.fill();
    // Inner ear tint
    ctx.fillStyle = "#d99b66";
    ctx.beginPath();
    ctx.ellipse(width * 0.34, topY + earH * 0.47, earW * 0.22, earH * 0.32, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(width * 0.66, topY + earH * 0.47, earW * 0.22, earH * 0.32, -0.35, 0, Math.PI * 2);
    ctx.fill();
    // Cute nose badge near center
    ctx.fillStyle = "#2b1d14";
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.56, width * 0.032, height * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (effect === "karaoke-mic") {
    const pulse = 0.2 + 0.08 * Math.sin(timeSec * 5);
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.35,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      width * 0.7,
    );
    glow.addColorStop(0, `rgba(217, 70, 239, ${pulse})`);
    glow.addColorStop(0.55, "rgba(79, 70, 229, 0.14)");
    glow.addColorStop(1, "rgba(17, 27, 33, 0.5)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.font = `bold ${Math.max(24, Math.round(height * 0.09))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("🎤", width * 0.5, height * 0.88 + Math.sin(timeSec * 4) * 4);
    ctx.restore();
  }
}

function cssFilterForEffect(effect: VideoEffectId): string {
  switch (effect) {
    case "warm":
      return "sepia(0.28) saturate(1.25) brightness(1.06)";
    case "cool":
      return "hue-rotate(12deg) saturate(1.08) brightness(1.03) contrast(1.04)";
    case "vivid":
      return "saturate(1.42) contrast(1.08) brightness(1.04)";
    case "noir":
      return "grayscale(1) contrast(1.22) brightness(1.02)";
    case "underwater":
      return "hue-rotate(155deg) saturate(1.25) brightness(0.98)";
    case "soft-blur":
      return "brightness(1.05) saturate(1.08) contrast(0.97)";
    case "karaoke-mic":
      return "saturate(1.3) contrast(1.1)";
    default:
      return "none";
  }
}

export function createVideoEffectProcessor(
  sourceTrack: MediaStreamTrack,
  initialEffect: VideoEffectId,
): VideoEffectProcessor | null {
  if (typeof document === "undefined" || typeof window === "undefined") return null;

  const settings = sourceTrack.getSettings?.() ?? {};
  const width = Math.min(1280, Math.max(480, settings.width || 640));
  const height = Math.min(720, Math.max(360, settings.height || 480));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") return null;

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = new MediaStream([sourceTrack]);
  void video.play().catch(() => undefined);

  let currentEffect: VideoEffectId = initialEffect;
  let rafId = 0;
  let stopped = false;
  const startMs = performance.now();

  const renderFrame = (nowMs: number) => {
    if (stopped) return;
    if (video.readyState >= 2) {
      ctx.save();
      ctx.filter = cssFilterForEffect(currentEffect);
      ctx.drawImage(video, 0, 0, width, height);
      ctx.restore();
      drawFunOverlay(ctx, currentEffect, width, height, (nowMs - startMs) / 1000);
    }
    rafId = window.requestAnimationFrame(renderFrame);
  };

  rafId = window.requestAnimationFrame(renderFrame);

  const stream = canvas.captureStream(24);
  const track = stream.getVideoTracks()[0];
  if (!track) {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    video.pause();
    video.srcObject = null;
    return null;
  }

  return {
    track,
    stream,
    setEffect: (next) => {
      currentEffect = next;
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(rafId);
      track.stop();
      video.pause();
      video.srcObject = null;
    },
  };
}

/**
 * Mixes microphone audio and shared screen/tab system audio into a single
 * WebRTC audio track so presentations & videos stay audible together.
 */
export function createMixedAudioStream(
  micTrack: MediaStreamTrack | null,
  displayAudioTrack: MediaStreamTrack | null,
): { track: MediaStreamTrack; cleanup: () => void } | null {
  if (typeof window === "undefined") return null;
  if (!micTrack && !displayAudioTrack) return null;
  if (micTrack && !displayAudioTrack) {
    return { track: micTrack, cleanup: () => undefined };
  }
  if (!micTrack && displayAudioTrack) {
    return { track: displayAudioTrack, cleanup: () => undefined };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return displayAudioTrack ? { track: displayAudioTrack, cleanup: () => undefined } : null;
  }

  try {
    const ctx = new AudioCtx();
    const destination = ctx.createMediaStreamDestination();
    if (micTrack) {
      const micSource = ctx.createMediaStreamSource(new MediaStream([micTrack]));
      micSource.connect(destination);
    }
    if (displayAudioTrack) {
      const sysSource = ctx.createMediaStreamSource(new MediaStream([displayAudioTrack]));
      sysSource.connect(destination);
    }
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    const mixedTrack = destination.stream.getAudioTracks()[0];
    if (!mixedTrack) {
      void ctx.close().catch(() => undefined);
      return null;
    }
    return {
      track: mixedTrack,
      cleanup: () => {
        mixedTrack.stop();
        void ctx.close().catch(() => undefined);
      },
    };
  } catch {
    return displayAudioTrack ? { track: displayAudioTrack, cleanup: () => undefined } : null;
  }
}
