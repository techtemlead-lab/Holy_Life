export function requiredWellnessText(form: FormData, key: string, max = 200): string {
  const value = String(form.get(key) ?? "").trim();
  if (!value) throw new Error(`${key} is required.`);
  if (value.length > max) throw new Error(`${key} is too long.`);
  return value;
}

export function optionalWellnessText(form: FormData, key: string, max = 2000): string | null {
  const value = String(form.get(key) ?? "").trim();
  if (!value) return null;
  if (value.length > max) throw new Error(`${key} is too long.`);
  return value;
}

export function wellnessInteger(form: FormData, key: string, min: number, max: number, fallback: number): number {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${key} is invalid.`);
  return value;
}

export function wellnessSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export function wellnessProgress(form: FormData): number {
  return wellnessInteger(form, "progressPercent", 0, 100, 0);
}

export function wellnessMoney(form: FormData, key: string, fallback = 0): number {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 10000000) throw new Error(`${key} is invalid.`);
  return Math.round(value * 100) / 100;
}

export function wellnessCurrency(form: FormData, key = "currency"): string {
  const value = String(form.get(key) ?? "BDT").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(value)) throw new Error(`${key} is invalid.`);
  return value;
}
