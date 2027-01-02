"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Trash2, UploadCloud } from "lucide-react";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

export function ProgramCoverImagePicker({
  value,
  defaultValue = "",
  onChange,
  name = "coverImageUrl",
  label = "Program Cover Image",
  helper = "Recommended 16:9 image (PNG, JPG, or WEBP · max 5 MB). Shown on public program cards, detail page, and admin studio.",
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (url: string) => void;
  name?: string;
  label?: string;
  helper?: string;
}) {
  const [internalUrl, setInternalUrl] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState(value ?? defaultValue);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const currentUrl = value !== undefined ? value : internalUrl;

  function updateUrl(next: string) {
    setInternalUrl(next);
    setUrlDraft(next);
    onChange?.(next);
  }

  async function handleFileSelect(file: File | null | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/avif"].includes(file.type)) {
      toast.error("Please upload a PNG, JPG, WEBP, or AVIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch("/api/admin/healthcare/programs/upload-image", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        toast.error(data.error || "Could not upload image.");
        return;
      }
      updateUrl(data.url);
      toast.success("Program cover image uploaded!");
    } catch {
      toast.error("Network error while uploading image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function applyUrlDraft() {
    const clean = urlDraft.trim();
    if (!clean) {
      updateUrl("");
      setShowUrlInput(false);
      return;
    }
    if (
      clean.startsWith("/api/media/") ||
      clean.startsWith("/images/") ||
      clean.startsWith("https://") ||
      clean.startsWith("http://")
    ) {
      updateUrl(clean);
      setShowUrlInput(false);
      toast.success("Image URL attached!");
      return;
    }
    toast.error("Enter a valid https:// image URL or upload a file.");
  }

  return (
    <div className="space-y-3">
      <input name={name} type="hidden" value={currentUrl} />
      <input
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="hidden"
        onChange={(e) => void handleFileSelect(e.target.files?.[0])}
        ref={fileRef}
        type="file"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-foreground">{label}</p>
          <p className="text-[11px] text-muted-foreground">{helper}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            className="ui-button ui-button-secondary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            type="button"
          >
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <UploadCloud className="size-3.5" />}
            {uploading ? "Uploading…" : currentUrl ? "Change File" : "Upload Image"}
          </button>
          <button
            className="ui-button ui-button-secondary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
            onClick={() => {
              setUrlDraft(currentUrl);
              setShowUrlInput((v) => !v);
            }}
            type="button"
          >
            <Link2 className="size-3.5" />
            Use URL
          </button>
          {currentUrl ? (
            <button
              aria-label="Remove cover image"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              onClick={() => updateUrl("")}
              type="button"
            >
              <Trash2 className="size-3.5" />
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {showUrlInput ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-2.5">
          <input
            className="h-9 min-w-[220px] flex-1 rounded-lg border border-input bg-background px-3 text-xs"
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/program-cover.jpg"
            type="url"
            value={urlDraft}
          />
          <button
            className="ui-button ui-button-primary h-9 cursor-pointer px-3.5 text-xs"
            onClick={applyUrlDraft}
            type="button"
          >
            Apply URL
          </button>
        </div>
      ) : null}

      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border-2 border-dashed transition",
          currentUrl
            ? "border-emerald-300 bg-emerald-50/20 dark:border-emerald-800"
            : "cursor-pointer border-border bg-muted/20 hover:border-emerald-400 hover:bg-emerald-50/20",
        )}
        onClick={() => {
          if (!currentUrl && !uploading) fileRef.current?.click();
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFileSelect(e.dataTransfer.files?.[0]);
        }}
      >
        {currentUrl ? (
          <div className="relative aspect-[16/7] w-full overflow-hidden bg-muted">
            {/* Supports both public /api/media/[key] assets and user-provided external URLs */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Program cover preview"
              className="h-full w-full object-cover"
              src={currentUrl}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3">
              <p className="truncate text-[11px] font-medium text-white/95">
                {currentUrl}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
            </span>
            <p className="mt-2.5 text-xs font-bold text-foreground">
              {uploading ? "Uploading image…" : "Click or drag & drop a cover image here"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              PNG, JPG, WEBP or AVIF · Max 5 MB
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
