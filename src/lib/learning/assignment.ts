import { createHash } from "node:crypto";

export const ASSIGNMENT_FILE_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_FILE_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export class AssignmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssignmentError";
  }
}

export type AssignmentFilePayload = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: string;
  fileName: string;
  fileSize: number;
  sha256: string;
};

function safeFileName(value: string): string {
  const sanitized = value
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(-180);
  return sanitized || "assignment-submission";
}

function startsWith(bytes: Uint8Array, expected: number[]): boolean {
  return expected.every((value, index) => bytes[index] === value);
}

function validateSignature(data: Uint8Array, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    return data.length >= 5 && String.fromCharCode(...data.slice(0, 5)) === "%PDF-";
  }
  if (
    mimeType === "application/zip" ||
    mimeType === "application/x-zip-compressed" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return data.length >= 4 && startsWith(data, [0x50, 0x4b, 0x03, 0x04]);
  }
  if (mimeType === "text/plain" || mimeType === "text/markdown") {
    return !data.includes(0);
  }
  return false;
}

export async function readAssignmentFile(entry: FormDataEntryValue | null): Promise<AssignmentFilePayload | null> {
  if (!entry || typeof entry === "string" || entry.size === 0) return null;
  if (entry.size > ASSIGNMENT_FILE_MAX_BYTES) throw new AssignmentError("Assignment file must be 10 MB or smaller.");
  if (!ALLOWED_FILE_TYPES.has(entry.type)) {
    throw new AssignmentError("Upload a TXT, Markdown, PDF, ZIP, or DOCX assignment file.");
  }
  const data = new Uint8Array(await entry.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  if (!validateSignature(data, entry.type)) throw new AssignmentError("Uploaded assignment file does not match its declared file type.");
  return {
    data,
    mimeType: entry.type,
    fileName: safeFileName(entry.name),
    fileSize: data.byteLength,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}

export function parseAssignmentDate(value: FormDataEntryValue | null): Date | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isFinite(parsed.getTime())) throw new AssignmentError("Assignment due date is invalid.");
  return parsed;
}

export function boundedAssignmentScore(value: FormDataEntryValue | null, maxScore: number): number {
  const raw = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(raw) || raw < 0 || raw > maxScore) {
    throw new AssignmentError(`Score must be an integer from 0 to ${maxScore}.`);
  }
  return raw;
}
