"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import {
  LOCALE_COOKIE,
  LOCALE_STORAGE_KEY,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  type Locale,
  type ThemePreference,
} from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";

function writePreferenceCookie(name: string, value: string) {
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "light" || preference === "dark") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function PreferencesMenu({
  locale: initialLocale,
  themePreference: initialThemePreference,
  placement = "default",
}: {
  locale: Locale;
  themePreference: ThemePreference;
  placement?: "default" | "mobile" | "auth";
}) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [themePreference, setThemePreference] = useState<ThemePreference>(initialThemePreference);

  useEffect(() => {
    document.documentElement.dataset.locale = locale;
    document.documentElement.lang = locale === "bn" ? "bn-BD" : "en";
  }, [locale]);

  useEffect(() => {
    const resolved = resolveTheme(themePreference);

    document.documentElement.dataset.themePreference = resolved;
    document.documentElement.dataset.theme = resolved;

    // Older saved "system" preferences are normalized once. System is no longer
    // a user-facing option; after this point the UI persists only light or dark.
    if (themePreference === "system") {
      setThemePreference(resolved);
      window.localStorage.setItem(THEME_STORAGE_KEY, resolved);
      writePreferenceCookie(THEME_COOKIE, resolved);
    }
  }, [themePreference]);

  const changeLocale = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    writePreferenceCookie(LOCALE_COOKIE, nextLocale);
    router.refresh();
  };

  const toggleTheme = () => {
    const currentTheme = resolveTheme(themePreference);
    const nextTheme: "light" | "dark" = currentTheme === "dark" ? "light" : "dark";

    setThemePreference(nextTheme);
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    writePreferenceCookie(THEME_COOKIE, nextTheme);
  };

  const currentTheme = themePreference === "dark" ? "dark" : "light";
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  const themeToggleLabel = locale === "bn"
    ? nextTheme === "dark" ? "ডার্ক মোড চালু করুন" : "লাইট মোড চালু করুন"
    : nextTheme === "dark" ? "Switch to dark mode" : "Switch to light mode";

  return (
    <div className={`preferences-controls preferences-controls-${placement}`}>
      <div className="locale-switcher" aria-label={uiText(locale, "common.language")} role="group">
        <button
          aria-pressed={locale === "bn"}
          className={locale === "bn" ? "is-active" : ""}
          onClick={() => changeLocale("bn")}
          type="button"
        >
          BN
        </button>
        <button
          aria-pressed={locale === "en"}
          className={locale === "en" ? "is-active" : ""}
          onClick={() => changeLocale("en")}
          type="button"
        >
          EN
        </button>
      </div>

      <button
        aria-label={themeToggleLabel}
        className="theme-toggle-button"
        onClick={toggleTheme}
        title={themeToggleLabel}
        type="button"
      >
        <Icon name={currentTheme === "dark" ? "sun" : "moon"} size={17} />
      </button>
    </div>
  );
}
