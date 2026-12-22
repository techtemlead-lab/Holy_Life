import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_WEBSITE_BRANDING } from "../src/lib/cms/defaults";

const read = (path: string) => readFileSync(path, "utf8");

test("WebsiteBranding defaults include logoUrl and faviconUrl", () => {
  assert.equal(DEFAULT_WEBSITE_BRANDING.logoUrl, "/holy-life-logo-hd.png");
  assert.equal(DEFAULT_WEBSITE_BRANDING.faviconUrl, "/brand-mark.png");
  assert.match(read("src/lib/cms/types.ts"), /faviconUrl\?:\s*string/);
  assert.match(read("src/lib/cms/queries.ts"), /faviconUrl:/);
});

test("branding API handles direct logo/favicon upload, ICO validation, reset, and cache invalidation", () => {
  const api = read("src/app/api/admin/website/settings/route.ts");
  assert.match(api, /logoFile/);
  assert.match(api, /faviconFile/);
  assert.match(api, /faviconUrl/);
  assert.match(api, /resetLogo/);
  assert.match(api, /resetFavicon/);
  assert.match(api, /image\/x-icon/);
  assert.match(api, /invalidateCacheTags\(CACHE_TAGS\.cmsBranding\)/);
  assert.match(api, /revalidatePath\("\/",\s*"layout"\)/);

  const mediaRoute = read("src/app/api/media/[key]/route.ts");
  assert.match(mediaRoute, /PUBLIC_FAVICON_MIME_TYPES/);
  assert.match(mediaRoute, /image\/x-icon/);
});

test("root metadata, manifest, HolyLifeMark, and all shells render dynamic website name, logo, and favicon", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /export async function generateMetadata\(\)/);
  assert.match(layout, /getWebsiteBranding\(\)/);
  assert.match(layout, /faviconUrl/);
  assert.match(layout, /applicationName:\s*siteName/);

  const manifest = read("src/app/manifest.ts");
  assert.match(manifest, /export default async function manifest\(\)/);
  assert.match(manifest, /getWebsiteBranding\(\)/);

  const brand = read("src/components/brand/holy-life-brand.tsx");
  assert.match(brand, /src\?:\s*string \| null/);
  assert.match(brand, /src="\/holy-life-logo-hd\.png"/);

  for (const shellPath of [
    "src/components/layout/public-shell.tsx",
    "src/components/layout/public-mobile-menu.tsx",
    "src/components/auth/auth-shell.tsx",
    "src/components/layout/panel-shell.tsx",
  ]) {
    assert.match(read(shellPath), /src=\{/);
  }

  for (const layoutPath of [
    "src/app/dashboard/layout.tsx",
    "src/app/admin/layout.tsx",
    "src/app/super-admin/layout.tsx",
  ]) {
    const src = read(layoutPath);
    assert.match(src, /getWebsiteBranding\(\)/);
    assert.match(src, /brandLogoUrl=\{branding\.logoUrl\}/);
    assert.match(src, /brandName=\{branding\.name\}/);
  }
});

test("Super Admin and Admin brand settings forms expose multipart logo and favicon uploads", () => {
  const workspace = read("src/components/super-admin/super-admin-settings-workspace.tsx");
  assert.match(workspace, /encType="multipart\/form-data"/);
  assert.match(workspace, /name="logoFile"/);
  assert.match(workspace, /name="faviconFile"/);
  assert.match(workspace, /name="faviconUrl"/);
  assert.match(workspace, /resetLogo/);
  assert.match(workspace, /resetFavicon/);

  const adminSettings = read("src/app/admin/website/settings/page.tsx");
  assert.match(adminSettings, /encType="multipart\/form-data"/);
  assert.match(adminSettings, /name="logoFile"/);
  assert.match(adminSettings, /name="faviconFile"/);
  assert.match(adminSettings, /name="faviconUrl"/);
});
