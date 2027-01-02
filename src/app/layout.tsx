import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono, Newsreader, Noto_Sans_Bengali, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import "./tailwind.css";
import "./shadcn-theme.css";
import { Toaster } from "@/components/ui/toaster";
import { DEFAULT_WEBSITE_BRANDING, DEFAULT_WEBSITE_THEME } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { htmlLanguage } from "@/lib/i18n/config";
import { getUiPreferences } from "@/lib/i18n/server";

const THEME_RADIUS_CSS = {
  sharp: "4px",
  rounded: "10px",
  pill: "18px",
} as const;

const HEX_COLOR_SAFE_RE = /^#[0-9a-f]{6}$/i;

function buildDynamicThemeCss(theme: typeof DEFAULT_WEBSITE_THEME): string {
  const safe = (val: string | undefined, fallback: string) =>
    val && HEX_COLOR_SAFE_RE.test(val) ? val : fallback;
  const primary = safe(theme.primaryColor, DEFAULT_WEBSITE_THEME.primaryColor);
  const primaryHover = safe(theme.primaryHoverColor, DEFAULT_WEBSITE_THEME.primaryHoverColor);
  const accent = safe(theme.accentColor, DEFAULT_WEBSITE_THEME.accentColor);
  const background = safe(theme.backgroundColor, DEFAULT_WEBSITE_THEME.backgroundColor);
  const surface = safe(theme.surfaceColor, DEFAULT_WEBSITE_THEME.surfaceColor);
  const radius = THEME_RADIUS_CSS[theme.radius] ?? THEME_RADIUS_CSS.rounded;

  return `:root {
  --primary: ${primary};
  --primary-strong: ${primaryHover};
  --hl-primary: ${primary};
  --hl-primary-strong: ${primaryHover};
  --shadcn-sb-accent: ${accent};
  --shadcn-sb-sub-active-fg: ${primary};
  --shadcn-radius: ${radius};
  --background: ${background};
  --surface: ${surface};
  --shadcn-background: ${background};
  --shadcn-card: ${surface};
}
.ui-button-primary,
.public-primary-button {
  background-color: ${primary};
  border-color: ${primary};
}
.ui-button-primary:hover,
.public-primary-button:hover {
  background-color: ${primaryHover};
  border-color: ${primaryHover};
}`;
}

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-ui",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
  display: "swap",
});

const fontVariables = [
  dmSans.variable,
  outfit.variable,
  notoSansBengali.variable,
  jetbrainsMono.variable,
  newsreader.variable,
].join(" ");

const productionOrigin = process.env.APP_URL ?? "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING);
  const siteName = branding.name?.trim() || "Holy Life";
  const siteDescription =
    branding.tagline?.trim() ||
    "Doctor-led integrated health, fitness and wellness platform focused on preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching.";
  const faviconUrl = branding.faviconUrl?.trim() || "/brand-mark.png";
  const isIco = faviconUrl.toLowerCase().endsWith(".ico");

  return {
    metadataBase: new URL(productionOrigin),
    applicationName: siteName,
    title: {
      default: siteName,
      template: `%s | ${siteName}`,
    },
    description: siteDescription,
    icons: {
      icon: [{ url: faviconUrl, ...(isIco ? { type: "image/x-icon" } : { sizes: "512x512" }) }],
      shortcut: faviconUrl,
      apple: faviconUrl,
    },
    openGraph: {
      type: "website",
      siteName,
      title: siteName,
      description: siteDescription,
    },
    twitter: {
      card: "summary",
      title: siteName,
      description: siteDescription,
    },
  };
}

const themeBootScript = `(() => {
  try {
    const root = document.documentElement;
    const cookie = document.cookie.split('; ').reduce((acc, part) => {
      const index = part.indexOf('=');
      if (index > 0) acc[part.slice(0, index)] = decodeURIComponent(part.slice(index + 1));
      return acc;
    }, {});
    const storedTheme = localStorage.getItem('holy-life-theme');
    const storedLocale = localStorage.getItem('holy-life-locale');
    const preference = ['light', 'dark', 'system'].includes(storedTheme) ? storedTheme : (cookie.holy_life_theme || root.dataset.themePreference || 'light');
    const locale = ['bn', 'en'].includes(storedLocale) ? storedLocale : (cookie.holy_life_locale || root.dataset.locale || 'en');
    const resolved = preference === 'system'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : preference;
    root.dataset.themePreference = preference;
    root.dataset.theme = resolved;
    root.dataset.locale = locale;
    root.lang = locale === 'bn' ? 'bn-BD' : 'en';
  } catch {}
})();`;

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [{ locale, themePreference }, branding] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
  ]);
  const siteTheme = branding.theme ?? DEFAULT_WEBSITE_THEME;
  const effectivePreference =
    themePreference === "system" && siteTheme.defaultMode === "dark"
      ? "dark"
      : themePreference;
  const serverTheme = effectivePreference === "system" ? undefined : effectivePreference;
  const hasCustomTheme =
    siteTheme.preset !== DEFAULT_WEBSITE_THEME.preset ||
    siteTheme.primaryColor !== DEFAULT_WEBSITE_THEME.primaryColor ||
    siteTheme.primaryHoverColor !== DEFAULT_WEBSITE_THEME.primaryHoverColor ||
    siteTheme.accentColor !== DEFAULT_WEBSITE_THEME.accentColor ||
    siteTheme.backgroundColor !== DEFAULT_WEBSITE_THEME.backgroundColor ||
    siteTheme.surfaceColor !== DEFAULT_WEBSITE_THEME.surfaceColor ||
    siteTheme.radius !== DEFAULT_WEBSITE_THEME.radius;

  return (
    <html
      className={fontVariables}
      data-locale={locale}
      data-theme={serverTheme}
      data-theme-preference={effectivePreference}
      lang={htmlLanguage(locale)}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {hasCustomTheme ? (
          <style
            dangerouslySetInnerHTML={{ __html: buildDynamicThemeCss(siteTheme) }}
            id="holy-life-site-theme"
          />
        ) : null}
      </head>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
