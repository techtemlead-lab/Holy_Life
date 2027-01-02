"use client";

import { useState } from "react";
import { Check, Palette, RotateCcw } from "lucide-react";
import { DEFAULT_WEBSITE_THEME, WEBSITE_THEME_PRESETS } from "@/lib/cms/defaults";
import type {
  WebsiteThemeConfig,
  WebsiteThemePreset,
  WebsiteThemeRadius,
} from "@/lib/cms/types";
import { cn } from "@/lib/utils";

const RADIUS_OPTIONS: Array<{ id: WebsiteThemeRadius; label: string; sampleClass: string }> = [
  { id: "sharp", label: "Sharp", sampleClass: "rounded-sm" },
  { id: "rounded", label: "Rounded", sampleClass: "rounded-lg" },
  { id: "pill", label: "Soft / Pill", sampleClass: "rounded-2xl" },
];

const RADIUS_CSS: Record<WebsiteThemeRadius, string> = {
  sharp: "4px",
  rounded: "10px",
  pill: "18px",
};

function ColorInputField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className="space-y-1 text-xs font-semibold text-foreground">
      <span>{label}</span>
      <div className="flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-2">
        <input
          aria-label={`${label} color picker`}
          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
          onChange={(e) => onChange(e.target.value)}
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#0f766e"}
        />
        <input
          className="w-full min-w-0 bg-transparent font-mono text-xs font-normal text-foreground outline-none"
          maxLength={7}
          name={name}
          onChange={(e) => onChange(e.target.value)}
          pattern="^#[0-9A-Fa-f]{6}$"
          required
          type="text"
          value={value}
        />
      </div>
    </label>
  );
}

export function WebsiteThemePicker({
  initialTheme,
}: {
  initialTheme: WebsiteThemeConfig;
}) {
  const [theme, setTheme] = useState<WebsiteThemeConfig>(initialTheme);

  function applyPreset(presetId: Exclude<WebsiteThemePreset, "custom">) {
    const found = WEBSITE_THEME_PRESETS.find((item) => item.id === presetId);
    if (!found) return;
    setTheme({
      ...found.theme,
      radius: theme.radius,
      defaultMode: theme.defaultMode,
    });
  }

  function updateColor(
    field: "primaryColor" | "primaryHoverColor" | "accentColor" | "backgroundColor" | "surfaceColor",
    value: string,
  ) {
    setTheme((prev) => ({
      ...prev,
      preset: "custom",
      [field]: value,
    }));
  }

  const previewRadius = RADIUS_CSS[theme.radius];

  return (
    <div className="space-y-5">
      <input name="themePreset" type="hidden" value={theme.preset} />
      <input name="themeRadius" type="hidden" value={theme.radius} />
      <input name="themeDefaultMode" type="hidden" value={theme.defaultMode} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Palette className="size-3.5" />
          <span>Choose a preset theme or customize exact colors below</span>
        </div>
        <button
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-secondary"
          onClick={() => setTheme(DEFAULT_WEBSITE_THEME)}
          type="button"
        >
          <RotateCcw className="size-3" />
          Reset default
        </button>
      </div>

      {/* 6 One-click Theme Presets */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {WEBSITE_THEME_PRESETS.map((preset) => {
          const active = theme.preset === preset.id;
          return (
            <button
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition",
                active
                  ? "border-foreground bg-secondary/70 ring-1 ring-foreground/20"
                  : "border-border bg-card hover:bg-secondary/40",
              )}
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              type="button"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="size-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.theme.primaryColor }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.theme.accentColor }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.theme.backgroundColor }}
                  />
                </div>
                <strong className="block truncate text-xs font-semibold text-foreground">
                  {preset.label}
                </strong>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {preset.description}
                </span>
              </div>
              {active ? (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                  <Check className="size-3" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Custom Color Pickers */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <ColorInputField
          label="Primary button"
          name="primaryColor"
          onChange={(v) => updateColor("primaryColor", v)}
          value={theme.primaryColor}
        />
        <ColorInputField
          label="Primary hover"
          name="primaryHoverColor"
          onChange={(v) => updateColor("primaryHoverColor", v)}
          value={theme.primaryHoverColor}
        />
        <ColorInputField
          label="Accent highlight"
          name="accentColor"
          onChange={(v) => updateColor("accentColor", v)}
          value={theme.accentColor}
        />
        <ColorInputField
          label="Page background"
          name="backgroundColor"
          onChange={(v) => updateColor("backgroundColor", v)}
          value={theme.backgroundColor}
        />
        <ColorInputField
          label="Card surface"
          name="surfaceColor"
          onChange={(v) => updateColor("surfaceColor", v)}
          value={theme.surfaceColor}
        />
      </div>

      {/* Corner Radius & Default Mode */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-foreground">Corner radius style</span>
          <div className="grid grid-cols-3 gap-2">
            {RADIUS_OPTIONS.map((option) => (
              <button
                className={cn(
                  "flex items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold transition",
                  option.sampleClass,
                  theme.radius === option.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground hover:bg-secondary",
                )}
                key={option.id}
                onClick={() => setTheme((prev) => ({ ...prev, radius: option.id }))}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-foreground">Default visitor mode</span>
          <div className="grid grid-cols-2 gap-2">
            {(["light", "dark"] as const).map((mode) => (
              <button
                className={cn(
                  "rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition",
                  theme.defaultMode === mode
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground hover:bg-secondary",
                )}
                key={mode}
                onClick={() => setTheme((prev) => ({ ...prev, defaultMode: mode }))}
                type="button"
              >
                {mode === "light" ? "Light mode (Default)" : "Dark mode"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Instant Live Preview */}
      <div
        className="border border-border p-4 transition-all"
        style={{
          backgroundColor: theme.backgroundColor,
          borderRadius: previewRadius,
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border border-black/10 p-4 shadow-2xs"
          style={{
            backgroundColor: theme.surfaceColor,
            borderRadius: previewRadius,
          }}
        >
          <div className="space-y-1">
            <span
              className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
              style={{
                backgroundColor: theme.accentColor,
                borderRadius: "999px",
              }}
            >
              Live Theme Preview
            </span>
            <h4 className="text-sm font-bold text-zinc-900">
              Doctor-led Integrated Care
            </h4>
            <p className="text-xs text-zinc-600">
              Public buttons, highlights, card corners, and background reflect your saved theme.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-9 items-center px-4 text-xs font-semibold text-white"
              style={{
                backgroundColor: theme.primaryColor,
                borderRadius: previewRadius,
              }}
            >
              Book Appointment
            </span>
            <span
              className="inline-flex h-9 items-center border border-zinc-300 bg-white px-4 text-xs font-semibold text-zinc-800"
              style={{ borderRadius: previewRadius }}
            >
              Explore Shop
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
