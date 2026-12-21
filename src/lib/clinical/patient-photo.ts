import { db } from "@/lib/db";
import {
  readManagedImageSelection,
  type ManagedImagePayload,
  type ManagedImageSelection,
} from "@/lib/media/managed-image";

export const PATIENT_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const PATIENT_PHOTO_KEY_PREFIX = "patient-photo-";

export function patientPhotoKey(patientId: string): string {
  return `${PATIENT_PHOTO_KEY_PREFIX}${patientId}`;
}

export function patientPhotoUrl(patientId: string, version?: number | null): string {
  const base = `/api/admin/healthcare/patients/${encodeURIComponent(patientId)}/photo`;
  return version ? `${base}?v=${version}` : base;
}

export async function loadPatientPhotoVersions(patientIds: string[]): Promise<Map<string, number>> {
  const uniqueIds = Array.from(new Set(patientIds.filter((id) => id.trim().length > 0)));
  const versions = new Map<string, number>();
  if (uniqueIds.length === 0) return versions;

  const keys = uniqueIds.map((id) => patientPhotoKey(id));
  const assets = await db.storedMediaAsset.findMany({
    where: { key: { in: keys }, isPublic: false },
    select: { key: true, updatedAt: true },
  });

  for (const asset of assets) {
    if (!asset.key.startsWith(PATIENT_PHOTO_KEY_PREFIX)) continue;
    const patientId = asset.key.slice(PATIENT_PHOTO_KEY_PREFIX.length);
    if (patientId) {
      versions.set(patientId, asset.updatedAt.getTime());
    }
  }
  return versions;
}

export async function readPatientPhotoSelection(form: FormData): Promise<ManagedImageSelection> {
  return readManagedImageSelection(form, {
    fileField: "patientPhoto",
    urlField: "patientPhotoUrl",
    removeField: "removePatientPhoto",
    maxBytes: PATIENT_PHOTO_MAX_BYTES,
  });
}

export async function savePatientPhoto(patientId: string, image: ManagedImagePayload): Promise<void> {
  const key = patientPhotoKey(patientId);
  await db.storedMediaAsset.upsert({
    where: { key },
    create: {
      key,
      data: image.data,
      mimeType: image.mimeType,
      fileName: image.fileName,
      fileSize: image.fileSize,
      sha256: image.sha256,
      isPublic: false,
    },
    update: {
      data: image.data,
      mimeType: image.mimeType,
      fileName: image.fileName,
      fileSize: image.fileSize,
      sha256: image.sha256,
      isPublic: false,
    },
  });
}

export async function deletePatientPhoto(patientId: string): Promise<void> {
  await db.storedMediaAsset.deleteMany({
    where: { key: patientPhotoKey(patientId), isPublic: false },
  });
}
