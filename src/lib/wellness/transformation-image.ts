import { createHash } from "node:crypto";

export type WellnessTransformationImageKindValue = "BEFORE" | "AFTER";

export const WELLNESS_TRANSFORMATION_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export class WellnessTransformationImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WellnessTransformationImageError";
  }
}

export function parseWellnessTransformationImageKind(raw: string): WellnessTransformationImageKindValue {
  const kind = raw.toUpperCase();
  if (kind !== "BEFORE" && kind !== "AFTER") {
    throw new WellnessTransformationImageError("Transformation image kind must be BEFORE or AFTER.");
  }
  return kind;
}

function detectedMimeType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

function safeFileName(value: string): string {
  const clean = value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(-180);
  return clean || "wellness-transformation-image";
}

export async function readWellnessTransformationImage(entry: FormDataEntryValue | null) {
  if (!entry || typeof entry === "string" || entry.size <= 0) {
    throw new WellnessTransformationImageError("Choose a JPG, PNG, or WEBP image to upload.");
  }
  if (entry.size > WELLNESS_TRANSFORMATION_IMAGE_MAX_BYTES) {
    throw new WellnessTransformationImageError("Transformation image must be 5 MB or smaller.");
  }
  if (!ALLOWED_IMAGE_TYPES.has(entry.type)) {
    throw new WellnessTransformationImageError("Transformation image must be JPG, PNG, or WEBP.");
  }

  const data = new Uint8Array(await entry.arrayBuffer());
  const detected = detectedMimeType(data);
  if (!detected || detected !== entry.type) {
    throw new WellnessTransformationImageError("Uploaded image content does not match its file type.");
  }

  return {
    data,
    mimeType: detected,
    fileName: safeFileName(entry.name),
    fileSize: entry.size,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}
