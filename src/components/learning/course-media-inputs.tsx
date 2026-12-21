"use client";

import React, { useMemo, useRef, useState } from "react";
import { ImagePlus, Link2, Upload, Video, X } from "lucide-react";
import { CourseVideoPlayer } from "@/components/learning/course-video-player";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isYoutubeUrlClient(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com";
  } catch {
    return false;
  }
}

export function ThumbnailPreviewEnhancer({
  currentUrl,
  locale = "en",
  layout = "split",
  children,
}: {
  currentUrl?: string | null;
  locale?: Locale;
  layout?: "split" | "stacked";
  children: React.ReactNode;
}) {
  const isBn = locale === "bn";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(currentUrl ?? "");
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const handleChange = (event: React.ChangeEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.name === "thumbnailFile") {
      const file = target.files?.[0];
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (file) {
        const nextUrl = URL.createObjectURL(file);
        objectUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
        setFileLabel(`${file.name} (${formatFileSize(file.size)})`);
      } else {
        setFileLabel(null);
        setPreviewUrl(currentUrl ?? "");
      }
    } else if (target.name === "thumbnailUrl") {
      const next = target.value.trim();
      setPreviewUrl(next || currentUrl || "");
      setFileLabel(null);
    } else if (target.name === "removeThumbnail") {
      if (target.checked) {
        setPreviewUrl("");
        setFileLabel(null);
      } else {
        setPreviewUrl(currentUrl ?? "");
      }
    }
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4",
        layout === "split" ? "lg:grid-cols-[minmax(0,1fr)_280px]" : "",
      )}
      onChange={handleChange}
      ref={rootRef}
    >
      <div className={cn("space-y-3", layout === "stacked" ? "order-2" : "")}>{children}</div>
      <div
        className={cn(
          "flex flex-col justify-between rounded-xl border border-dashed border-border bg-secondary/25 p-3",
          layout === "stacked" ? "order-1" : "",
        )}
      >
        <div>
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {isBn ? "থাম্বনেইল প্রিভিউ" : "Thumbnail preview"}
          </span>
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-card">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt={isBn ? "কোর্স থাম্বনেইল প্রিভিউ" : "Course thumbnail preview"}
                className="h-full w-full object-cover"
                src={previewUrl}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                <ImagePlus className="size-7 opacity-60" />
                <span className="text-[11px]">
                  {isBn ? "১৬:৯ অনুপাত প্রস্তাবিত (JPG/PNG/WebP)" : "16:9 recommended (JPG/PNG/WebP)"}
                </span>
              </div>
            )}
          </div>
        </div>
        {fileLabel ? (
          <p className="mt-2 truncate text-[11px] font-medium text-teal-700 dark:text-teal-300">
            {isBn ? `নির্বাচিত: ${fileLabel}` : `Selected: ${fileLabel}`}
          </p>
        ) : currentUrl ? (
          <p className="mt-2 truncate text-[11px] text-muted-foreground">
            {isBn ? "বর্তমান ছবি সংরক্ষিত আছে" : "Current image saved"}
          </p>
        ) : (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {isBn ? "সর্বোচ্চ ৫ MB · আপলোড করুন বা লিংক দিন" : "Max 5 MB · Upload or paste URL"}
          </p>
        )}
      </div>
    </div>
  );
}

