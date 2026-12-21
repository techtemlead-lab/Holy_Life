import { createHash } from "node:crypto";

export const COURSE_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const COURSE_VIDEO_KEY_PREFIX = "lesson-video-";
export const COURSE_VIDEO_ACCEPT_ATTR =
  "video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.ogv,.ogg";

type VideoFormatSpec = {
  mimeType: "video/mp4" | "video/webm" | "video/quicktime" | "video/ogg";
  extLabel: "MP4" | "WEBM" | "MOV" | "OGG";
  signature: "ftyp" | "webm" | "ogg";
};

const MIME_SPECS: Record<string, VideoFormatSpec> = {
  "video/mp4": { mimeType: "video/mp4", extLabel: "MP4", signature: "ftyp" },
  "video/webm": { mimeType: "video/webm", extLabel: "WEBM", signature: "webm" },
  "video/quicktime": { mimeType: "video/quicktime", extLabel: "MOV", signature: "ftyp" },
  "video/ogg": { mimeType: "video/ogg", extLabel: "OGG", signature: "ogg" },
  "application/ogg": { mimeType: "video/ogg", extLabel: "OGG", signature: "ogg" },
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogg": "video/ogg",
  ".ogv": "video/ogg",
};

export class CourseVideoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CourseVideoError";
  }
}

export type CourseVideoFilePayload = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: VideoFormatSpec["mimeType"];
  fileName: string;
  fileSize: number;
  sha256: string;
};

export function courseVideoMediaKey(lessonId: string): string {
  return `${COURSE_VIDEO_KEY_PREFIX}${lessonId}`;
}

export function courseVideoStreamUrl(lessonId: string): string {
  return `/api/learning/videos/${encodeURIComponent(lessonId)}`;
}

export function isUploadedCourseVideoUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith("/api/learning/videos/"));
}

export function extractYoutubeVideoId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let candidate: string | null = null;
    if (host === "youtu.be") {
      candidate = url.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (url.pathname === "/watch") {
        candidate = url.searchParams.get("v");
      } else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["live", "shorts", "embed"].includes(parts[0] ?? "")) {
          candidate = parts[1] ?? null;
        }
      }
    }
    if (!candidate) return null;
    const clean = candidate.trim();
    return /^[A-Za-z0-9_-]{11}$/.test(clean) ? clean : null;
  } catch {
    return null;
  }
}

export function detectVideoSourceLabel(url: string | null | undefined): "YouTube" | "Local video" | "Video link" | null {
  if (!url?.trim()) return null;
  if (isUploadedCourseVideoUrl(url)) return "Local video";
  if (extractYoutubeVideoId(url)) return "YouTube";
  return "Video link";
}

function sanitizeVideoFileName(name: string): string {
  const baseName = name.split(/[/\\]/).pop() ?? "";
  const sanitized = baseName
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(-160);
  return sanitized || "lesson-video.mp4";
}

function fileExtension(name: string): string {
  const clean = name.trim().toLowerCase();
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot) : "";
}

function matchesSignature(data: Uint8Array, signature: VideoFormatSpec["signature"]): boolean {
  if (data.length < 12) return false;
  switch (signature) {
    case "ftyp":
      return String.fromCharCode(...data.slice(4, 8)) === "ftyp";
    case "webm":
      return data[0] === 0x1a && data[1] === 0x45 && data[2] === 0xdf && data[3] === 0xa3;
    case "ogg":
      return String.fromCharCode(...data.slice(0, 4)) === "OggS";
    default:
      return false;
  }
}

function resolveVideoFormat(declaredMime: string, fileName: string): VideoFormatSpec {
  const normalizedMime = declaredMime.trim().toLowerCase().split(";")[0]?.trim() ?? "";
  if (normalizedMime && normalizedMime !== "application/octet-stream") {
    const spec = MIME_SPECS[normalizedMime];
    if (!spec) {
      throw new CourseVideoError(
        "Unsupported video format. Upload MP4, WebM, MOV, or OGG video.",
      );
    }
    return spec;
  }
  const ext = fileExtension(fileName);
  const fallbackMime = EXTENSION_TO_MIME[ext];
  if (!fallbackMime) {
    throw new CourseVideoError(
      "Unsupported video extension. Upload MP4, WebM, MOV, or OGG video.",
    );
  }
  return MIME_SPECS[fallbackMime]!;
}

export async function validateUploadedVideoFile(
  entry: FormDataEntryValue | null,
): Promise<CourseVideoFilePayload | null> {
  if (!entry || typeof entry === "string") return null;

  const hasName = Boolean(entry.name?.trim());
  if (entry.size === 0) {
    if (hasName) {
      throw new CourseVideoError("Uploaded video file is empty.");
    }
    return null;
  }

  if (entry.size > COURSE_VIDEO_MAX_BYTES) {
    throw new CourseVideoError("Video file must be 50 MB or smaller.");
  }

  const format = resolveVideoFormat(entry.type ?? "", entry.name ?? "");
  const data = new Uint8Array(await entry.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  if (data.byteLength === 0) {
    throw new CourseVideoError("Uploaded video file is empty.");
  }
  if (data.byteLength > COURSE_VIDEO_MAX_BYTES) {
    throw new CourseVideoError("Video file must be 50 MB or smaller.");
  }
  if (!matchesSignature(data, format.signature)) {
    throw new CourseVideoError("Uploaded video content does not match its declared video format.");
  }

  const fileName = sanitizeVideoFileName(entry.name || `lesson-video.${format.extLabel.toLowerCase()}`);
  const sha256 = createHash("sha256").update(data).digest("hex");

  return {
    data,
    mimeType: format.mimeType,
    fileName,
    fileSize: data.byteLength,
    sha256,
  };
}

export function validateExternalVideoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length > 1000) {
    throw new CourseVideoError("Video URL must be 1000 characters or fewer.");
  }
  if (trimmed.startsWith("/api/learning/videos/")) {
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new CourseVideoError("Video URL must be a valid https:// link.");
  }
  if (parsed.protocol !== "https:") {
    throw new CourseVideoError("Video URL must use https://.");
  }
  return parsed.toString();
}
