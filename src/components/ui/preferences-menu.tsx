"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

  const themeToggleLabel = locale === "bn" ? "থিম পরিবর্তন করুন" : "Toggle appearance";

  return (
    <div
      className={
        placement === "mobile"
          ? "flex w-full items-center justify-between gap-2"
          : "inline-flex items-center gap-2"
      }
    >
      <div
        aria-label={uiText(locale, "common.language")}
        className="inline-flex items-center rounded-lg border border-border bg-secondary/60 p-0.5"
        role="group"
      >
        <button
          aria-pressed={locale === "bn"}
          className={
            locale === "bn"
              ? "rounded-md bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs transition-colors"
              : "rounded-md px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          }
          onClick={() => changeLocale("bn")}
          type="button"
        >
          BN
        </button>
        <button
          aria-pressed={locale === "en"}
          className={
            locale === "en"
              ? "rounded-md bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs transition-colors"
              : "rounded-md px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          }
          onClick={() => changeLocale("en")}
          type="button"
        >
          EN
        </button>
      </div>

      <button
        aria-label={themeToggleLabel}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary"
        onClick={toggleTheme}
        title={themeToggleLabel}
        type="button"
      >
        <span aria-hidden="true" className="inline-flex dark:hidden">
          <Moon className="size-4" />
        </span>
        <span aria-hidden="true" className="hidden dark:inline-flex">
          <Sun className="size-4" />
        </span>
      </button>
    </div>
  );
}
