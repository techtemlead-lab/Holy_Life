import { createHash } from "node:crypto";

export const COURSE_RESOURCE_MAX_BYTES = 10 * 1024 * 1024;
export const COURSE_RESOURCE_KEY_PREFIX = "course-resource-";
export const COURSE_RESOURCE_ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx,.zip,.txt,.md,.csv";

const INLINE_PREVIEWABLE_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

type ResourceFormatSpec = {
  mimeType: string;
  fileType: string;
  signature: "pdf" | "png" | "jpg" | "webp" | "zip" | "text";
};

const MIME_SPECS: Record<string, ResourceFormatSpec> = {
  "application/pdf": { mimeType: "application/pdf", fileType: "PDF", signature: "pdf" },
  "image/png": { mimeType: "image/png", fileType: "PNG", signature: "png" },
  "image/jpeg": { mimeType: "image/jpeg", fileType: "JPG", signature: "jpg" },
  "image/webp": { mimeType: "image/webp", fileType: "WEBP", signature: "webp" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    fileType: "DOCX",
    signature: "zip",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileType: "XLSX",
    signature: "zip",
  },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    fileType: "PPTX",
    signature: "zip",
  },
  "application/zip": { mimeType: "application/zip", fileType: "ZIP", signature: "zip" },
  "application/x-zip-compressed": { mimeType: "application/zip", fileType: "ZIP", signature: "zip" },
  "text/plain": { mimeType: "text/plain", fileType: "TXT", signature: "text" },
  "text/markdown": { mimeType: "text/markdown", fileType: "MD", signature: "text" },
  "text/csv": { mimeType: "text/csv", fileType: "CSV", signature: "text" },
  "application/csv": { mimeType: "text/csv", fileType: "CSV", signature: "text" },
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
};

const EXTERNAL_EXTENSION_FILE_TYPES: Record<string, string> = {
  ".pdf": "PDF",
  ".docx": "DOCX",
  ".xlsx": "XLSX",
  ".pptx": "PPTX",
  ".zip": "ZIP",
  ".png": "PNG",
  ".jpg": "JPG",
  ".jpeg": "JPG",
  ".webp": "WEBP",
  ".csv": "CSV",
  ".txt": "TXT",
  ".md": "MD",
};

export class CourseResourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CourseResourceError";
  }
}

export type CourseResourceFilePayload = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: string;
  fileName: string;
  fileSize: number;
  sha256: string;
  fileType: string;
};

export type ValidatedCourseResourceInput =
  | {
      kind: "upload";
      title: string;
      position: number;
      isDownloadable: boolean;
      file: CourseResourceFilePayload;
    }
  | {
      kind: "link";
      title: string;
      position: number;
      isDownloadable: boolean;
      url: string;
      fileType: string;
    };

export function courseResourceMediaKey(resourceId: string): string {
  return `${COURSE_RESOURCE_KEY_PREFIX}${resourceId}`;
}

export function courseResourceDownloadUrl(resourceId: string): string {
  return `/api/learning/resources/${resourceId}`;
}

export function isUploadedCourseResourceUrl(url: string): boolean {
  return url.startsWith("/api/learning/resources/");
}

export function canInlinePreviewResourceMime(mimeType: string): boolean {
  return INLINE_PREVIEWABLE_MIME_TYPES.has(mimeType.toLowerCase());
}

export function sanitizeResourceFileName(name: string): string {
  const baseName = name.split(/[/\\]/).pop() ?? "";
  const sanitized = baseName
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(-160);
  return sanitized || "course-resource";
}

export function buildResourceContentDisposition(
  fileName: string,
  mode: "attachment" | "inline",
): string {
  const safeName = sanitizeResourceFileName(fileName);
  const encoded = encodeURIComponent(safeName);
  return `${mode}; filename="${safeName}"; filename*=UTF-8''${encoded}`;
}

function fileExtension(name: string): string {
  const clean = name.trim().toLowerCase();
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot) : "";
}

function startsWithBytes(data: Uint8Array, expected: number[], offset = 0): boolean {
  if (data.length < offset + expected.length) return false;
  return expected.every((byte, idx) => data[offset + idx] === byte);
}

