import { db } from "@/lib/db";

export type DoctorWorkExperienceItem = {
  id: string;
  role: string;
  institution: string;
  startYear: string;
  endYear: string;
  isCurrent: boolean;
};

export type DoctorProfileMeta = {
  languages: string[];
  areasOfExpertise: string[];
  tagline: string;
  workExperience: DoctorWorkExperienceItem[];
};

export const DEFAULT_DOCTOR_PROFILE_META: DoctorProfileMeta = {
  languages: ["English", "বাংলা"],
  areasOfExpertise: [],
  tagline: "",
  workExperience: [],
};

export function doctorProfileMetaKey(doctorId: string): string {
  return `doctor.profile.meta.${doctorId.trim()}`;
}

function cleanStringList(input: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    if (typeof raw !== "string") continue;
    const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, maxLength);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function cleanWorkExperience(input: unknown): DoctorWorkExperienceItem[] {
  if (!Array.isArray(input)) return [];
  const items: DoctorWorkExperienceItem[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const row = input[i];
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const role =
      typeof record.role === "string" ? record.role.trim().replace(/\s+/g, " ").slice(0, 100) : "";
    const institution =
      typeof record.institution === "string"
        ? record.institution.trim().replace(/\s+/g, " ").slice(0, 140)
        : "";
    if (!role || !institution) continue;
    const isCurrent = Boolean(record.isCurrent);
    const startYear =
      typeof record.startYear === "string"
        ? record.startYear.trim().slice(0, 20)
        : "";
    const rawEnd =
      typeof record.endYear === "string" ? record.endYear.trim().slice(0, 20) : "";
    const endYear = isCurrent ? "Present" : rawEnd;
    const id =
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id.trim().slice(0, 64)
        : `exp-${i + 1}`;
    items.push({ id, role, institution, startYear, endYear, isCurrent });
    if (items.length >= 20) break;
  }
  return items;
}

export function sanitizeDoctorProfileMeta(raw: unknown): DoctorProfileMeta {
  if (!raw || typeof raw !== "object") {
    return {
      languages: [...DEFAULT_DOCTOR_PROFILE_META.languages],
      areasOfExpertise: [],
      tagline: "",
      workExperience: [],
    };
  }
  const record = raw as Record<string, unknown>;
  const hasLanguages = Array.isArray(record.languages);
  const languages = hasLanguages
    ? cleanStringList(record.languages, 12, 40)
    : [...DEFAULT_DOCTOR_PROFILE_META.languages];
  const areasOfExpertise = cleanStringList(record.areasOfExpertise, 15, 60);
  const tagline =
    typeof record.tagline === "string"
      ? record.tagline.trim().replace(/\s+/g, " ").slice(0, 220)
      : "";
  const workExperience = cleanWorkExperience(record.workExperience);

  return {
    languages,
    areasOfExpertise,
    tagline,
    workExperience,
  };
}

export function parseDoctorProfileMetaJson(
  raw: string | null | undefined,
): DoctorProfileMeta | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return sanitizeDoctorProfileMeta(parsed);
  } catch {
    return null;
  }
}

export async function getDoctorProfileMeta(doctorId: string): Promise<DoctorProfileMeta> {
  try {
    const setting = await db.systemSetting.findUnique({
      where: { key: doctorProfileMetaKey(doctorId) },
      select: { value: true },
    });
    if (!setting) {
      return {
        languages: [...DEFAULT_DOCTOR_PROFILE_META.languages],
        areasOfExpertise: [],
        tagline: "",
        workExperience: [],
      };
    }
    return sanitizeDoctorProfileMeta(setting.value);
  } catch {
    return {
      languages: [...DEFAULT_DOCTOR_PROFILE_META.languages],
      areasOfExpertise: [],
      tagline: "",
      workExperience: [],
    };
  }
}
