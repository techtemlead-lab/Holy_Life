import { createHash, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { db } from "@/lib/db";

export const MANAGED_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 10_000;

export class ManagedImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ManagedImageError";
  }
}

function imageError(message: string): never {
  throw new ManagedImageError(message);
}

export type ManagedImagePayload = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileName: string;
  fileSize: number;
  sha256: string;
};

export type ManagedImageSelection =
  | { action: "none"; image: null; source: null }
  | { action: "remove"; image: null; source: null }
  | { action: "replace"; image: ManagedImagePayload; source: "upload" | "url" };

type SelectionOptions = {
  fileField: string;
  urlField: string;
  removeField?: string;
  maxBytes?: number;
};

function safeFileName(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(-180);
  return sanitized || "holy-life-image";
}

function detectedMimeType(bytes: Uint8Array): ManagedImagePayload["mimeType"] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

function payloadFromBytes(data: Uint8Array<ArrayBuffer>, mimeType: ManagedImagePayload["mimeType"], fileName: string): ManagedImagePayload {
  return {
    data,
    mimeType,
    fileName: safeFileName(fileName),
    fileSize: data.byteLength,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}

function isPrivateIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const a = octets[0]!;
  const b = octets[1]!;
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    return isPrivateIpv4(mapped);
  }
  return normalized === "::" || normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb");
}

async function assertPublicHttpsUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    imageError("Image URL must be a valid HTTPS URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password) imageError("Image URL must use HTTPS without embedded credentials.");
  const hostname = url.hostname.toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".local")) imageError("Private or local image URLs are not allowed.");

  const literalVersion = isIP(hostname);
  if (literalVersion === 4 && isPrivateIpv4(hostname)) imageError("Private or local image URLs are not allowed.");
  if (literalVersion === 6 && isPrivateIpv6(hostname)) imageError("Private or local image URLs are not allowed.");
  if (!literalVersion) {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (!addresses.length) imageError("Image host could not be resolved.");
    for (const entry of addresses) {
      if ((entry.family === 4 && isPrivateIpv4(entry.address)) || (entry.family === 6 && isPrivateIpv6(entry.address))) {
        imageError("Private or local image URLs are not allowed.");
      }
    }
  }
  return url;
}

async function readBoundedResponse(response: Response, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) imageError(`Image must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller.`);
  if (!response.body) imageError("Image URL returned an empty response.");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      imageError(`Image must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller.`);
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function imageFromInternalMediaUrl(raw: string): Promise<ManagedImagePayload | null> {
  if (!raw.startsWith("/api/media/")) return null;
  const path = raw.split("?", 1)[0]!;
  const encodedKey = path.slice("/api/media/".length);
  if (!encodedKey) imageError("Stored image URL is invalid.");
  let key: string;
  try {
    key = decodeURIComponent(encodedKey);
  } catch {
    imageError("Stored image URL is invalid.");
  }
  const asset = await db.storedMediaAsset.findUnique({ where: { key }, select: { data: true, mimeType: true, fileName: true, fileSize: true, sha256: true, isPublic: true } });
  if (!asset?.isPublic || !ALLOWED_MIME_TYPES.has(asset.mimeType)) imageError("Stored image could not be found.");
  const data = Uint8Array.from(asset.data) as Uint8Array<ArrayBuffer>;
  const detected = detectedMimeType(data);
  if (!detected || detected !== asset.mimeType) imageError("Stored image content is invalid.");
  return { data, mimeType: detected, fileName: asset.fileName, fileSize: asset.fileSize, sha256: asset.sha256 };
}

async function imageFromRemoteUrl(raw: string, maxBytes: number): Promise<ManagedImagePayload> {
  let current = await assertPublicHttpsUrl(raw);
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { Accept: "image/jpeg,image/png,image/webp" },
      });
    } catch {
      imageError("Image URL could not be downloaded.");
    } finally {
      clearTimeout(timeout);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirect === MAX_REDIRECTS) imageError("Image URL redirected too many times.");
      current = await assertPublicHttpsUrl(new URL(location, current).toString());
      continue;
    }
    if (!response.ok) imageError(`Image URL returned HTTP ${response.status}.`);

    const headerMime = (response.headers.get("content-type") ?? "").split(";", 1)[0]!.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(headerMime)) imageError("Image URL must return a JPG, PNG, or WEBP image.");
    const data = await readBoundedResponse(response, maxBytes);
    const detected = detectedMimeType(data);
    if (!detected || detected !== headerMime) imageError("Downloaded image content does not match its MIME type.");
    const pathName = current.pathname.split("/").pop() || "remote-image";
    return payloadFromBytes(data, detected, pathName);
  }
  imageError("Image URL could not be downloaded.");
}

async function imageFromUpload(entry: File, maxBytes: number): Promise<ManagedImagePayload> {
  if (entry.size > maxBytes) imageError(`Image must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller.`);
  if (!ALLOWED_MIME_TYPES.has(entry.type)) imageError("Image must be a JPG, PNG, or WEBP image.");
  const data = new Uint8Array(await entry.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  const detected = detectedMimeType(data);
  if (!detected || detected !== entry.type) imageError("Uploaded file content does not match its image type.");
  return payloadFromBytes(data, detected, entry.name);
}

export async function readManagedImageSelection(form: FormData, options: SelectionOptions): Promise<ManagedImageSelection> {
  const maxBytes = options.maxBytes ?? MANAGED_IMAGE_MAX_BYTES;
  const urlValue = String(form.get(options.urlField) ?? "").trim();
  const fileEntry = form.get(options.fileField);
  const file = fileEntry && typeof fileEntry !== "string" && fileEntry.size > 0 ? fileEntry : null;
  const remove = options.removeField ? String(form.get(options.removeField) ?? "") === "on" : false;

  if (remove && (urlValue || file)) imageError("Remove the current image or choose a replacement, not both.");
  if (urlValue && file) imageError("Use either Image URL or Upload photo, not both.");
  if (remove) return { action: "remove", image: null, source: null };
  if (file) return { action: "replace", image: await imageFromUpload(file, maxBytes), source: "upload" };
  if (urlValue) {
    const internal = await imageFromInternalMediaUrl(urlValue);
    return { action: "replace", image: internal ?? await imageFromRemoteUrl(urlValue, maxBytes), source: "url" };
  }
  return { action: "none", image: null, source: null };
}

export async function persistPublicManagedImage(image: ManagedImagePayload, keyPrefix: string): Promise<string> {
  const cleanPrefix = keyPrefix.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "managed-image";
  const existing = await db.storedMediaAsset.findFirst({ where: { sha256: image.sha256, mimeType: image.mimeType, isPublic: true }, select: { key: true } });
  if (existing) return `/api/media/${encodeURIComponent(existing.key)}`;
  const key = `${cleanPrefix}-${Date.now()}-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await db.storedMediaAsset.create({
    data: {
      key,
      data: image.data,
      mimeType: image.mimeType,
      fileName: image.fileName,
      fileSize: image.fileSize,
      sha256: image.sha256,
      isPublic: true,
    },
  });
  return `/api/media/${encodeURIComponent(key)}`;
}