function validateFileSignature(data: Uint8Array, signature: ResourceFormatSpec["signature"]): boolean {
  if (data.length === 0) return false;
  switch (signature) {
    case "pdf":
      return data.length >= 5 && String.fromCharCode(...data.slice(0, 5)) === "%PDF-";
    case "png":
      return startsWithBytes(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg":
      return startsWithBytes(data, [0xff, 0xd8, 0xff]);
    case "webp":
      return (
        data.length >= 12 &&
        String.fromCharCode(...data.slice(0, 4)) === "RIFF" &&
        String.fromCharCode(...data.slice(8, 12)) === "WEBP"
      );
    case "zip":
      return startsWithBytes(data, [0x50, 0x4b, 0x03, 0x04]);
    case "text":
      return !data.includes(0);
    default:
      return false;
  }
}

function resolveResourceFormat(declaredMime: string, fileName: string): ResourceFormatSpec {
  const normalizedMime = declaredMime.trim().toLowerCase().split(";")[0]?.trim() ?? "";
  if (normalizedMime && normalizedMime !== "application/octet-stream") {
    const spec = MIME_SPECS[normalizedMime];
    if (!spec) {
      throw new CourseResourceError(
        "Unsupported file type. Upload PDF, DOCX, XLSX, PPTX, ZIP, PNG, JPG, WEBP, TXT, MD, or CSV.",
      );
    }
    return spec;
  }

  const ext = fileExtension(fileName);
  const fallbackMime = EXTENSION_TO_MIME[ext];
  if (!fallbackMime) {
    throw new CourseResourceError(
      "Unsupported file extension. Upload PDF, DOCX, XLSX, PPTX, ZIP, PNG, JPG, WEBP, TXT, MD, or CSV.",
    );
  }
  return MIME_SPECS[fallbackMime];
}

export function validateExternalResourceUrl(raw: string): { url: string; fileType: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new CourseResourceError("Resource link cannot be empty.");
  }
  if (trimmed.length > 1000) {
    throw new CourseResourceError("Resource link must be 1000 characters or fewer.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new CourseResourceError("Resource link must be a valid https:// URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new CourseResourceError("External resource links must use https://.");
  }
  const ext = fileExtension(parsed.pathname);
  const fileType = EXTERNAL_EXTENSION_FILE_TYPES[ext] ?? "LINK";
  return { url: parsed.toString(), fileType };
}

export function detectResourceFileType(input: { mimeType?: string | null; fileName?: string | null; url?: string | null }): string {
  if (input.mimeType) {
    const spec = MIME_SPECS[input.mimeType.trim().toLowerCase()];
    if (spec) return spec.fileType;
  }
  if (input.fileName) {
    const ext = fileExtension(input.fileName);
    if (EXTERNAL_EXTENSION_FILE_TYPES[ext]) return EXTERNAL_EXTENSION_FILE_TYPES[ext];
  }
  if (input.url) {
    try {
      const parsed = new URL(input.url);
      const ext = fileExtension(parsed.pathname);
      if (EXTERNAL_EXTENSION_FILE_TYPES[ext]) return EXTERNAL_EXTENSION_FILE_TYPES[ext];
    } catch {
      // Relative uploaded URLs store fileType in DB directly.
    }
  }
  return "FILE";
}

export async function validateUploadedResourceFile(
  entry: FormDataEntryValue | null,
): Promise<CourseResourceFilePayload | null> {
  if (!entry || typeof entry === "string") return null;

  const hasName = Boolean(entry.name?.trim());
  if (entry.size === 0) {
    if (hasName) {
      throw new CourseResourceError("Uploaded resource file is empty.");
    }
    return null;
  }

  if (entry.size > COURSE_RESOURCE_MAX_BYTES) {
    throw new CourseResourceError("Resource file must be 10 MB or smaller.");
  }

  const format = resolveResourceFormat(entry.type ?? "", entry.name ?? "");
  const data = new Uint8Array(await entry.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  if (data.byteLength === 0) {
    throw new CourseResourceError("Uploaded resource file is empty.");
  }
  if (data.byteLength > COURSE_RESOURCE_MAX_BYTES) {
    throw new CourseResourceError("Resource file must be 10 MB or smaller.");
  }

  if (!validateFileSignature(data, format.signature)) {
    throw new CourseResourceError("Uploaded file signature does not match its declared file format.");
  }

  const fileName = sanitizeResourceFileName(entry.name || `resource.${format.fileType.toLowerCase()}`);
  const sha256 = createHash("sha256").update(data).digest("hex");

  return {
    data,
    mimeType: format.mimeType,
    fileName,
    fileSize: data.byteLength,
    sha256,
    fileType: format.fileType,
  };
}

export async function validateCourseResourceForm(
  form: FormData,
  defaultPosition = 1,
): Promise<ValidatedCourseResourceInput> {
  const title = String(form.get("title") ?? "").trim();
  if (title.length < 2 || title.length > 180) {
    throw new CourseResourceError("Resource title must be between 2 and 180 characters.");
  }

  const rawPosition = String(form.get("position") ?? "").trim();
  let position = defaultPosition;
  if (rawPosition) {
    const parsedPosition = Number.parseInt(rawPosition, 10);
    if (!Number.isInteger(parsedPosition) || parsedPosition < 0 || parsedPosition > 1000) {
      throw new CourseResourceError("Position must be a whole number from 0 to 1000.");
    }
    position = parsedPosition;
  }

  const isDownloadable = String(form.get("isDownloadable") ?? "true") !== "false";
  const file = await validateUploadedResourceFile(form.get("resourceFile"));
  const rawUrl = String(form.get("resourceUrl") ?? "").trim();

  if (file && rawUrl) {
    throw new CourseResourceError("Upload a file or enter an external HTTPS link, not both.");
  }
  if (!file && !rawUrl) {
    throw new CourseResourceError("Upload a PDF/resource file or provide an external HTTPS link.");
  }

  if (file) {
    return {
      kind: "upload",
      title,
      position,
      isDownloadable,
      file,
    };
  }

  const link = validateExternalResourceUrl(rawUrl);
  return {
    kind: "link",
    title,
    position,
    isDownloadable,
    url: link.url,
    fileType: link.fileType,
  };
}
