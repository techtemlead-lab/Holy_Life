export const RECORDING_POLICY_SETTING_KEY = "consultation.recording.policy.v1";
export const RECORDING_APPOINTMENT_KEY_PREFIX = "consultation.recordings.appointment.";
export const RECORDING_MEDIA_KEY_PREFIX = "consultation-rec-";
export const CONSULTATION_RECORDING_MAX_BYTES = 45 * 1024 * 1024;
export const MAX_RECORDINGS_PER_APPOINTMENT = 10;

export type RecordingRole = "doctor" | "patient";
export type RecordingVisibility = "BOTH" | "PATIENT_ONLY";

export type ConsultationRecordingMeta = {
  id: string;
  appointmentId: string;
  appointmentCode: string;
  doctorId: string;
  mediaKey: string;
  recordedByUserId: string;
  recordedByName: string;
  recordedByRole: RecordingRole;
  visibility: RecordingVisibility;
  mimeType: "video/webm" | "video/mp4";
  fileName: string;
  fileSize: number;
  durationSeconds: number;
  createdAt: string;
};

export type ConsultationRecordingPolicy = {
  version: 1;
  enabledDoctorIds: string[];
  updatedAt?: string;
  updatedById?: string;
};

export function recordingAppointmentSettingKey(appointmentId: string): string {
  return `${RECORDING_APPOINTMENT_KEY_PREFIX}${appointmentId}`;
}

export function recordingMediaKey(appointmentId: string, recordingId: string): string {
  return `${RECORDING_MEDIA_KEY_PREFIX}${appointmentId}-${recordingId}`;
}

export function resolveRecordingVisibility(recordedByRole: RecordingRole): RecordingVisibility {
  return recordedByRole === "doctor" ? "BOTH" : "PATIENT_ONLY";
}

export function canViewerAccessRecording(
  recording: Pick<ConsultationRecordingMeta, "visibility" | "recordedByUserId">,
  viewer: { userId: string; role: RecordingRole },
): boolean {
  if (recording.visibility === "BOTH") return true;
  // PATIENT_ONLY recordings are strictly visible ONLY to the patient who recorded them.
  return viewer.role === "patient" && recording.recordedByUserId === viewer.userId;
}

export function canViewerDeleteRecording(
  recording: Pick<ConsultationRecordingMeta, "visibility" | "recordedByUserId">,
  viewer: { userId: string; isSuperAdmin?: boolean },
): boolean {
  if (recording.visibility === "PATIENT_ONLY") {
    return recording.recordedByUserId === viewer.userId;
  }
  return recording.recordedByUserId === viewer.userId || Boolean(viewer.isSuperAdmin);
}

export function recordingStreamUrl(
  appointmentId: string,
  recordingId: string,
  options?: { download?: boolean },
): string {
  const base = `/api/consultation/${encodeURIComponent(appointmentId)}/recordings/${encodeURIComponent(recordingId)}`;
  return options?.download ? `${base}?download=1` : base;
}

export function formatRecordingSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatRecordingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function normalizeRecordingMime(rawMime: string): "video/webm" | "video/mp4" | null {
  const base = rawMime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "video/webm") return "video/webm";
  if (base === "video/mp4") return "video/mp4";
  return null;
}

export function validateRecordingBinary(
  bytes: Uint8Array,
  rawMimeType: string,
): { ok: true; mimeType: "video/webm" | "video/mp4" } | { ok: false; error: string } {
  const mimeType = normalizeRecordingMime(rawMimeType);
  if (!mimeType) {
    return { ok: false, error: "Unsupported recording format. Only WebM or MP4 videos are allowed." };
  }
  if (!bytes || bytes.byteLength < 12) {
    return { ok: false, error: "Recording file is empty or corrupted." };
  }
  if (bytes.byteLength > CONSULTATION_RECORDING_MAX_BYTES) {
    return { ok: false, error: "Recording exceeds the 45 MB per-clip limit." };
  }

  if (mimeType === "video/webm") {
    const isEbml =
      bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    if (!isEbml) {
      return { ok: false, error: "Invalid WebM video signature." };
    }
    return { ok: true, mimeType };
  }

  const boxTag = String.fromCharCode(bytes[4]!, bytes[5]!, bytes[6]!, bytes[7]!);
  if (boxTag !== "ftyp") {
    return { ok: false, error: "Invalid MP4 video signature." };
  }
  return { ok: true, mimeType };
}
