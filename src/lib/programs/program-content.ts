export type ProgramStructuredMeta = {
  whyJoin: string;
  whoBenefits: string[];
  outcomes: string[];
  language: "en" | "bn" | "both";
  coverImageUrl: string;
};

export type ParsedProgramDescription = {
  body: string;
  meta: ProgramStructuredMeta;
};

export const WHO_BENEFITS_PRESETS = [
  "Weight Loss & Metabolism",
  "Diabetes / Blood Sugar Care",
  "High Blood Pressure",
  "Heart & Cholesterol Health",
  "PCOS & Hormonal Balance",
  "Back & Joint Pain",
  "Sleep & Stress Relief",
  "Digestive / GERD Care",
  "Busy Office Professionals",
  "Post-Pregnancy Recovery",
] as const;

export const OUTCOMES_PRESETS = [
  "Weekly live doctor group consultation",
  "Personalized diet & meal guidance",
  "Safe home exercise routine",
  "Live Q&A & health suggestions from doctor",
  "Replay recordings for every live session",
  "Progress charts & transformation tracking",
] as const;

const META_MARKER = "\n<!--HL_PROGRAM_META:";
const META_END = ":HL_PROGRAM_META-->";

export function sanitizeProgramImageUrl(raw: unknown): string {
  const clean = String(raw ?? "").trim().slice(0, 500);
  if (!clean) return "";
  if (clean.startsWith("/api/media/") || clean.startsWith("/images/") || clean.startsWith("/uploads/")) {
    return clean;
  }
  try {
    const parsed = new URL(clean);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password) {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return "";
  }
  return "";
}

function cleanStringList(items: unknown, maxItems = 12): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const val = String(raw ?? "").trim().slice(0, 140);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function encodeProgramDescription(
  body: string,
  meta: Partial<ProgramStructuredMeta>,
): string {
  const cleanBody = body.trim().slice(0, 4200);
  const payload: ProgramStructuredMeta = {
    whyJoin: String(meta.whyJoin ?? "").trim().slice(0, 600),
    whoBenefits: cleanStringList(meta.whoBenefits, 12),
    outcomes: cleanStringList(meta.outcomes, 12),
    language:
      meta.language === "en" || meta.language === "bn" || meta.language === "both"
        ? meta.language
        : "both",
    coverImageUrl: sanitizeProgramImageUrl(meta.coverImageUrl),
  };
  const hasMeta =
    Boolean(payload.whyJoin) ||
    Boolean(payload.coverImageUrl) ||
    payload.whoBenefits.length > 0 ||
    payload.outcomes.length > 0 ||
    payload.language !== "both";
  if (!hasMeta) return cleanBody;
  return `${cleanBody}${META_MARKER}${JSON.stringify(payload)}${META_END}`.slice(0, 5000);
}

export function parseProgramDescription(raw: string | null | undefined): ParsedProgramDescription {
  const text = String(raw ?? "");
  const start = text.indexOf(META_MARKER);
  if (start === -1) {
    return {
      body: text.trim(),
      meta: {
        whyJoin: "",
        whoBenefits: [],
        outcomes: [],
        language: "both",
        coverImageUrl: "",
      },
    };
  }
  const end = text.indexOf(META_END, start + META_MARKER.length);
  if (end === -1) {
    return {
      body: text.slice(0, start).trim(),
      meta: {
        whyJoin: "",
        whoBenefits: [],
        outcomes: [],
        language: "both",
        coverImageUrl: "",
      },
    };
  }

  const jsonRaw = text.slice(start + META_MARKER.length, end);
  try {
    const parsed = JSON.parse(jsonRaw) as Partial<ProgramStructuredMeta>;
    return {
      body: text.slice(0, start).trim(),
      meta: {
        whyJoin: String(parsed.whyJoin ?? "").trim(),
        whoBenefits: cleanStringList(parsed.whoBenefits, 12),
        outcomes: cleanStringList(parsed.outcomes, 12),
        language:
          parsed.language === "en" || parsed.language === "bn" || parsed.language === "both"
            ? parsed.language
            : "both",
        coverImageUrl: sanitizeProgramImageUrl(parsed.coverImageUrl),
      },
    };
  } catch {
    return {
      body: text.slice(0, start).trim(),
      meta: {
        whyJoin: "",
        whoBenefits: [],
        outcomes: [],
        language: "both",
        coverImageUrl: "",
      },
    };
  }
}
