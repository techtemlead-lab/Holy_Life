export const PUBLIC_NAVBAR_SETTING_KEY = "navigation.public.header.v1";
export const MAX_PUBLIC_NAVBAR_ITEMS = 15;

export type PublicNavbarMenuItem = {
  id: string;
  label: string;
  labelBn?: string;
  href: string;
  isVisible: boolean;
  openInNewTab?: boolean;
};

export type PublicNavbarConfig = {
  version: 1;
  items: PublicNavbarMenuItem[];
  updatedAt?: string;
};

export const SUGGESTED_PUBLIC_NAV_LINKS: ReadonlyArray<{
  label: string;
  labelBn: string;
  href: string;
}> = [
  { label: "Home", labelBn: "হোম", href: "/" },
  { label: "About", labelBn: "আমাদের সম্পর্কে", href: "/about" },
  { label: "Meet Our Founder", labelBn: "প্রতিষ্ঠাতার সাথে পরিচিত হোন", href: "/about-dr-kawsar-ahmed" },
  { label: "Our Expertise", labelBn: "আমাদের বিশেষজ্ঞতা", href: "/our-expertise" },
  { label: "Appointment", labelBn: "অ্যাপয়েন্টমেন্ট", href: "/appointment" },
  { label: "Courses", labelBn: "কোর্স", href: "/courses" },
  { label: "Shop", labelBn: "শপ", href: "/shop" },
  { label: "Blog", labelBn: "ব্লগ", href: "/blog" },
  { label: "Programs", labelBn: "প্রোগ্রাম", href: "/programs" },
  { label: "Our Services", labelBn: "আমাদের সেবাসমূহ", href: "/services" },
  { label: "Packages", labelBn: "প্যাকেজ", href: "/packages" },
  { label: "Contact", labelBn: "যোগাযোগ", href: "/contact" },
  { label: "Track Order", labelBn: "অর্ডার ট্র্যাক", href: "/track-order" },
  { label: "Verify Certificate", labelBn: "সার্টিফিকেট যাচাই", href: "/verify-certificate" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
const WHITESPACE_RE = /\s/;

export function sanitizePublicNavHref(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 240) return null;
  if (CONTROL_CHARS_RE.test(trimmed) || WHITESPACE_RE.test(trimmed)) return null;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
    if (trimmed.includes("\\")) return null;
    return trimmed;
  }

  if (trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" || !parsed.hostname) return null;
      return trimmed;
    } catch {
      return null;
    }
  }

  return null;
}

function slugifyNavId(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "nav-item";
}

function makeUniqueId(candidate: string, used: Set<string>): string {
  const base = slugifyNavId(candidate);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  const unique = `${base}-${suffix}`;
  used.add(unique);
  return unique;
}

export function validatePublicNavbarItems(input: unknown): PublicNavbarMenuItem[] {
  if (!Array.isArray(input)) {
    throw new Error("Navbar menu items must be provided as a list.");
  }
  if (input.length === 0) {
    throw new Error("Add at least one navbar link before saving.");
  }
  if (input.length > MAX_PUBLIC_NAVBAR_ITEMS) {
    throw new Error(`You can add at most ${MAX_PUBLIC_NAVBAR_ITEMS} navbar links.`);
  }

  const usedIds = new Set<string>();
  const normalized: PublicNavbarMenuItem[] = [];

  for (let index = 0; index < input.length; index += 1) {
    const raw = input[index];
    if (!isRecord(raw)) {
      throw new Error(`Navbar item #${index + 1} is invalid.`);
    }

    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    if (label.length < 1 || label.length > 60) {
      throw new Error(`Navbar item #${index + 1} needs an English label between 1 and 60 characters.`);
    }

    let labelBn: string | undefined;
    if (raw.labelBn !== undefined && raw.labelBn !== null) {
      if (typeof raw.labelBn !== "string") {
        throw new Error(`Navbar item #${index + 1} has an invalid Bangla label.`);
      }
      const trimmedBn = raw.labelBn.trim();
      if (trimmedBn.length > 60) {
        throw new Error(`Navbar item #${index + 1} Bangla label must be 60 characters or fewer.`);
      }
      if (trimmedBn.length > 0) {
        labelBn = trimmedBn;
      }
    }

    const href = sanitizePublicNavHref(raw.href);
    if (!href) {
      throw new Error(
        `Navbar item #${index + 1} has an invalid link URL. Use an internal path starting with / or an https:// URL.`,
      );
    }

    if (raw.isVisible !== undefined && typeof raw.isVisible !== "boolean") {
      throw new Error(`Navbar item #${index + 1} visibility must be a boolean.`);
    }
    const isVisible = raw.isVisible ?? true;

    if (raw.openInNewTab !== undefined && typeof raw.openInNewTab !== "boolean") {
      throw new Error(`Navbar item #${index + 1} new-tab flag must be a boolean.`);
    }
    const isExternal = href.startsWith("https://");
    const openInNewTab = raw.openInNewTab ?? isExternal;

    const rawId = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `${label}-${href}`;
    const id = makeUniqueId(rawId, usedIds);

    normalized.push({
      id,
      label,
      ...(labelBn ? { labelBn } : {}),
      href,
      isVisible,
      openInNewTab,
    });
  }

  if (!normalized.some((item) => item.isVisible)) {
    throw new Error("At least one navbar link must remain visible.");
  }

  return normalized;
}

export function parsePublicNavbarSetting(value: unknown): PublicNavbarConfig | null {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.items)) {
    return null;
  }
  try {
    const items = validatePublicNavbarItems(value.items);
    return {
      version: 1,
      items,
      ...(typeof value.updatedAt === "string" && value.updatedAt.trim()
        ? { updatedAt: value.updatedAt.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

export function suggestedBanglaLabelForHref(href: string): string | undefined {
  return SUGGESTED_PUBLIC_NAV_LINKS.find((item) => item.href === href)?.labelBn;
}
