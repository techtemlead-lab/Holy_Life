export const PRESCRIPTION_TEMPLATE_KEYS = [
  "CLASSIC_GREEN",
  "CLINICAL_BLUE",
  "COMPACT_CLINIC",
] as const;

export type PrescriptionTemplateKey = (typeof PRESCRIPTION_TEMPLATE_KEYS)[number];

export const DEFAULT_PRESCRIPTION_TEMPLATE: PrescriptionTemplateKey = "CLASSIC_GREEN";

export type PrescriptionTemplateMeta = {
  key: PrescriptionTemplateKey;
  name: string;
  nameBn: string;
  subtitle: string;
  layoutTag: string;
  primaryHex: string;
  accentHex: string;
  surfaceHex: string;
  badgeText: string;
};

export const PRESCRIPTION_TEMPLATES: readonly PrescriptionTemplateMeta[] = [
  {
    key: "CLASSIC_GREEN",
    name: "Classic Chamber",
    nameBn: "ক্লাসিক চেম্বার",
    subtitle: "3-col letterhead · Left clinical rail",
    layoutTag: "3-Col · Left Rail",
    primaryHex: "#14593c",
    accentHex: "#1e7a54",
    surfaceHex: "#ffffff",
    badgeText: "Classic",
  },
  {
    key: "CLINICAL_BLUE",
    name: "Modern Hospital",
    nameBn: "মডার্ন হাসপাতাল",
    subtitle: "Dark navy banner · Rx left, clinical right",
    layoutTag: "Dark Banner · Right Rail",
    primaryHex: "#0a2540",
    accentHex: "#0284c7",
    surfaceHex: "#f0f7fc",
    badgeText: "Hospital",
  },
  {
    key: "COMPACT_CLINIC",
    name: "Medical Grid",
    nameBn: "মেডিকেল গ্রিড",
    subtitle: "Side brand tile · Boxed clinical & Rx table",
    layoutTag: "Left Tile · Boxed Grid",
    primaryHex: "#0f3d47",
    accentHex: "#0d9488",
    surfaceHex: "#f4f9f9",
    badgeText: "Grid",
  },
] as const;

export function normalizePrescriptionTemplate(
  raw: string | null | undefined,
): PrescriptionTemplateKey {
  const upper = (raw ?? "").trim().toUpperCase();
  return (PRESCRIPTION_TEMPLATE_KEYS as readonly string[]).includes(upper)
    ? (upper as PrescriptionTemplateKey)
    : DEFAULT_PRESCRIPTION_TEMPLATE;
}

export function getPrescriptionTemplateMeta(
  key: string | null | undefined,
): PrescriptionTemplateMeta {
  const normalized = normalizePrescriptionTemplate(key);
  return (
    PRESCRIPTION_TEMPLATES.find((item) => item.key === normalized) ?? PRESCRIPTION_TEMPLATES[0]
  );
}
