import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  MAX_PUBLIC_NAVBAR_ITEMS,
  PUBLIC_NAVBAR_SETTING_KEY,
  SUGGESTED_PUBLIC_NAV_LINKS,
  parsePublicNavbarSetting,
  sanitizePublicNavHref,
  validatePublicNavbarItems,
} from "../src/lib/navigation/public-navbar";

const read = (relativePath: string) =>
  readFileSync(path.join(process.cwd(), relativePath), "utf8");

test("sanitizePublicNavHref accepts safe internal paths and https URLs", () => {
  assert.equal(sanitizePublicNavHref("/"), "/");
  assert.equal(sanitizePublicNavHref("  /services  "), "/services");
  assert.equal(sanitizePublicNavHref("/shop?category=tea#top"), "/shop?category=tea#top");
  assert.equal(sanitizePublicNavHref("https://holylife.techteamlead.com/blog"), "https://holylife.techteamlead.com/blog");
});

test("sanitizePublicNavHref rejects unsafe protocols, protocol-relative URLs, and malformed values", () => {
  assert.equal(sanitizePublicNavHref(""), null);
  assert.equal(sanitizePublicNavHref("//evil.example/path"), null);
  assert.equal(sanitizePublicNavHref("/\\evil.example"), null);
  assert.equal(sanitizePublicNavHref("javascript:alert(1)"), null);
  assert.equal(sanitizePublicNavHref("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(sanitizePublicNavHref("vbscript:msgbox(1)"), null);
  assert.equal(sanitizePublicNavHref("http://insecure.example.com"), null);
  assert.equal(sanitizePublicNavHref("ftp://files.example.com"), null);
  assert.equal(sanitizePublicNavHref("/bad path"), null);
  assert.equal(sanitizePublicNavHref("/ok\nheader"), null);
  assert.equal(sanitizePublicNavHref(`/${"a".repeat(250)}`), null);
  assert.equal(sanitizePublicNavHref(null), null);
});

test("validatePublicNavbarItems normalizes labels, unique ids, defaults, and enforces bounds", () => {
  const validated = validatePublicNavbarItems([
    { id: "home", label: "  Home ", labelBn: " হোম ", href: "/", isVisible: true },
    { label: "External Guide", href: "https://example.com/guide" },
    { id: "home", label: "Home Copy", labelBn: "   ", href: "/home-2", isVisible: false },
  ]);

  assert.equal(validated.length, 3);
  assert.equal(validated[0]?.id, "home");
  assert.equal(validated[0]?.label, "Home");
  assert.equal(validated[0]?.labelBn, "হোম");
  assert.equal(validated[0]?.openInNewTab, false);

  assert.equal(validated[1]?.openInNewTab, true);
  assert.equal(validated[1]?.isVisible, true);

  assert.equal(validated[2]?.id, "home-2");
  assert.equal(validated[2]?.labelBn, undefined);
  assert.equal(validated[2]?.isVisible, false);

  assert.throws(() => validatePublicNavbarItems([]), /at least one/i);
  assert.throws(
    () =>
      validatePublicNavbarItems([
        { label: "Only", href: "/", isVisible: false },
      ]),
    /remain visible/i,
  );
  assert.throws(
    () =>
      validatePublicNavbarItems(
        Array.from({ length: MAX_PUBLIC_NAVBAR_ITEMS + 1 }, (_, i) => ({
          label: `Item ${i + 1}`,
          href: `/p-${i + 1}`,
          isVisible: true,
        })),
      ),
    new RegExp(String(MAX_PUBLIC_NAVBAR_ITEMS)),
  );
  assert.throws(
    () =>
      validatePublicNavbarItems([
        { label: "Bad", href: "javascript:alert(1)", isVisible: true },
      ]),
    /invalid link URL/i,
  );
  assert.throws(
    () =>
      validatePublicNavbarItems([
        { label: "   ", href: "/empty", isVisible: true },
      ]),
    /English label/i,
  );
});

test("parsePublicNavbarSetting safely parses valid config and rejects corrupted payloads", () => {
  assert.equal(PUBLIC_NAVBAR_SETTING_KEY, "navigation.public.header.v1");
  assert.ok(SUGGESTED_PUBLIC_NAV_LINKS.length >= 10);

  const parsed = parsePublicNavbarSetting({
    version: 1,
    updatedAt: "2026-12-24T06:00:00.000Z",
    items: [
      { id: "home", label: "Home", labelBn: "হোম", href: "/", isVisible: true, openInNewTab: false },
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.updatedAt, "2026-12-24T06:00:00.000Z");

  assert.equal(parsePublicNavbarSetting(null), null);
  assert.equal(parsePublicNavbarSetting({ version: 2, items: [] }), null);
  assert.equal(
    parsePublicNavbarSetting({
      version: 1,
      items: [{ label: "Bad", href: "http://evil.test", isVisible: true }],
    }),
    null,
  );
});

test("Super Admin public navbar API route enforces origin check, owner auth, no-store, and audit logging", () => {
  const route = read("src/app/api/super-admin/navigation/public-navbar/route.ts");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /if \(!session\?\.user\.isSuperAdmin\)/);
  assert.match(route, /no-store/);
  assert.match(route, /writeAuditLog/);
  assert.match(route, /revalidatePath\("\/",\s*"layout"\)/);
  assert.match(route, /saveCustomPublicNavbar/);
  assert.match(route, /resetCustomPublicNavbar/);
});

test("Public navbar editor stays client-safe and wired into public-site control and public header", () => {
  const editor = read("src/components/navigation/public-navbar-editor.tsx");
  assert.doesNotMatch(editor, /@\/lib\/db/);
  assert.doesNotMatch(editor, /public-navbar-service/);
  assert.match(editor, /\/api\/super-admin\/navigation\/public-navbar/);
  assert.match(editor, /SUGGESTED_PUBLIC_NAV_LINKS/);
  assert.match(editor, /Live preview/);

  const page = read("src/app/super-admin/control/public-site/page.tsx");
  assert.match(page, /PublicNavbarEditor/);
  assert.match(page, /NavigationVisibilityTable/);
  assert.match(page, /getCustomPublicNavbar/);

  const desktopNav = read("src/components/layout/public-desktop-nav.tsx");
  assert.match(desktopNav, /noopener noreferrer/);
  assert.match(desktopNav, /ExternalLink/);

  const mobileMenu = read("src/components/layout/public-mobile-menu.tsx");
  assert.match(mobileMenu, /noopener noreferrer/);
  assert.match(mobileMenu, /ExternalLink/);

  const publicShell = read("src/components/layout/public-shell.tsx");
  assert.match(publicShell, /item\.labelBn/);
  assert.match(publicShell, /openInNewTab:\s*item\.openInNewTab/);

  const queries = read("src/lib/cms/queries.ts");
  assert.match(queries, /getCustomPublicNavbar/);
  assert.match(queries, /getDefaultPublicHeaderItems/);
});
