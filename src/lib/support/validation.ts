import { randomInt } from "node:crypto";

export function requiredSupportText(form: FormData, key: string, max = 2000): string {
  const value = String(form.get(key) ?? "").trim();
  if (!value) throw new Error(`${key} is required.`);
  if (value.length > max) throw new Error(`${key} is too long.`);
  return value;
}

export function supportChoice<T extends readonly string[]>(form: FormData, key: string, values: T, fallback: T[number]): T[number] {
  const value = String(form.get(key) ?? fallback);
  if (!values.includes(value as T[number])) throw new Error(`${key} is invalid.`);
  return value as T[number];
}

export function generateSupportTicketCode(now = new Date(), randomValue = randomInt(0, 1_000_000)): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `HLS-${date}-${String(randomValue).padStart(6, "0")}`;
}