export function LessonVideoSourceField({
  initialUrl = "",
  lessonTitle = "Video preview",
  allowRemove = false,
  showLivePreview = true,
  locale = "en",
}: {
  initialUrl?: string | null;
  lessonTitle?: string;
  allowRemove?: boolean;
  showLivePreview?: boolean;
  locale?: Locale;
}) {
  const isBn = locale === "bn";
  const safeInitial = initialUrl ?? "";
  const startsAsLocal = safeInitial.startsWith("/api/learning/videos/");
  const [sourceMode, setSourceMode] = useState<"youtube" | "upload">(
    startsAsLocal ? "upload" : "youtube",
  );
  const [urlValue, setUrlValue] = useState<string>(startsAsLocal ? "" : safeInitial);
  const [pickedFile, setPickedFile] = useState<{ name: string; size: number; url: string } | null>(null);
  const [removeChecked, setRemoveChecked] = useState(false);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewSrc = useMemo(() => {
    if (removeChecked) return "";
    if (sourceMode === "upload") {
      if (pickedFile?.url) return pickedFile.url;
      if (startsAsLocal) return safeInitial;
      return "";
    }
    return urlValue.trim();
  }, [pickedFile?.url, removeChecked, safeInitial, sourceMode, startsAsLocal, urlValue]);

  const handleModeChange = (next: "youtube" | "upload") => {
    setSourceMode(next);
    setRemoveChecked(false);
    if (next === "youtube") {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (pickedFile?.url) URL.revokeObjectURL(pickedFile.url);
      setPickedFile(null);
    } else {
      setUrlValue("");
      if (urlInputRef.current) urlInputRef.current.value = "";
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (pickedFile?.url) URL.revokeObjectURL(pickedFile.url);
    if (!file) {
      setPickedFile(null);
      return;
    }
    setRemoveChecked(false);
    setPickedFile({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
    });
  };

  const urlLooksYoutube = urlValue.trim() ? isYoutubeUrlClient(urlValue) : false;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
            <Video className="size-3.5" />
          </span>
          <div>
            <strong className="block text-xs font-semibold text-foreground">
              {isBn ? "ভিডিও সোর্স" : "Video source"}
            </strong>
            <span className="text-[11px] text-muted-foreground">
              {isBn
                ? "ইউটিউব লিংক স্বয়ংক্রিয়ভাবে আমাদের নিজস্ব প্লেয়ারে চলবে (কোনো ইউটিউব বার বা সাজেশন ছাড়া)।"
                : "YouTube links automatically play inside our branded native player with zero YouTube suggestions."}
            </span>
          </div>
        </div>

        <div
          className="inline-flex rounded-lg border border-border bg-background p-0.5"
          role="tablist"
        >
          <button
            aria-selected={sourceMode === "youtube"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              sourceMode === "youtube"
                ? "bg-teal-600 text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => handleModeChange("youtube")}
            role="tab"
            style={sourceMode === "youtube" ? { color: "#ffffff", backgroundColor: "#0f766e" } : undefined}
            type="button"
          >
            <Link2 className="size-3.5" />
            <span>{isBn ? "ইউটিউব লিংক" : "YouTube link"}</span>
          </button>
          <button
            aria-selected={sourceMode === "upload"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              sourceMode === "upload"
                ? "bg-teal-600 text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => handleModeChange("upload")}
            role="tab"
            style={sourceMode === "upload" ? { color: "#ffffff", backgroundColor: "#0f766e" } : undefined}
            type="button"
          >
            <Upload className="size-3.5" />
            <span>{isBn ? "লোকাল ভিডিও আপলোড" : "Upload local video"}</span>
          </button>
        </div>
      </div>

      {/* YouTube / HTTPS Link Input */}
      <div className={cn("space-y-1.5", sourceMode !== "youtube" ? "hidden" : "")}>
        <label className="form-field">
          <span>{isBn ? "ইউটিউব বা HTTPS ভিডিও লিংক" : "YouTube or HTTPS video link"}</span>
          <input
            disabled={removeChecked}
            maxLength={1000}
            name="videoUrl"
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
            ref={urlInputRef}
            type="url"
            value={urlValue}
          />
        </label>
        {urlValue.trim() ? (
          <p className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
            {urlLooksYoutube
              ? isBn
                ? "✓ ইউটিউব লিংক শনাক্ত হয়েছে — আমাদের নিজস্ব প্লেয়ারে চলবে।"
                : "✓ YouTube link detected — will render in Holy Life Player (no YouTube bar, no suggestions)."
              : isBn
                ? "ডিরেক্ট HTTPS ভিডিও লিংক।"
                : "Direct HTTPS video link."}
          </p>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            {isBn
              ? "YouTube watch, youtu.be, Shorts, Live অথবা ডিরেক্ট HTTPS MP4 লিংক সমর্থিত।"
              : "Supports YouTube watch, youtu.be, Shorts, Live, or direct HTTPS MP4 links."}
          </p>
        )}
      </div>

      {/* Local Video Upload Input */}
      <div className={cn("space-y-2", sourceMode !== "upload" ? "hidden" : "")}>
        <label className="form-field">
          <span>
            {isBn
              ? "ভিডিও ফাইল আপলোড করুন (MP4, WebM, MOV, OGG · সর্বোচ্চ ৫০ MB)"
              : "Upload video file (MP4, WebM, MOV, OGG · max 50 MB)"}
          </span>
          <input
            accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.ogv,.ogg"
            disabled={removeChecked}
            name="videoFile"
            onChange={handleFileChange}
            ref={fileInputRef}
            type="file"
          />
        </label>
        {pickedFile ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-200">
            <span className="truncate font-medium">
              {pickedFile.name} ({formatFileSize(pickedFile.size)})
            </span>
            <button
              className="rounded p-0.5 hover:bg-teal-200/60 dark:hover:bg-teal-900"
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = "";
                URL.revokeObjectURL(pickedFile.url);
                setPickedFile(null);
              }}
              type="button"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : startsAsLocal ? (
          <p className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
            {isBn
              ? "✓ লোকাল ভিডিও আগে থেকেই আপলোড করা আছে। পরিবর্তন করতে চাইলে নতুন ফাইল দিন।"
              : "✓ Local video already uploaded. Upload a new file only if you want to replace it."}
          </p>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            {isBn
              ? "মিডিয়া স্টোরেজে প্রাইভেটভাবে সংরক্ষিত থাকবে এবং শুধু এনরোল করা শিক্ষার্থীরা দেখতে পারবেন।"
              : "Stored privately in Holy Life media storage and streamed with HTTP Range seeking only to enrolled learners."}
          </p>
        )}
      </div>

      {allowRemove && safeInitial ? (
        <label className="form-check">
          <input
            checked={removeChecked}
            name="removeVideo"
            onChange={(e) => setRemoveChecked(e.target.checked)}
            type="checkbox"
          />
          <span>
            <strong>{isBn ? "বর্তমান ভিডিও মুছুন" : "Remove current video"}</strong>
            <small className="block text-[11px] text-muted-foreground">
              {startsAsLocal
                ? isBn
                  ? "আপলোড করা লোকাল ভিডিও ফাইলটি মুছে ফেলা হবে।"
                  : "Deletes the uploaded local video file."
                : isBn
                  ? "সংরক্ষিত ভিডিও লিংকটি সরিয়ে ফেলা হবে।"
                  : "Clears the saved video link."}
            </small>
          </span>
        </label>
      ) : null}

      {showLivePreview && previewSrc ? (
        <div className="pt-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {isBn ? "লাইভ প্লেয়ার প্রিভিউ" : "Live player preview"}
          </span>
          <CourseVideoPlayer compact src={previewSrc} title={lessonTitle} />
        </div>
      ) : null}
    </div>
  );
}
