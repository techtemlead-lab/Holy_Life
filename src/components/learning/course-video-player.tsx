"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";

type YoutubePlayerLike = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};

type YoutubeNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YoutubePlayerLike }) => void;
        onStateChange?: (event: { data: number; target: YoutubePlayerLike }) => void;
      };
    },
  ) => YoutubePlayerLike;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
};

declare global {
  interface Window {
    YT?: YoutubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YoutubeNamespace | null> | null = null;

function loadYoutubeApi(): Promise<YoutubeNamespace | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YoutubeNamespace | null>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    const prevCallback = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => resolve(window.YT?.Player ? window.YT : null), 9000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof prevCallback === "function") prevCallback();
      resolve(window.YT?.Player ? window.YT : null);
    };

    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        resolve(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function extractYoutubeIdClient(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? null;
    else if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["live", "shorts", "embed"].includes(parts[0] ?? "")) id = parts[1] ?? null;
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const hrs = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

export function CourseVideoPlayer({
  src,
  title,
  posterUrl,
  compact = false,
  className,
}: {
  src: string;
  title: string;
  posterUrl?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const youtubeId = useMemo(() => extractYoutubeIdClient(src), [src]);
  const isYoutube = Boolean(youtubeId);
  const reactId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YoutubePlayerLike | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [ready, setReady] = useState(!isYoutube);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [ytApiFailed, setYtApiFailed] = useState(false);

  const currentSpeed = SPEED_OPTIONS[speedIndex] ?? 1;

  // Mount YouTube IFrame API player with zero YouTube chrome
  useEffect(() => {
    if (!isYoutube || !youtubeId) return;
    let active = true;
    let localPlayer: YoutubePlayerLike | null = null;
    const hostEl = ytHostRef.current;

    void loadYoutubeApi().then((YT) => {
      if (!active || !hostEl) return;
      if (!YT?.Player) {
        setYtApiFailed(true);
        return;
      }
      hostEl.innerHTML = "";
      const mountNode = document.createElement("div");
      mountNode.id = `hl-yt-${reactId.replace(/:/g, "")}`;
      hostEl.appendChild(mountNode);

      localPlayer = new YT.Player(mountNode, {
        videoId: youtubeId,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          cc_load_policy: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (!active) return;
            ytPlayerRef.current = event.target;
            setReady(true);
            const dur = event.target.getDuration();
            if (Number.isFinite(dur) && dur > 0) setDuration(dur);
          },
          onStateChange: (event) => {
            if (!active) return;
            const state = event.data;
            if (state === 1) {
              setPlaying(true);
              setStarted(true);
              setEnded(false);
              const dur = event.target.getDuration();
              if (Number.isFinite(dur) && dur > 0) setDuration(dur);
            } else if (state === 2) {
              setPlaying(false);
            } else if (state === 0) {
              setPlaying(false);
              setEnded(true);
              setCurrentTime(event.target.getDuration() || 0);
            }
          },
        },
      });
    });

    return () => {
      active = false;
      ytPlayerRef.current = null;
      if (localPlayer) {
        try {
          localPlayer.destroy();
        } catch {}
      }
    };
  }, [isYoutube, youtubeId, reactId]);

  // Poll YouTube time smoothly while playing (and cut off cleanly before end-screen suggestions flash)
  useEffect(() => {
    if (!isYoutube || !playing) return;
    const interval = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player) return;
      const cur = player.getCurrentTime();
      const dur = player.getDuration();
      if (Number.isFinite(dur) && dur > 0) {
        setDuration(dur);
        if (dur > 3 && cur >= dur - 0.6) {
          player.pauseVideo();
          setPlaying(false);
          setEnded(true);
          setCurrentTime(dur);
          return;
        }
      }
      if (Number.isFinite(cur) && cur >= 0) {
        setCurrentTime(cur);
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [isYoutube, playing]);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === containerRef.current));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (playing) {
      hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 2600);
    }
  };

  const togglePlay = () => {
    if (isYoutube) {
      const player = ytPlayerRef.current;
      if (!player) return;
      if (ended) {
        player.seekTo(0, true);
        player.playVideo();
        setEnded(false);
        setStarted(true);
        setPlaying(true);
      } else if (playing) {
        player.pauseVideo();
        setPlaying(false);
      } else {
        player.playVideo();
        setStarted(true);
        setPlaying(true);
      }
    } else {
      const vid = videoRef.current;
      if (!vid) return;
      if (ended) {
        vid.currentTime = 0;
        void vid.play();
        setEnded(false);
      } else if (vid.paused) {
        void vid.play();
        setStarted(true);
      } else {
        vid.pause();
      }
    }
    revealControls();
  };

  const seekBy = (delta: number) => {
    const target = Math.max(0, Math.min(duration || 0, currentTime + delta));
    setCurrentTime(target);
    if (ended && target < (duration || 0) - 0.5) setEnded(false);
    if (isYoutube) {
      ytPlayerRef.current?.seekTo(target, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = target;
    }
    revealControls();
  };

  const handleSeekInput = (value: number) => {
    setCurrentTime(value);
    if (ended && value < (duration || 0) - 0.5) setEnded(false);
    if (isYoutube) {
      ytPlayerRef.current?.seekTo(value, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = value;
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (isYoutube) {
      if (nextMuted) ytPlayerRef.current?.mute();
      else {
        ytPlayerRef.current?.unMute();
        ytPlayerRef.current?.setVolume(Math.round(volume * 100));
      }
    } else if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const shouldMute = nextVol <= 0;
    setMuted(shouldMute);
    if (isYoutube) {
      if (shouldMute) ytPlayerRef.current?.mute();
      else {
        ytPlayerRef.current?.unMute();
        ytPlayerRef.current?.setVolume(Math.round(nextVol * 100));
      }
    } else if (videoRef.current) {
      videoRef.current.volume = nextVol;
      videoRef.current.muted = shouldMute;
    }
  };

  const cycleSpeed = () => {
    const nextIndex = (speedIndex + 1) % SPEED_OPTIONS.length;
    const rate = SPEED_OPTIONS[nextIndex] ?? 1;
    setSpeedIndex(nextIndex);
    if (isYoutube) ytPlayerRef.current?.setPlaybackRate(rate);
    else if (videoRef.current) videoRef.current.playbackRate = rate;
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {}
  };

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const showBrandedCover = !playing || ended || !started;
  const computedPoster =
    posterUrl || (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null);

  if (isYoutube && ytApiFailed && youtubeId) {
    return (
      <div
        className={cn(
          "relative aspect-video w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-lg",
          className,
        )}
      >
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          className="h-full w-full border-0"
          referrerPolicy="strict-origin-when-cross-origin"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?controls=0&rel=0&modestbranding=1&iv_load_policy=3&fs=0`}
          title={title}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative aspect-video w-full select-none overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 text-white shadow-lg",
        compact ? "rounded-xl" : "",
        className,
      )}
      data-player-source={isYoutube ? "youtube-masked" : "local-video"}
      onMouseLeave={() => {
        if (playing) setControlsVisible(false);
      }}
      onMouseMove={revealControls}
      ref={containerRef}
    >
      {/* Video Engine */}
      {isYoutube ? (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:scale-[1.08] [&_iframe]:border-0"
          ref={ytHostRef}
        />
      ) : (
        <video
          className={cn("h-full w-full", isFullscreen ? "object-contain" : "object-cover")}
          controls={false}
          controlsList="nodownload"
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            setReady(true);
          }}
          onPause={() => setPlaying(false)}
          onPlay={() => {
            setPlaying(true);
            setStarted(true);
            setEnded(false);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          playsInline
          poster={posterUrl ?? undefined}
          preload="metadata"
          ref={videoRef}
          src={src}
        />
      )}

      {/* Branded Cover Overlay: completely hides YouTube pause/end recommendations & chrome */}
      {showBrandedCover ? (
        <div
          aria-label={ended ? "Replay video" : "Play video"}
          className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center bg-zinc-950/88 px-6 text-center transition-opacity"
          onClick={togglePlay}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              togglePlay();
            }
          }}
        >
          {computedPoster && !started ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={title}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              src={computedPoster}
            />
          ) : null}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/45 to-zinc-950/60" />

          <div className="relative z-10 flex flex-col items-center gap-2 pb-12 sm:gap-3 sm:pb-0">
            <span
              className={cn(
                "inline-flex items-center justify-center rounded-full border border-white/25 shadow-xl transition-transform duration-150 hover:scale-105",
                compact ? "size-12" : "size-12 sm:size-16",
              )}
              style={{ backgroundColor: "#0f766e", color: "#ffffff" }}
            >
              {ended ? (
                <RotateCcw className={compact ? "size-5" : "size-5 sm:size-6"} />
              ) : (
                <Play
                  className={cn(
                    compact ? "size-5" : "size-5 sm:size-7",
                    "translate-x-0.5 fill-white",
                  )}
                />
              )}
            </span>
            {!compact ? (
              <div className="max-w-lg space-y-1">
                <span className="inline-block rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                  {ended ? "Lesson finished" : !started ? "Holy Life Academy" : "Paused"}
                </span>
                <p className="line-clamp-1 text-xs font-semibold text-white sm:line-clamp-2 sm:text-base">
                  {title}
                </p>
                {!ready && isYoutube ? (
                  <p className="text-[11px] text-zinc-300">Preparing video player...</p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* Invisible interaction shield while playing — blocks all clicks/hovers from hitting YouTube iframe */
        <div
          aria-label="Toggle playback"
          className="absolute inset-0 z-10 cursor-pointer"
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
        />
      )}

      {/* Subtle Holy Life native watermark badge (top-left) */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/95 backdrop-blur-sm">
        <span className="inline-block size-1.5 rounded-full bg-teal-400" />
        <span>Holy Life Player</span>
      </div>

      {/* Custom Native Controls Bar */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pt-6 pb-2.5 transition-opacity duration-200 sm:px-4",
          controlsVisible || !playing ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {/* Custom Seek Bar */}
        <div className="relative mb-2 flex h-4 items-center">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-teal-400 transition-[width] duration-100"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            aria-label="Seek video"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            max={duration > 0 ? duration : 100}
            min={0}
            onChange={(e) => handleSeekInput(Number(e.target.value))}
            step={0.5}
            type="range"
            value={currentTime}
          />
        </div>

        {/* Control Buttons Row */}
        <div className="flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              aria-label={playing ? "Pause" : "Play"}
              className="inline-flex size-8 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-teal-600"
              onClick={togglePlay}
              style={{ color: "#ffffff" }}
              type="button"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4 translate-x-px" />}
            </button>

            <button
              aria-label="Back 10 seconds"
              className="hidden size-7 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white sm:inline-flex"
              onClick={() => seekBy(-10)}
              style={{ color: "#ffffff" }}
              type="button"
            >
              <RotateCcw className="size-3.5" />
            </button>
            <button
              aria-label="Forward 10 seconds"
              className="hidden size-7 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white sm:inline-flex"
              onClick={() => seekBy(10)}
              style={{ color: "#ffffff" }}
              type="button"
            >
              <RotateCw className="size-3.5" />
            </button>

            <span className="ml-1 font-mono text-[11px] font-medium tabular-nums text-white/90">
              {formatTime(currentTime)} <span className="text-white/50">/</span> {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                aria-label={muted ? "Unmute" : "Mute"}
                className="inline-flex size-7 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/15"
                onClick={toggleMute}
                style={{ color: "#ffffff" }}
                type="button"
              >
                {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
              <input
                aria-label="Volume"
                className="h-1 w-16 cursor-pointer accent-teal-400"
                max={1}
                min={0}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                step={0.05}
                type="range"
                value={muted ? 0 : volume}
              />
            </div>

            <button
              aria-label="Playback speed"
              className="inline-flex h-7 min-w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 px-2 text-[11px] font-semibold tabular-nums text-white transition-colors hover:bg-white/20"
              onClick={cycleSpeed}
              style={{ color: "#ffffff" }}
              type="button"
            >
              {currentSpeed}x
            </button>

            <button
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="inline-flex size-7 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/15"
              onClick={toggleFullscreen}
              style={{ color: "#ffffff" }}
              type="button"
            >
              {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
