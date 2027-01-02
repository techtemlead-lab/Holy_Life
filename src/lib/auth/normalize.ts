export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizePhone(value: string): string {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (compact.startsWith("+880")) return `0${compact.slice(4)}`;
  if (compact.startsWith("880")) return `0${compact.slice(3)}`;
  return compact;
}

function looksLikePhoneInput(value: string): boolean {
  return /^[+\d][\d\s()-]{5,}$/.test(value.trim());
}

export function normalizeIdentifier(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.includes("@")) return normalizeEmail(trimmed);
  if (looksLikePhoneInput(trimmed)) return normalizePhone(trimmed);
  return normalizeUsername(trimmed);
}

export function buildUserIdentifierWhere(
  rawValue: string,
): { email: string } | { OR: Array<{ username: string } | { email: string } | { phone: string }> } {
  const trimmed = rawValue.trim();
  if (trimmed.includes("@")) {
    return { email: normalizeEmail(trimmed) };
  }
  const username = normalizeUsername(trimmed);
  const phone = normalizePhone(trimmed);
  if (looksLikePhoneInput(trimmed)) {
    return { OR: [{ phone }, { username }] };
  }
  return { OR: [{ username }, { phone }] };
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

export function isValidUsername(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9._-]{0,38}[a-z0-9])$/.test(value);
}

export function isValidBangladeshPhone(value: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalizePhone(value));
}

export function validatePassword(value: string): string | null {
  if (value.length < 1) return "Password is required.";
  if (value.length > 128) return "Password must be 128 characters or fewer.";
  return null;
}
