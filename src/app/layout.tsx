import type { Metadata } from "next";
import { Hind_Siliguri, Inter, JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import "./tailwind.css";
import "./shadcn-theme.css";
import { htmlLanguage } from "@/lib/i18n/config";
import { getUiPreferences } from "@/lib/i18n/server";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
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
  inter.variable,
  plusJakartaSans.variable,
  hindSiliguri.variable,
  jetbrainsMono.variable,
  newsreader.variable,
].join(" ");

const productionOrigin = process.env.APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(productionOrigin),
  applicationName: "Holy Life",
  title: {
    default: "Holy Life",
    template: "%s | Holy Life",
  },
  description:
    "Holy Life is a doctor-led integrated health, fitness and wellness platform focused on preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching.",
  icons: {
    icon: [{ url: "/brand-mark.png", type: "image/png", sizes: "512x512" }],
  },
  openGraph: {
    type: "website",
    siteName: "Holy Life",
    title: "Holy Life",
    description:
      "Doctor-led preventive healthcare, lifestyle medicine, fitness, nutrition, wellness coaching, learning, and selected healthy products in one integrated member experience.",
  },
  twitter: {
    card: "summary",
    title: "Holy Life",
    description:
      "Doctor-led preventive healthcare, lifestyle medicine, fitness, nutrition, wellness coaching, learning, and selected healthy products in one integrated member experience.",
  },
};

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
  const { locale, themePreference } = await getUiPreferences();
  const serverTheme = themePreference === "system" ? undefined : themePreference;

  return (
    <html
      className={fontVariables}
      data-locale={locale}
      data-theme={serverTheme}
      data-theme-preference={themePreference}
      lang={htmlLanguage(locale)}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
