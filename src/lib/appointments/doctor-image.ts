export const DOCTOR_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type DoctorImagePayload = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileName: string;
  fileSize: number;
};

export function doctorProfileImageUrl(doctorId: string): string {
  return `/api/doctors/${encodeURIComponent(doctorId)}/image`;
}

export function removeDoctorProfileImageRequested(form: FormData): boolean {
  return form.get("removeProfileImage") === "on";
}

function detectedMimeType(bytes: Uint8Array): DoctorImagePayload["mimeType"] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

function safeFileName(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(-180);
  return sanitized || "doctor-profile-image";
}

export async function readDoctorProfileImage(form: FormData): Promise<{ image: DoctorImagePayload | null; error: string | null }> {
  const entry = form.get("profileImage");
  if (!entry || typeof entry === "string" || entry.size === 0) return { image: null, error: null };
  if (entry.size > DOCTOR_IMAGE_MAX_BYTES) return { image: null, error: "Profile photo must be 2 MB or smaller." };
  if (!ALLOWED_MIME_TYPES.has(entry.type)) return { image: null, error: "Profile photo must be a JPG, PNG, or WEBP image." };

  const arrayBuffer: ArrayBuffer = await entry.arrayBuffer();
  const data: Uint8Array<ArrayBuffer> = new Uint8Array(arrayBuffer);
  const detected = detectedMimeType(data);
  if (!detected || detected !== entry.type) return { image: null, error: "Profile photo file content does not match its image type." };

  return {
    image: {
      data,
      mimeType: detected,
      fileName: safeFileName(entry.name),
      fileSize: entry.size,
    },
    error: null,
  };
}
