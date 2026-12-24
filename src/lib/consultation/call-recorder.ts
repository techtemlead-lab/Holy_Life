export type CompositeRecorderOptions = {
  getPrimaryVideo: () => HTMLVideoElement | null;
  getSecondaryVideo: () => HTMLVideoElement | null;
  getLocalAudioTrack: () => MediaStreamTrack | null;
  getRemoteAudioStream: () => MediaStream | null;
  getLabels: () => { primary: string; secondary: string; code: string };
  onDurationTick?: (seconds: number) => void;
};

export type RecordedClip = {
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
};

export type CompositeCallRecorder = {
  mimeType: string;
  stop: () => Promise<RecordedClip>;
};

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? "";
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.max(dw / vw, dh / vh);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (vw - sw) / 2;
  const sy = (vh - sh) / 2;
  ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function createCompositeCallRecorder(
  options: CompositeRecorderOptions,
): CompositeCallRecorder | null {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof MediaRecorder === "undefined"
  ) {
    return null;
  }

  const width = 1280;
  const height = 720;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") return null;

  const mimeType = pickSupportedRecorderMime();
  if (!mimeType) return null;

  const videoStream = canvas.captureStream(24);
  const outputTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (AudioCtx) {
    try {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const localTrack = options.getLocalAudioTrack();
      if (localTrack && localTrack.readyState === "live") {
        const localSource = audioCtx.createMediaStreamSource(new MediaStream([localTrack]));
        localSource.connect(dest);
      }
      const remoteStream = options.getRemoteAudioStream();
      if (remoteStream && remoteStream.getAudioTracks().some((t) => t.readyState === "live")) {
        const remoteSource = audioCtx.createMediaStreamSource(remoteStream);
        remoteSource.connect(dest);
      }
      if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => undefined);
      const mixedAudioTrack = dest.stream.getAudioTracks()[0];
      if (mixedAudioTrack) {
        outputTracks.push(mixedAudioTrack);
      }
    } catch {
      // Proceed with video-only recording if audio mixing fails
    }
  }

  const combinedStream = new MediaStream(outputTracks);
  const chunks: BlobPart[] = [];
  const startedAt = Date.now();
  let stopped = false;
  let rafId = 0;

  const drawFrame = () => {
    if (stopped) return;
    const labels = options.getLabels();
    ctx.fillStyle = "#0b141a";
    ctx.fillRect(0, 0, width, height);

    const primary = options.getPrimaryVideo();
    if (primary && primary.readyState >= 2 && primary.videoWidth > 0) {
      drawCoverImage(ctx, primary, 0, 0, width, height);
    } else {
      ctx.fillStyle = "#11242b";
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e6f5f0";
      ctx.font = "bold 46px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initialsFor(labels.primary), width / 2, height / 2);
    }

    // Secondary floating PiP corner
    const pipW = 280;
    const pipH = 160;
    const pipX = width - pipW - 28;
    const pipY = height - pipH - 28;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pipX, pipY, pipW, pipH, 16);
    ctx.clip();
    ctx.fillStyle = "#111b21";
    ctx.fillRect(pipX, pipY, pipW, pipH);
    const secondary = options.getSecondaryVideo();
    if (secondary && secondary.readyState >= 2 && secondary.videoWidth > 0) {
      drawCoverImage(ctx, secondary, pipX, pipY, pipW, pipH);
    } else {
      ctx.fillStyle = "#00a884";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initialsFor(labels.secondary), pipX + pipW / 2, pipY + pipH / 2);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pipX, pipY, pipW, pipH, 16);
    ctx.stroke();

    // Subtle REC watermark + room code + timestamp
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
    const secs = String(elapsedSec % 60).padStart(2, "0");
    ctx.fillStyle = "rgba(11, 20, 26, 0.7)";
    ctx.beginPath();
    ctx.roundRect(24, 24, 270, 38, 19);
    ctx.fill();
    ctx.fillStyle = "#ea0038";
    ctx.beginPath();
    ctx.arc(46, 43, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`REC ${mins}:${secs} · ${labels.code}`, 62, 43);

    rafId = window.requestAnimationFrame(drawFrame);
  };

  rafId = window.requestAnimationFrame(drawFrame);

  const durationTimer = window.setInterval(() => {
    if (stopped) return;
    options.onDurationTick?.(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
  }, 500);

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 1_200_000,
    });
  } catch {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    window.clearInterval(durationTimer);
    for (const track of outputTracks) track.stop();
    if (audioCtx) void audioCtx.close().catch(() => undefined);
    return null;
  }

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };
  recorder.start(1000);

  return {
    mimeType: recorder.mimeType || mimeType,
    stop: () =>
      new Promise<RecordedClip>((resolve) => {
        if (stopped) {
          const fallbackType = (recorder.mimeType || mimeType).split(";")[0] || "video/webm";
          resolve({
            blob: new Blob(chunks, { type: fallbackType }),
            mimeType: fallbackType,
            durationSeconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
          });
          return;
        }
        stopped = true;
        window.clearInterval(durationTimer);
        window.cancelAnimationFrame(rafId);

        const finish = () => {
          for (const track of outputTracks) track.stop();
          if (audioCtx) void audioCtx.close().catch(() => undefined);
          const cleanMime = (recorder.mimeType || mimeType).split(";")[0] || "video/webm";
          resolve({
            blob: new Blob(chunks, { type: cleanMime }),
            mimeType: cleanMime,
            durationSeconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
          });
        };

        if (recorder.state !== "inactive") {
          recorder.onstop = finish;
          recorder.stop();
        } else {
          finish();
        }
      }),
  };
}
