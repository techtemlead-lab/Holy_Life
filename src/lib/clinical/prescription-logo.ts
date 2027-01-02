import { db } from "@/lib/db";

const LOGO_SETTING_PREFIX = "doctor:rx-logo:";

function settingKeyForDoctor(doctorId: string): string {
  return `${LOGO_SETTING_PREFIX}${doctorId}`;
}

export async function getDoctorPrescriptionLogoUrl(
  doctorId: string | null | undefined,
): Promise<string | null> {
  if (!doctorId?.trim()) return null;
  const setting = await db.systemSetting.findUnique({
    where: { key: settingKeyForDoctor(doctorId.trim()) },
    select: { value: true },
  });
  if (!setting || typeof setting.value !== "object" || setting.value === null) {
    return null;
  }
  const raw = (setting.value as { logoUrl?: unknown }).logoUrl;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.startsWith("/api/media/") ? trimmed : null;
}

export async function setDoctorPrescriptionLogoUrl(
  doctorId: string,
  logoUrl: string | null,
): Promise<void> {
  const key = settingKeyForDoctor(doctorId.trim());
  const trimmed = logoUrl?.trim() || null;
  if (!trimmed) {
    await db.systemSetting.deleteMany({ where: { key } });
    return;
  }
  await db.systemSetting.upsert({
    where: { key },
    update: { value: { logoUrl: trimmed }, isSecret: false },
    create: { key, value: { logoUrl: trimmed }, isSecret: false },
  });
}

export async function loadPrescriptionLogoAsset(
  logoUrl: string | null | undefined,
): Promise<{ bytes: Buffer; mimeType: string } | null> {
  if (!logoUrl?.trim() || !logoUrl.trim().startsWith("/api/media/")) return null;
  const pathOnly = logoUrl.trim().split("?", 1)[0]!;
  const encodedKey = pathOnly.slice("/api/media/".length);
  if (!encodedKey) return null;
  let assetKey = "";
  try {
    assetKey = decodeURIComponent(encodedKey);
  } catch {
    return null;
  }
  const asset = await db.storedMediaAsset.findUnique({
    where: { key: assetKey },
    select: { data: true, mimeType: true, isPublic: true },
  });
  if (!asset?.isPublic) return null;
  return {
    bytes: Buffer.from(asset.data),
    mimeType: asset.mimeType,
  };
}
