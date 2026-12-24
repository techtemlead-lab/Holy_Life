import { createHash, randomUUID } from "node:crypto";
import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";
import {
  MAX_RECORDINGS_PER_APPOINTMENT,
  RECORDING_POLICY_SETTING_KEY,
  canViewerAccessRecording,
  canViewerDeleteRecording,
  recordingAppointmentSettingKey,
  recordingMediaKey,
  resolveRecordingVisibility,
  validateRecordingBinary,
  type ConsultationRecordingMeta,
  type ConsultationRecordingPolicy,
  type RecordingRole,
} from "@/lib/consultation/recordings";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parsePolicy(value: unknown): ConsultationRecordingPolicy {
  if (!isRecord(value)) return { version: 1, enabledDoctorIds: [] };
  const ids = Array.isArray(value.enabledDoctorIds)
    ? [...new Set(value.enabledDoctorIds.filter((item): item is string => typeof item === "string" && item.trim().length > 0))]
    : [];
  return {
    version: 1,
    enabledDoctorIds: ids,
    ...(typeof value.updatedAt === "string" ? { updatedAt: value.updatedAt } : {}),
    ...(typeof value.updatedById === "string" ? { updatedById: value.updatedById } : {}),
  };
}

function parseRecordingList(value: unknown): ConsultationRecordingMeta[] {
  if (!isRecord(value) || !Array.isArray(value.recordings)) return [];
  const items: ConsultationRecordingMeta[] = [];
  for (const raw of value.recordings) {
    if (!isRecord(raw)) continue;
    if (
      typeof raw.id !== "string" ||
      typeof raw.appointmentId !== "string" ||
      typeof raw.mediaKey !== "string" ||
      typeof raw.recordedByUserId !== "string" ||
      (raw.recordedByRole !== "doctor" && raw.recordedByRole !== "patient") ||
      (raw.visibility !== "BOTH" && raw.visibility !== "PATIENT_ONLY") ||
      (raw.mimeType !== "video/webm" && raw.mimeType !== "video/mp4")
    ) {
      continue;
    }
    items.push({
      id: raw.id,
      appointmentId: raw.appointmentId,
      appointmentCode: typeof raw.appointmentCode === "string" ? raw.appointmentCode : "",
      doctorId: typeof raw.doctorId === "string" ? raw.doctorId : "",
      mediaKey: raw.mediaKey,
      recordedByUserId: raw.recordedByUserId,
      recordedByName: typeof raw.recordedByName === "string" ? raw.recordedByName : "Participant",
      recordedByRole: raw.recordedByRole,
      visibility: raw.visibility,
      mimeType: raw.mimeType,
      fileName: typeof raw.fileName === "string" ? raw.fileName : "consultation-recording.webm",
      fileSize: typeof raw.fileSize === "number" ? raw.fileSize : 0,
      durationSeconds: typeof raw.durationSeconds === "number" ? raw.durationSeconds : 0,
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date(0).toISOString(),
    });
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getRecordingEnabledDoctorIds(): Promise<Set<string>> {
  const list = await cachedQuery(
    "consultation:recording-policy",
    { ttlMs: 60_000, tags: [CACHE_TAGS.runtimeSettings] },
    async () => {
      try {
        const record = await db.systemSetting.findUnique({
          where: { key: RECORDING_POLICY_SETTING_KEY },
          select: { value: true },
        });
        return parsePolicy(record?.value).enabledDoctorIds;
      } catch (error) {
        console.error("Consultation recording policy query failed", error);
        return [];
      }
    },
  );
  return new Set(list);
}

export async function isDoctorRecordingAllowed(doctorId: string): Promise<boolean> {
  if (!doctorId) return false;
  const enabled = await getRecordingEnabledDoctorIds();
  return enabled.has(doctorId);
}

export async function setDoctorRecordingAccess(
  doctorId: string,
  enabled: boolean,
  updatedById: string,
): Promise<boolean> {
  const current = await db.systemSetting.findUnique({
    where: { key: RECORDING_POLICY_SETTING_KEY },
    select: { value: true },
  });
  const policy = parsePolicy(current?.value);
  const nextSet = new Set(policy.enabledDoctorIds);
  if (enabled) nextSet.add(doctorId);
  else nextSet.delete(doctorId);

  const nextPolicy: ConsultationRecordingPolicy = {
    version: 1,
    enabledDoctorIds: [...nextSet].sort(),
    updatedAt: new Date().toISOString(),
    updatedById,
  };

  await db.systemSetting.upsert({
    where: { key: RECORDING_POLICY_SETTING_KEY },
    update: { value: nextPolicy },
    create: { key: RECORDING_POLICY_SETTING_KEY, value: nextPolicy },
  });

  invalidateCacheTags(CACHE_TAGS.runtimeSettings);
  return enabled;
}

export async function listAppointmentRecordingsRaw(
  appointmentId: string,
): Promise<ConsultationRecordingMeta[]> {
  try {
    const record = await db.systemSetting.findUnique({
      where: { key: recordingAppointmentSettingKey(appointmentId) },
      select: { value: true },
    });
    return parseRecordingList(record?.value);
  } catch (error) {
    console.error("Failed loading consultation recordings", error);
    return [];
  }
}

export async function listVisibleAppointmentRecordings(
  appointmentId: string,
  viewer: { userId: string; role: RecordingRole },
): Promise<ConsultationRecordingMeta[]> {
  const all = await listAppointmentRecordingsRaw(appointmentId);
  return all.filter((item) => canViewerAccessRecording(item, viewer));
}

export async function saveConsultationRecording(input: {
  appointmentId: string;
  appointmentCode: string;
  doctorId: string;
  recordedByUserId: string;
  recordedByName: string;
  recordedByRole: RecordingRole;
  rawMimeType: string;
  bytes: Uint8Array<ArrayBuffer>;
  durationSeconds: number;
}): Promise<
  | { ok: true; recording: ConsultationRecordingMeta }
  | { ok: false; error: string; status: number }
> {
  const validation = validateRecordingBinary(input.bytes, input.rawMimeType);
  if (!validation.ok) {
    return { ok: false, error: validation.error, status: 400 };
  }

  const existing = await listAppointmentRecordingsRaw(input.appointmentId);
  if (existing.length >= MAX_RECORDINGS_PER_APPOINTMENT) {
    return {
      ok: false,
      error: `Maximum ${MAX_RECORDINGS_PER_APPOINTMENT} recordings reached for this consultation.`,
      status: 409,
    };
  }

  const id = randomUUID();
  const mediaKey = recordingMediaKey(input.appointmentId, id);
  const ext = validation.mimeType === "video/mp4" ? "mp4" : "webm";
  const safeCode = input.appointmentCode.replace(/[^a-zA-Z0-9_-]/g, "") || "consultation";
  const fileName = `${safeCode}-${input.recordedByRole}-${Date.now()}.${ext}`;
  const sha256 = createHash("sha256").update(input.bytes).digest("hex");

  const meta: ConsultationRecordingMeta = {
    id,
    appointmentId: input.appointmentId,
    appointmentCode: input.appointmentCode,
    doctorId: input.doctorId,
    mediaKey,
    recordedByUserId: input.recordedByUserId,
    recordedByName: input.recordedByName,
    recordedByRole: input.recordedByRole,
    visibility: resolveRecordingVisibility(input.recordedByRole),
    mimeType: validation.mimeType,
    fileName,
    fileSize: input.bytes.byteLength,
    durationSeconds: Math.max(0, Math.round(Number.isFinite(input.durationSeconds) ? input.durationSeconds : 0)),
    createdAt: new Date().toISOString(),
  };

  await db.storedMediaAsset.create({
    data: {
      key: mediaKey,
      data: input.bytes,
      mimeType: validation.mimeType,
      fileName,
      fileSize: input.bytes.byteLength,
      sha256,
      isPublic: false,
    },
  });

  const nextList = [meta, ...existing];
  const settingKey = recordingAppointmentSettingKey(input.appointmentId);
  try {
    await db.systemSetting.upsert({
      where: { key: settingKey },
      update: { value: { version: 1, recordings: nextList } },
      create: { key: settingKey, value: { version: 1, recordings: nextList } },
    });
  } catch (err) {
    // Roll back orphaned binary if metadata update fails
    await db.storedMediaAsset.deleteMany({ where: { key: mediaKey } }).catch(() => undefined);
    throw err;
  }

  return { ok: true, recording: meta };
}

export async function getConsultationRecordingAsset(
  appointmentId: string,
  recordingId: string,
  viewer: { userId: string; role: RecordingRole },
): Promise<
  | {
      ok: true;
      meta: ConsultationRecordingMeta;
      asset: { data: Uint8Array; mimeType: string; fileName: string; fileSize: number };
    }
  | { ok: false; error: string; status: number }
> {
  const all = await listAppointmentRecordingsRaw(appointmentId);
  const meta = all.find((item) => item.id === recordingId);
  if (!meta) {
    return { ok: false, error: "Recording not found.", status: 404 };
  }
  if (!canViewerAccessRecording(meta, viewer)) {
    return { ok: false, error: "You do not have permission to view this private recording.", status: 403 };
  }

  const asset = await db.storedMediaAsset.findUnique({
    where: { key: meta.mediaKey },
    select: { data: true, mimeType: true, fileName: true, fileSize: true },
  });
  if (!asset) {
    return { ok: false, error: "Recording media asset not found.", status: 404 };
  }

  return { ok: true, meta, asset };
}

export async function deleteConsultationRecording(
  appointmentId: string,
  recordingId: string,
  viewer: { userId: string; role: RecordingRole; isSuperAdmin?: boolean },
): Promise<
  | { ok: true; deleted: ConsultationRecordingMeta }
  | { ok: false; error: string; status: number }
> {
  const all = await listAppointmentRecordingsRaw(appointmentId);
  const target = all.find((item) => item.id === recordingId);
  if (!target) {
    return { ok: false, error: "Recording not found.", status: 404 };
  }
  if (!canViewerDeleteRecording(target, viewer)) {
    return { ok: false, error: "You do not have permission to delete this recording.", status: 403 };
  }

  const nextList = all.filter((item) => item.id !== recordingId);
  const settingKey = recordingAppointmentSettingKey(appointmentId);
  if (nextList.length === 0) {
    await db.systemSetting.deleteMany({ where: { key: settingKey } });
  } else {
    await db.systemSetting.upsert({
      where: { key: settingKey },
      update: { value: { version: 1, recordings: nextList } },
      create: { key: settingKey, value: { version: 1, recordings: nextList } },
    });
  }

  await db.storedMediaAsset.deleteMany({ where: { key: target.mediaKey } });
  return { ok: true, deleted: target };
}
