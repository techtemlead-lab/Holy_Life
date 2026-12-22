import type { MetadataRoute } from "next";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const branding = await getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING);
  const siteName = branding.name?.trim() || "Holy Life";
  const faviconUrl = branding.faviconUrl?.trim() || "/brand-mark.png";
  const isIco = faviconUrl.toLowerCase().endsWith(".ico");

  return {
    name: siteName,
    short_name: siteName.slice(0, 20),
    description:
      branding.tagline?.trim() ||
      "Doctor appointments, wellness learning, and selected healthy products in one member experience.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7f8",
    theme_color: "#0a6e61",
    icons: [
      {
        src: faviconUrl,
        sizes: "512x512",
        type: isIco ? "image/x-icon" : "image/png",
      },
    ],
  };
}
