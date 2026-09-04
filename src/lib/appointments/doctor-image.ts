import { ManagedImageError, readManagedImageSelection } from "@/lib/media/managed-image";

export const DOCTOR_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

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

export async function readDoctorProfileImage(form: FormData): Promise<{ image: DoctorImagePayload | null; error: string | null }> {
  try {
    const selection = await readManagedImageSelection(form, {
      urlField: "profileImageUrl",
      fileField: "profileImage",
      removeField: "removeProfileImage",
      maxBytes: DOCTOR_IMAGE_MAX_BYTES,
    });
    if (selection.action !== "replace") return { image: null, error: null };
    return {
      image: {
        data: selection.image.data,
        mimeType: selection.image.mimeType,
        fileName: selection.image.fileName,
        fileSize: selection.image.fileSize,
      },
      error: null,
    };
  } catch (error) {
    if (error instanceof ManagedImageError) return { image: null, error: error.message };
    throw error;
  }
}
