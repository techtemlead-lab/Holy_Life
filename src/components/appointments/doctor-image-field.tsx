"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, Upload, UploadCloud } from "lucide-react";

export function DoctorImageField({
  currentImageUrl,
  doctorName,
}: {
  currentImageUrl: string | null;
  doctorName: string;
}) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const safeCurrentImageUrl = currentImageUrl?.startsWith("/api/doctors/")
    ? currentImageUrl
    : null;

  const [mode, setMode] = useState<"upload" | "url">("upload");
  const [previewUrl, setPreviewUrl] = useState<string | null>(safeCurrentImageUrl);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  function revokeObjectUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }

  function chooseFile(file: File | null) {
    revokeObjectUrl();
    if (!file) {
      setPreviewUrl(removeImage ? null : safeCurrentImageUrl);
      setSelectedName(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    setMode("upload");
    setImageUrlInput("");
    setPreviewUrl(objectUrl);
    setSelectedName(file.name);
    setRemoveImage(false);
  }

  function handleUrlChange(nextUrl: string) {
    revokeObjectUrl();
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSelectedName(null);
    setImageUrlInput(nextUrl);
    const trimmed = nextUrl.trim();
    if (/^https:\/\//i.test(trimmed)) {
      setPreviewUrl(trimmed);
      setRemoveImage(false);
    } else if (!trimmed) {
      setPreviewUrl(removeImage ? null : safeCurrentImageUrl);
    }
  }

  function switchMode(nextMode: "upload" | "url") {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === "upload") {
      setImageUrlInput("");
      if (!selectedName) {
        setPreviewUrl(removeImage ? null : safeCurrentImageUrl);
      }
    } else {
      revokeObjectUrl();
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedName(null);
      const trimmed = imageUrlInput.trim();
      setPreviewUrl(
        /^https:\/\//i.test(trimmed) ? trimmed : removeImage ? null : safeCurrentImageUrl,
      );
    }
  }

  function handleRemoveClick() {
    if (removeImage) {
      setRemoveImage(false);
      setPreviewUrl(safeCurrentImageUrl);
      return;
    }
    revokeObjectUrl();
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSelectedName(null);
    setImageUrlInput("");
    setPreviewUrl(null);
    setRemoveImage(true);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (fileInputRef.current && typeof DataTransfer !== "undefined") {
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInputRef.current.files = dt.files;
    }
    chooseFile(file);
  }

  const initials =
    doctorName
      .replace(/^Dr\.?\s+/i, "")
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "DR";

  const hasPhoto = Boolean(previewUrl || safeCurrentImageUrl || selectedName);

  return (
    <div className="space-y-3">
      <h3 className="font-[family-name:var(--font-display-stack)] text-[14.5px] font-bold text-foreground">
        Profile Photo
      </h3>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Square Rounded Portrait Preview + Floating Camera Button */}
        <div
          aria-label={`${doctorName} profile photo preview`}
          className="relative flex size-[152px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/85 bg-gradient-to-br from-slate-100 to-emerald-50/60 shadow-2xs dark:from-slate-900 dark:to-emerald-950/40"
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={`${doctorName} profile preview`}
              className="size-full object-cover object-top"
              src={previewUrl}
            />
          ) : (
            <span className="font-[family-name:var(--font-display-stack)] text-3xl font-bold tracking-tight text-emerald-900/65 dark:text-emerald-300/70">
              {initials}
            </span>
          )}
          <button
            aria-label="Change profile photo"
            className="absolute right-2.5 bottom-2.5 inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-white/95 text-slate-800 shadow-md transition hover:scale-105 hover:bg-white dark:bg-slate-800/95 dark:text-slate-100"
            onClick={() => {
              setMode("upload");
              fileInputRef.current?.click();
            }}
            title="Upload photo"
            type="button"
          >
            <Camera className="size-4" />
          </button>
        </div>

        {/* Right: Dropzone / URL Input + Segmented Switch + Actions */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Keep both inputs mounted in DOM so form submits cleanly */}
          <input
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            id={inputId}
            name="profileImage"
            onChange={(event) => chooseFile(event.currentTarget.files?.[0] ?? null)}
            ref={fileInputRef}
            type="file"
          />
          <input
            checked={removeImage}
            className="sr-only"
            name="removeProfileImage"
            readOnly
            type="checkbox"
          />

          <div className={mode === "upload" ? "block" : "hidden"}>
            <div
              className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-4 text-center transition ${
                isDragging
                  ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40"
                  : "border-slate-300/90 bg-slate-50/60 hover:border-emerald-600/60 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-900/35"
              }`}
              onClick={() => fileInputRef.current?.click()}
              onDragLeave={() => setIsDragging(false)}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDrop={handleDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
            >
              <UploadCloud className="mb-1.5 size-6 text-slate-500 dark:text-slate-400" />
              <span className="text-[13px] font-semibold text-foreground">
                {selectedName ? selectedName : "Drop photo here or click to browse"}
              </span>
              <span className="mt-0.5 text-[11.5px] text-muted-foreground">
                JPG, PNG, WebP · Max 2 MB · 800×800px
              </span>
            </div>
          </div>

          <div className={mode === "url" ? "space-y-1.5" : "hidden"}>
            <div className="rounded-xl border border-border bg-background p-3.5">
              <label className="block space-y-1.5">
                <span className="block text-[12px] font-semibold text-muted-foreground">
                  Public HTTPS image URL
                </span>
                <input
                  className="doctor-unstyled-input h-10 w-full rounded-lg border border-border bg-background px-3 text-[13.5px] text-foreground transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  name="profileImageUrl"
                  onChange={(event) => handleUrlChange(event.currentTarget.value)}
                  placeholder="https://example.com/doctor-portrait.jpg"
                  type="text"
                  value={imageUrlInput}
                />
                <span className="block text-[11.5px] text-muted-foreground">
                  Public HTTPS JPG, PNG, or WEBP URL · Max 2 MB
                </span>
              </label>
            </div>
          </div>

          {/* Segmented Toggle: Upload File | Image URL */}
          <div className="grid grid-cols-2 rounded-xl border border-border/80 bg-secondary/45 p-1">
            <button
              className={`h-8 cursor-pointer rounded-lg text-[12.5px] font-semibold transition ${
                mode === "upload"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => switchMode("upload")}
              type="button"
            >
              Upload File
            </button>
            <button
              className={`h-8 cursor-pointer rounded-lg text-[12.5px] font-semibold transition ${
                mode === "url"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => switchMode("url")}
              type="button"
            >
              Image URL
            </button>
          </div>

          {/* Action links */}
          <div className="flex flex-wrap items-center gap-4 pt-0.5 text-[12.5px] font-semibold">
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 text-foreground transition hover:text-emerald-700 dark:hover:text-emerald-400"
              onClick={() => {
                setMode("upload");
                fileInputRef.current?.click();
              }}
              type="button"
            >
              <Upload className="size-3.5" />
              {hasPhoto ? "Replace photo" : "Upload photo"}
            </button>
            {hasPhoto ? (
              <button
                className="cursor-pointer text-rose-600 transition hover:text-rose-700 dark:text-rose-400"
                onClick={handleRemoveClick}
                type="button"
              >
                {removeImage ? "Undo remove" : "Remove"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
