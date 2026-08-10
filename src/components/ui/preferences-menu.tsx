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
    const applyResolvedTheme = () => {
      document.documentElement.dataset.themePreference = themePreference;
      document.documentElement.dataset.theme = resolveTheme(themePreference);
    };

    applyResolvedTheme();
    if (themePreference !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyResolvedTheme();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePreference]);

  const changeLocale = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    writePreferenceCookie(LOCALE_COOKIE, nextLocale);
    document.documentElement.dataset.locale = nextLocale;
    document.documentElement.lang = nextLocale === "bn" ? "bn-BD" : "en";
    router.refresh();
  };

  const changeTheme = (nextTheme: ThemePreference) => {
    setThemePreference(nextTheme);
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    writePreferenceCookie(THEME_COOKIE, nextTheme);
    document.documentElement.dataset.themePreference = nextTheme;
    document.documentElement.dataset.theme = resolveTheme(nextTheme);
  };

  return (
    <details className={`preferences-menu preferences-menu-${placement}`}>
      <summary aria-label={`${uiText(locale, "common.language")} · ${uiText(locale, "common.appearance")}`}>
        <Icon name="globe" size={18} />
        <span className="preferences-summary-copy">
          <strong>{locale === "bn" ? "বাংলা" : "EN"}</strong>
          <small>{uiText(locale, `common.${themePreference}` as "common.light" | "common.dark" | "common.system")}</small>
        </span>
        <Icon name="chevron-down" size={15} />
      </summary>

      <div className="preferences-popover">
        <section aria-labelledby="preferences-language-title">
          <div className="preferences-group-title" id="preferences-language-title">
            <Icon name="globe" size={16} />
            <span>{uiText(locale, "common.language")}</span>
          </div>
          <div className="preferences-segmented" role="group" aria-label={uiText(locale, "common.language")}>
            <button aria-pressed={locale === "bn"} className={locale === "bn" ? "is-active" : ""} onClick={() => changeLocale("bn")} type="button">বাংলা</button>
            <button aria-pressed={locale === "en"} className={locale === "en" ? "is-active" : ""} onClick={() => changeLocale("en")} type="button">EN</button>
          </div>
        </section>

        <section aria-labelledby="preferences-theme-title">
          <div className="preferences-group-title" id="preferences-theme-title">
            <Icon name="settings" size={16} />
            <span>{uiText(locale, "common.appearance")}</span>
          </div>
          <div className="preferences-theme-grid" role="group" aria-label={uiText(locale, "common.appearance")}>
            <button aria-pressed={themePreference === "light"} className={themePreference === "light" ? "is-active" : ""} onClick={() => changeTheme("light")} type="button">
              <Icon name="sun" size={17} /><span>{uiText(locale, "common.light")}</span>
            </button>
            <button aria-pressed={themePreference === "dark"} className={themePreference === "dark" ? "is-active" : ""} onClick={() => changeTheme("dark")} type="button">
              <Icon name="moon" size={17} /><span>{uiText(locale, "common.dark")}</span>
            </button>
            <button aria-pressed={themePreference === "system"} className={themePreference === "system" ? "is-active" : ""} onClick={() => changeTheme("system")} type="button">
              <Icon name="monitor" size={17} /><span>{uiText(locale, "common.system")}</span>
            </button>
          </div>
        </section>
      </div>
    </details>
  );
}
