"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  Activity,
  Award,
  Building2,
  CheckCircle2,
  Columns2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  ImagePlus,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Type,
  Upload,
  UserRound,
} from "lucide-react";
import {
  WebsiteCustomizerPreview,
  type CustomizerTabId,
} from "@/components/cms/website-customizer-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type {
  AboutIconKey,
  AuthHighlightItem,
  ConcernIconKey,
  HowItWorksIconKey,
  LocalizedCopy,
  SectionHeadingCopy,
  SiteContentConfig,
  SiteContentSectionKey,
} from "@/lib/cms/site-content";
import type { WebsiteBranding } from "@/lib/cms/types";
import { cn } from "@/lib/utils";

type MediaAssetOption = {
  id: string;
  name: string;
  url: string;
  altText: string;
};

type EditorTabId = CustomizerTabId;

type LangView = "both" | "en" | "bn";
type LayoutMode = "split" | "edit" | "preview";

const TABS: Array<{
  id: EditorTabId;
  label: string;
  sublabel: string;
  Icon: typeof Sparkles;
}> = [
  { id: "heroSlides", label: "Hero Carousel", sublabel: "3 banners & photos", Icon: Sparkles },
  { id: "quickSection", label: "4 Pillars & Finder", sublabel: "Service cards & images", Icon: LayoutGrid },
  { id: "concernsSection", label: "Clinical Focus", sublabel: "Health issue rows", Icon: Activity },
  { id: "sectionHeadings", label: "Section Headings", sublabel: "Dept, Shop, Dr, Course", Icon: Type },
  { id: "trustSection", label: "Trust Band & Stats", sublabel: "Dark band photo & numbers", Icon: ShieldCheck },
  { id: "howItWorksSection", label: "How It Works", sublabel: "5-step guide & bullets", Icon: Award },
  { id: "faqSection", label: "FAQ Manager", sublabel: "Add / remove questions", Icon: HelpCircle },
  { id: "closingAndFloating", label: "Closing CTA & Widget", sublabel: "Bottom banner & pill", Icon: MessageSquare },
  { id: "footerAndAuth", label: "Footer & Auth Screens", sublabel: "Social links & login copy", Icon: Globe },
  { id: "pageHeaders", label: "Inner Page Headers", sublabel: "Shop, Courses, Founder", Icon: FileText },
  { id: "aboutHolyLife", label: "About Holy Life", sublabel: "Mission, vision & story", Icon: Building2 },
  { id: "meetOurFounder", label: "Meet Our Founder", sublabel: "Founder bio, photo & pillars", Icon: UserRound },
  { id: "ourServices", label: "Our Services", sublabel: "Service cards & care flow", Icon: Stethoscope },
];

const ABOUT_ICON_OPTIONS: AboutIconKey[] = [
  "shield",
  "heart",
  "activity",
  "doctor",
  "users",
  "award",
  "sparkles",
  "stethoscope",
  "clipboard",
  "globe",
];

const CONCERN_ICON_OPTIONS: ConcernIconKey[] = [
  "activity",
  "heart",
  "scale",
  "brain",
  "dumbbell",
  "stethoscope",
  "apple",
  "leaf",
  "wind",
  "users",
  "accessibility",
];

const HOW_ICON_OPTIONS: HowItWorksIconKey[] = [
  "stethoscope",
  "calendar",
  "credit-card",
  "file-check",
  "dashboard",
  "shield",
];

const AUTH_ICON_OPTIONS: AuthHighlightItem["icon"][] = [
  "stethoscope",
  "file-text",
  "sparkles",
  "shield",
];

function BilingualField({
  label,
  value,
  langView,
  multiline = false,
  onChange,
  hint,
}: {
  label: string;
  value: LocalizedCopy;
  langView: LangView;
  multiline?: boolean;
  onChange: (next: LocalizedCopy) => void;
  hint?: string;
}) {
  const showEn = langView === "both" || langView === "en";
  const showBn = langView === "both" || langView === "bn";
  const gridCols = langView === "both" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1";

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </div>
      <div className={cn("grid gap-2.5", gridCols)}>
        {showEn ? (
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              English
            </span>
            {multiline ? (
              <Textarea
                className="min-h-[76px] text-sm"
                onChange={(e) => onChange({ ...value, en: e.target.value })}
                value={value.en}
              />
            ) : (
              <Input
                className="h-9 text-sm"
                onChange={(e) => onChange({ ...value, en: e.target.value })}
                value={value.en}
              />
            )}
          </div>
        ) : null}
        {showBn ? (
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              বাংলা
            </span>
            {multiline ? (
              <Textarea
                className="min-h-[76px] text-sm"
                onChange={(e) => onChange({ ...value, bn: e.target.value })}
                value={value.bn}
              />
            ) : (
              <Input
                className="h-9 text-sm"
                onChange={(e) => onChange({ ...value, bn: e.target.value })}
                value={value.bn}
              />
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ImageSlotEditor({
  label,
  value,
  defaultValue,
  mediaLibrary,
  onChange,
  onUploaded,
  onError,
}: {
  label: string;
  value: string;
  defaultValue: string;
  mediaLibrary: MediaAssetOption[];
  onChange: (url: string) => void;
  onUploaded: (asset: MediaAssetOption) => void;
  onError: (msg: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("label", label);
      const res = await fetch("/api/admin/website/customizer/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        name?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.url) {
        onError(json.error || "Image upload failed.");
        return;
      }
      onChange(json.url);
      onUploaded({
        id: json.url,
        name: json.name || label,
        url: json.url,
        altText: label,
      });
    } catch {
      onError("Network error while uploading image.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-xl border border-border bg-muted/25 p-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-lg border border-border bg-white dark:bg-slate-900">
          {value ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img alt={label} className="h-full w-full object-cover" src={value} />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground">
              <ImagePlus className="size-5 opacity-60" />
              <span>No image</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">{label}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
                ref={inputRef}
                type="file"
              />
              <Button
                className="!h-8 !px-3 !text-xs !font-semibold !text-foreground"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                size="sm"
                type="button"
                variant="outline"
              >
                {uploading ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 size-3.5" />
                )}
                {uploading ? "Uploading..." : "Upload image"}
              </Button>
              {value !== defaultValue ? (
                <Button
                  className="!h-8 !px-2.5 !text-xs !font-semibold !text-muted-foreground hover:!text-foreground"
                  onClick={() => onChange(defaultValue)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw className="mr-1 size-3" />
                  Reset
                </Button>
              ) : null}
            </div>
          </div>

          <Input
            className="h-8 font-mono text-xs"
            onChange={(e) => onChange(e.target.value)}
            placeholder="/home/example.jpg or https://..."
            value={value}
          />

          {mediaLibrary.length > 0 ? (
            <select
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
                e.currentTarget.value = "";
              }}
            >
              <option value="">Choose from Media Library ({mediaLibrary.length})...</option>
              {mediaLibrary.map((asset) => (
                <option key={asset.id} value={asset.url}>
                  {asset.name} — {asset.url.slice(0, 48)}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function HeadingEditorCard({
  title,
  value,
  langView,
  onChange,
}: {
  title: string;
  value: SectionHeadingCopy;
  langView: LangView;
  onChange: (next: SectionHeadingCopy) => void;
}) {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Badge variant="outline">Homepage section</Badge>
      </div>
      <BilingualField
        label="Eyebrow / Kicker"
        langView={langView}
        onChange={(kicker) => onChange({ ...value, kicker })}
        value={value.kicker}
      />
      <BilingualField
        label="Section Title"
        langView={langView}
        onChange={(t) => onChange({ ...value, title: t })}
        value={value.title}
      />
      <BilingualField
        label="Subtitle"
        langView={langView}
        multiline
        onChange={(subtitle) => onChange({ ...value, subtitle })}
        value={value.subtitle}
      />
      <BilingualField
        label="Action Link Label"
        langView={langView}
        onChange={(ctaLabel) => onChange({ ...value, ctaLabel })}
        value={value.ctaLabel}
      />
    </Card>
  );
}

export function WebsiteCustomizerWorkspace({
  initialContent,
  defaults,
  mediaLibrary: initialMedia,
  branding,
  initialTab,
}: {
  initialContent: SiteContentConfig;
  defaults: SiteContentConfig;
  mediaLibrary: MediaAssetOption[];
  branding: WebsiteBranding;
  initialTab?: EditorTabId;
}) {
  const [content, setContent] = useState<SiteContentConfig>(initialContent);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initialContent));
  const [mediaLibrary, setMediaLibrary] = useState<MediaAssetOption[]>(initialMedia);
  const [activeTab, setActiveTab] = useState<EditorTabId>(initialTab ?? "heroSlides");
  const [langView, setLangView] = useState<LangView>("both");
  const [previewLocale, setPreviewLocale] = useState<"en" | "bn">("en");
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("split");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const hasUnsavedChanges = JSON.stringify(content) !== savedSnapshot;
  const brandName = branding.name;

  function addMediaAsset(asset: MediaAssetOption) {
    setMediaLibrary((prev) =>
      prev.some((item) => item.url === asset.url) ? prev : [asset, ...prev],
    );
  }

  async function saveSection(section: SiteContentSectionKey, data: unknown) {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/website/customizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", section, data }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        content?: SiteContentConfig;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.content) {
        setToast({ type: "error", text: json.error || "Could not save changes." });
        return;
      }
      setContent(json.content);
      setSavedSnapshot(JSON.stringify(json.content));
      setToast({ type: "success", text: json.message || "Saved and published live." });
    } catch {
      setToast({ type: "error", text: "Network error while saving changes." });
    } finally {
      setSaving(false);
    }
  }

  async function saveMultipleSections(keys: SiteContentSectionKey[]) {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/website/customizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", data: content }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        content?: SiteContentConfig;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.content) {
        setToast({ type: "error", text: json.error || "Could not save changes." });
        return;
      }
      setContent(json.content);
      setSavedSnapshot(JSON.stringify(json.content));
      setToast({
        type: "success",
        text: `Saved ${keys.length} sections and published live.`,
      });
    } catch {
      setToast({ type: "error", text: "Network error while saving changes." });
    } finally {
      setSaving(false);
    }
  }

  async function resetCurrentTab() {
    const sections = sectionsForTab(activeTab);
    setResetting(true);
    setToast(null);
    try {
      let latest = content;
      for (const sec of sections) {
        const res = await fetch("/api/admin/website/customizer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset-section", section: sec }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          content?: SiteContentConfig;
          error?: string;
        };
        if (!res.ok || !json.ok || !json.content) {
          setToast({ type: "error", text: json.error || "Could not reset section." });
          return;
        }
        latest = json.content;
      }
      setContent(latest);
      setSavedSnapshot(JSON.stringify(latest));
      setToast({ type: "success", text: "Section restored to default texts and images." });
    } catch {
      setToast({ type: "error", text: "Network error while resetting section." });
    } finally {
      setResetting(false);
    }
  }

  function sectionsForTab(tab: EditorTabId): SiteContentSectionKey[] {
    switch (tab) {
      case "heroSlides":
        return ["heroSlides"];
      case "quickSection":
        return ["quickSection"];
      case "concernsSection":
        return ["concernsSection"];
      case "sectionHeadings":
        return ["specialtiesSection", "productsSection", "doctorsSection", "coursesSection"];
      case "trustSection":
        return ["trustSection"];
      case "howItWorksSection":
        return ["howItWorksSection"];
      case "faqSection":
        return ["faqSection"];
      case "closingAndFloating":
        return ["closingCta", "floatingConsult"];
      case "footerAndAuth":
        return ["footer", "authShell"];
      case "pageHeaders":
        return ["pageHeaders"];
      case "aboutHolyLife":
        return ["aboutHolyLife"];
      case "meetOurFounder":
        return ["meetOurFounder"];
      case "ourServices":
        return ["ourServices"];
    }
  }

  function handleSaveActiveTab() {
    const keys = sectionsForTab(activeTab);
    if (keys.length === 1) {
      const only = keys[0]!;
      void saveSection(only, content[only]);
    } else {
      void saveMultipleSections(keys);
    }
  }

  const activeMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0]!;

  return (
    <div className="space-y-4">
      {toast ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium",
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200",
          )}
          role="status"
        >
          <span className="flex items-center gap-2">
            {toast.type === "success" ? <CheckCircle2 className="size-4" /> : null}
            {toast.text}
          </span>
          <button
            className="!text-xs !font-semibold !text-current opacity-75 hover:opacity-100"
            onClick={() => setToast(null)}
            type="button"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Horizontal Section Tabs */}
      <Card className="p-2">
        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Website customizer sections">
          {TABS.map((tab) => {
            const IconComp = tab.Icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                className={cn(
                  "inline-flex !h-8 cursor-pointer items-center gap-1.5 rounded-lg border !px-2.5 !text-xs !font-semibold whitespace-nowrap transition",
                  isActive
                    ? "border-[#0C2E28] bg-[#0C2E28] !text-white shadow-xs"
                    : "border-transparent bg-transparent !text-slate-600 hover:bg-slate-100 hover:!text-slate-900 dark:!text-slate-300 dark:hover:bg-slate-800 dark:hover:!text-white",
                )}
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={isActive ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                type="button"
              >
                <IconComp
                  className={cn(
                    "size-3.5 shrink-0",
                    isActive ? "!text-teal-300" : "!text-slate-400 dark:!text-slate-500",
                  )}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </Card>

      {/* Sticky Action Bar */}
      <Card className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 border-border bg-card/95 p-3.5 backdrop-blur-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-semibold text-foreground">{activeMeta.label}</h2>
            <Badge className="hidden sm:inline-flex" variant="outline">
              {brandName}
            </Badge>
            {hasUnsavedChanges ? (
              <Badge
                className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                variant="outline"
              >
                Unsaved edits
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Edit on the left and watch the live preview update instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layout Mode Switcher */}
          <div className="inline-flex h-8 items-center rounded-lg border border-border bg-muted/60 p-0.5">
            {(
              [
                { id: "split", label: "Split", Icon: Columns2 },
                { id: "edit", label: "Edit", Icon: Pencil },
                { id: "preview", label: "Preview", Icon: Eye },
              ] as const
            ).map((opt) => {
              const ModeIcon = opt.Icon;
              const isSelected = layoutMode === opt.id;
              return (
                <button
                  className={cn(
                    "inline-flex !h-7 cursor-pointer items-center gap-1 rounded-md !px-2.5 !text-xs !font-semibold whitespace-nowrap transition",
                    isSelected
                      ? "bg-background !text-foreground shadow-xs"
                      : "!text-muted-foreground hover:!text-foreground",
                  )}
                  key={opt.id}
                  onClick={() => setLayoutMode(opt.id)}
                  type="button"
                >
                  <ModeIcon className="size-3 shrink-0" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex h-8 items-center rounded-lg border border-border bg-muted/60 p-0.5">
            {(
              [
                { id: "both", label: "EN + BN" },
                { id: "en", label: "EN" },
                { id: "bn", label: "বাংলা" },
              ] as const
            ).map((opt) => {
              const isSelected = langView === opt.id;
              return (
                <button
                  className={cn(
                    "inline-flex !h-7 cursor-pointer items-center rounded-md !px-2.5 !text-xs !font-semibold whitespace-nowrap transition",
                    isSelected
                      ? "bg-background !text-foreground shadow-xs"
                      : "!text-muted-foreground hover:!text-foreground",
                  )}
                  key={opt.id}
                  onClick={() => {
                    setLangView(opt.id);
                    if (opt.id === "en" || opt.id === "bn") setPreviewLocale(opt.id);
                  }}
                  type="button"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button
            className="!h-8 rounded-lg border border-border bg-background !px-3 !text-xs !font-semibold !text-foreground hover:bg-muted"
            disabled={resetting || saving}
            onClick={resetCurrentTab}
            size="sm"
            type="button"
            variant="outline"
          >
            {resetting ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <RotateCcw className="mr-1.5 size-3.5" />
            )}
            Reset
          </Button>

          <Button
            className="!h-8 rounded-lg bg-[#0C2E28] !px-3.5 !text-xs !font-semibold !text-white hover:bg-[#13423A]"
            disabled={saving || resetting}
            onClick={handleSaveActiveTab}
            size="sm"
            style={{ color: "#ffffff", backgroundColor: "#0C2E28" }}
            type="button"
          >
            {saving ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Save className="mr-1.5 size-3.5" />
            )}
            {saving ? "Saving..." : "Save Changes"}
          </Button>

          <Link
            className="inline-flex !h-8 items-center gap-1 rounded-lg border border-border bg-background !px-3 !text-xs !font-semibold !text-foreground whitespace-nowrap transition hover:bg-muted"
            href={
              activeTab === "aboutHolyLife"
                ? "/about"
                : activeTab === "meetOurFounder"
                  ? "/about-dr-kawsar-ahmed"
                  : activeTab === "ourServices"
                    ? "/services"
                    : "/"
            }
            target="_blank"
          >
            Live
            <ExternalLink className="size-3" />
          </Link>
        </div>
      </Card>

      <div
        className={cn(
          "grid items-start gap-5",
          layoutMode === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1",
        )}
      >
        {/* Live Preview Column (shown right on xl split, top on smaller screens, or full-width in preview mode) */}
        {layoutMode !== "edit" ? (
          <div
            className={cn(
              layoutMode === "split" ? "order-1 xl:order-2 xl:sticky xl:top-36" : "order-1",
            )}
          >
            <WebsiteCustomizerPreview
              activeTab={activeTab}
              branding={branding}
              content={content}
              hasUnsavedChanges={hasUnsavedChanges}
              onPreviewLocaleChange={setPreviewLocale}
              onViewportChange={setPreviewViewport}
              previewLocale={previewLocale}
              viewport={previewViewport}
            />
          </div>
        ) : null}

        {/* Editor Column */}
        <div
          className={cn(
            "min-w-0 space-y-5",
            layoutMode === "edit"
              ? "block"
              : layoutMode === "preview"
                ? "hidden"
                : "order-2 xl:order-1",
          )}
        >

          {/* 1. Hero Carousel */}
          {activeTab === "heroSlides" ? (
            <div className="space-y-5">
              {content.heroSlides.map((slide, sIdx) => (
                <Card className="space-y-4 p-5" key={slide.num}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0C2E28] font-mono text-[11px] font-bold text-white">
                        {slide.num}
                      </span>
                      <h3 className="text-sm font-semibold text-foreground">
                        Hero Slide {slide.num} — {slide.tabLabel.en}
                      </h3>
                    </div>
                    <Badge variant="outline">Banner {slide.num}</Badge>
                  </div>

                  <ImageSlotEditor
                    defaultValue={defaults.heroSlides[sIdx]?.image ?? "/home-hero-clinic.jpg"}
                    label={`Hero Slide ${slide.num} Banner Photo`}
                    mediaLibrary={mediaLibrary}
                    onChange={(image) => {
                      const next = [...content.heroSlides];
                      next[sIdx] = { ...slide, image };
                      setContent({ ...content, heroSlides: next });
                    }}
                    onError={(text) => setToast({ type: "error", text })}
                    onUploaded={addMediaAsset}
                    value={slide.image}
                  />

                  <div className="grid grid-cols-1 gap-4">
                    <BilingualField
                      label="Tab Switcher Label"
                      langView={langView}
                      onChange={(tabLabel) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, tabLabel };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.tabLabel}
                    />
                    <BilingualField
                      label="Top Eyebrow / Kicker"
                      langView={langView}
                      onChange={(kicker) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, kicker };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.kicker}
                    />
                    <BilingualField
                      label="Main Headline"
                      langView={langView}
                      onChange={(heading) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, heading };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.heading}
                    />
                    <BilingualField
                      label="Description / Lead"
                      langView={langView}
                      multiline
                      onChange={(lead) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, lead };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.lead}
                    />
                    <BilingualField
                      label="Photo Caption"
                      langView={langView}
                      onChange={(caption) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, caption };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.caption}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold">Primary Button Link</span>
                        <Input
                          className="h-9 font-mono text-xs"
                          onChange={(e) => {
                            const next = [...content.heroSlides];
                            next[sIdx] = { ...slide, primaryLink: e.target.value };
                            setContent({ ...content, heroSlides: next });
                          }}
                          value={slide.primaryLink}
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-semibold">Secondary Button Link</span>
                        <Input
                          className="h-9 font-mono text-xs"
                          onChange={(e) => {
                            const next = [...content.heroSlides];
                            next[sIdx] = { ...slide, secondaryLink: e.target.value };
                            setContent({ ...content, heroSlides: next });
                          }}
                          value={slide.secondaryLink}
                        />
                      </div>
                    </div>
                    <BilingualField
                      label="Primary Button Text"
                      langView={langView}
                      onChange={(primaryText) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, primaryText };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.primaryText}
                    />
                    <BilingualField
                      label="Secondary Button Text"
                      langView={langView}
                      onChange={(secondaryText) => {
                        const next = [...content.heroSlides];
                        next[sIdx] = { ...slide, secondaryText };
                        setContent({ ...content, heroSlides: next });
                      }}
                      value={slide.secondaryText}
                    />
                    <Separator />
                    <div className="space-y-3">
                      <span className="text-xs font-semibold text-foreground">
                        3 Proof Strip Items below CTA
                      </span>
                      {slide.facts.map((fact, fIdx) => (
                        <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2" key={fIdx}>
                          <BilingualField
                            label={`Fact #${fIdx + 1} Title`}
                            langView={langView}
                            onChange={(title) => {
                              const nextFacts = [...slide.facts];
                              nextFacts[fIdx] = { ...fact, title };
                              const next = [...content.heroSlides];
                              next[sIdx] = { ...slide, facts: nextFacts };
                              setContent({ ...content, heroSlides: next });
                            }}
                            value={fact.title}
                          />
                          <BilingualField
                            label={`Fact #${fIdx + 1} Subtitle`}
                            langView={langView}
                            onChange={(desc) => {
                              const nextFacts = [...slide.facts];
                              nextFacts[fIdx] = { ...fact, desc };
                              const next = [...content.heroSlides];
                              next[sIdx] = { ...slide, facts: nextFacts };
                              setContent({ ...content, heroSlides: next });
                            }}
                            value={fact.desc}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : null}

          {/* 2. Quick Pillars & Finder */}
          {activeTab === "quickSection" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Section Header & Appointment Finder Bar</h3>
                <BilingualField
                  label="Eyebrow / Kicker"
                  langView={langView}
                  onChange={(kicker) =>
                    setContent({ ...content, quickSection: { ...content.quickSection, kicker } })
                  }
                  value={content.quickSection.kicker}
                />
                <BilingualField
                  label="Section Title"
                  langView={langView}
                  onChange={(title) =>
                    setContent({ ...content, quickSection: { ...content.quickSection, title } })
                  }
                  value={content.quickSection.title}
                />
                <BilingualField
                  label="Certificate Verify Link Label"
                  langView={langView}
                  onChange={(certificateLinkLabel) =>
                    setContent({
                      ...content,
                      quickSection: { ...content.quickSection, certificateLinkLabel },
                    })
                  }
                  value={content.quickSection.certificateLinkLabel}
                />
                <BilingualField
                  label="Finder Search Button Label"
                  langView={langView}
                  onChange={(finderButtonLabel) =>
                    setContent({
                      ...content,
                      quickSection: { ...content.quickSection, finderButtonLabel },
                    })
                  }
                  value={content.quickSection.finderButtonLabel}
                />
              </Card>

              {content.quickSection.tiles.map((tile, idx) => (
                <Card className="space-y-4 p-5" key={tile.num}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Pillar Card {tile.num} — {tile.title.en}
                    </h3>
                    <span className="font-mono text-xs text-muted-foreground">{tile.href}</span>
                  </div>
                  <ImageSlotEditor
                    defaultValue={defaults.quickSection.tiles[idx]?.image ?? "/home/service-doctor.jpg"}
                    label={`Pillar ${tile.num} Photo`}
                    mediaLibrary={mediaLibrary}
                    onChange={(image) => {
                      const tiles = [...content.quickSection.tiles];
                      tiles[idx] = { ...tile, image };
                      setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                    }}
                    onError={(text) => setToast({ type: "error", text })}
                    onUploaded={addMediaAsset}
                    value={tile.image}
                  />
                  <BilingualField
                    label="Card Title"
                    langView={langView}
                    onChange={(title) => {
                      const tiles = [...content.quickSection.tiles];
                      tiles[idx] = { ...tile, title };
                      setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                    }}
                    value={tile.title}
                  />
                  <BilingualField
                    label="Subtitle / Meta"
                    langView={langView}
                    onChange={(meta) => {
                      const tiles = [...content.quickSection.tiles];
                      tiles[idx] = { ...tile, meta };
                      setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                    }}
                    value={tile.meta}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold">Card Link URL</span>
                      <Input
                        className="h-9 font-mono text-xs"
                        onChange={(e) => {
                          const tiles = [...content.quickSection.tiles];
                          tiles[idx] = { ...tile, href: e.target.value };
                          setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                        }}
                        value={tile.href}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-semibold">Image Focus (CSS object-position)</span>
                      <Input
                        className="h-9 font-mono text-xs"
                        onChange={(e) => {
                          const tiles = [...content.quickSection.tiles];
                          tiles[idx] = { ...tile, objectPosition: e.target.value };
                          setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                        }}
                        value={tile.objectPosition}
                      />
                    </div>
                  </div>
                  <BilingualField
                    label="CTA Label"
                    langView={langView}
                    onChange={(cta) => {
                      const tiles = [...content.quickSection.tiles];
                      tiles[idx] = { ...tile, cta };
                      setContent({ ...content, quickSection: { ...content.quickSection, tiles } });
                    }}
                    value={tile.cta}
                  />
                </Card>
              ))}
            </div>
          ) : null}

          {/* 3. Clinical Focus */}
          {activeTab === "concernsSection" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Clinical Focus Header</h3>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(kicker) =>
                    setContent({
                      ...content,
                      concernsSection: { ...content.concernsSection, kicker },
                    })
                  }
                  value={content.concernsSection.kicker}
                />
                <BilingualField
                  label="Heading"
                  langView={langView}
                  onChange={(title) =>
                    setContent({
                      ...content,
                      concernsSection: { ...content.concernsSection, title },
                    })
                  }
                  value={content.concernsSection.title}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(description) =>
                    setContent({
                      ...content,
                      concernsSection: { ...content.concernsSection, description },
                    })
                  }
                  value={content.concernsSection.description}
                />
                <BilingualField
                  label="CTA Link Label"
                  langView={langView}
                  onChange={(ctaLabel) =>
                    setContent({
                      ...content,
                      concernsSection: { ...content.concernsSection, ctaLabel },
                    })
                  }
                  value={content.concernsSection.ctaLabel}
                />
              </Card>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Focus Rows ({content.concernsSection.items.length})
                  </h3>
                  <Button
                    className="!h-8 !px-3 !text-xs !font-semibold !text-foreground"
                    onClick={() => {
                      const nextNum = String(content.concernsSection.items.length + 1).padStart(2, "0");
                      setContent({
                        ...content,
                        concernsSection: {
                          ...content.concernsSection,
                          items: [
                            ...content.concernsSection.items,
                            {
                              num: nextNum,
                              key: `focus-${Date.now()}`,
                              icon: "stethoscope",
                              title: { en: "New Health Focus", bn: "নতুন স্বাস্থ্য সেবা" },
                              hint: { en: "Short clinical description", bn: "সংক্ষিপ্ত বিবরণ" },
                              href: "/appointment",
                            },
                          ],
                        },
                      });
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1.5 size-3.5" />
                    Add item
                  </Button>
                </div>

                {content.concernsSection.items.map((item, idx) => (
                  <Card className="space-y-3 p-4" key={item.key}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-muted-foreground">
                        Row {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          onChange={(e) => {
                            const items = [...content.concernsSection.items];
                            items[idx] = { ...item, icon: e.target.value as ConcernIconKey };
                            setContent({
                              ...content,
                              concernsSection: { ...content.concernsSection, items },
                            });
                          }}
                          value={item.icon}
                        >
                          {CONCERN_ICON_OPTIONS.map((ic) => (
                            <option key={ic} value={ic}>
                              icon: {ic}
                            </option>
                          ))}
                        </select>
                        {content.concernsSection.items.length > 1 ? (
                          <Button
                            className="!h-8 !w-8 !p-0 !text-rose-600 hover:!bg-rose-50 hover:!text-rose-700"
                            onClick={() => {
                              const items = content.concernsSection.items.filter((_, i) => i !== idx);
                              setContent({
                                ...content,
                                concernsSection: { ...content.concernsSection, items },
                              });
                            }}
                            size="sm"
                            type="button"
                            variant="ghost"
                          >
                            <Trash2 className="size-3.5 !text-rose-600" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <BilingualField
                      label="Title"
                      langView={langView}
                      onChange={(title) => {
                        const items = [...content.concernsSection.items];
                        items[idx] = { ...item, title };
                        setContent({
                          ...content,
                          concernsSection: { ...content.concernsSection, items },
                        });
                      }}
                      value={item.title}
                    />
                    <BilingualField
                      label="Hint / Short Description"
                      langView={langView}
                      onChange={(hint) => {
                        const items = [...content.concernsSection.items];
                        items[idx] = { ...item, hint };
                        setContent({
                          ...content,
                          concernsSection: { ...content.concernsSection, items },
                        });
                      }}
                      value={item.hint}
                    />
                    <div className="space-y-1">
                      <span className="text-xs font-semibold">Link URL</span>
                      <Input
                        className="h-8 font-mono text-xs"
                        onChange={(e) => {
                          const items = [...content.concernsSection.items];
                          items[idx] = { ...item, href: e.target.value };
                          setContent({
                            ...content,
                            concernsSection: { ...content.concernsSection, items },
                          });
                        }}
                        value={item.href}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ) : null}

          {/* 4. Section Headings */}
          {activeTab === "sectionHeadings" ? (
            <div className="space-y-5">
              <HeadingEditorCard
                langView={langView}
                onChange={(specialtiesSection) => setContent({ ...content, specialtiesSection })}
                title="Departments / Specialties Matrix"
                value={content.specialtiesSection}
              />
              <HeadingEditorCard
                langView={langView}
                onChange={(productsSection) => setContent({ ...content, productsSection })}
                title="Trending Healthy Products Shelf"
                value={content.productsSection}
              />
              <HeadingEditorCard
                langView={langView}
                onChange={(doctorsSection) => setContent({ ...content, doctorsSection })}
                title="Experienced Specialists Roster"
                value={content.doctorsSection}
              />
              <HeadingEditorCard
                langView={langView}
                onChange={(coursesSection) => setContent({ ...content, coursesSection })}
                title="Health & Wellness Courses Shelf"
                value={content.coursesSection}
              />
            </div>
          ) : null}

          {/* 5. Trust Band */}
          {activeTab === "trustSection" ? (
            <Card className="space-y-5 p-5">
              <ImageSlotEditor
                defaultValue={defaults.trustSection.image}
                label="Trust Band Photo (Dark Forest-Pine Section)"
                mediaLibrary={mediaLibrary}
                onChange={(image) =>
                  setContent({ ...content, trustSection: { ...content.trustSection, image } })
                }
                onError={(text) => setToast({ type: "error", text })}
                onUploaded={addMediaAsset}
                value={content.trustSection.image}
              />
              <BilingualField
                label="Eyebrow / Kicker"
                langView={langView}
                onChange={(kicker) =>
                  setContent({ ...content, trustSection: { ...content.trustSection, kicker } })
                }
                value={content.trustSection.kicker}
              />
              <BilingualField
                label="Title"
                langView={langView}
                onChange={(title) =>
                  setContent({ ...content, trustSection: { ...content.trustSection, title } })
                }
                value={content.trustSection.title}
              />
              <BilingualField
                label="Description"
                langView={langView}
                multiline
                onChange={(description) =>
                  setContent({
                    ...content,
                    trustSection: { ...content.trustSection, description },
                  })
                }
                value={content.trustSection.description}
              />
              <BilingualField
                label="Photo Caption"
                langView={langView}
                onChange={(imageCaption) =>
                  setContent({
                    ...content,
                    trustSection: { ...content.trustSection, imageCaption },
                  })
                }
                value={content.trustSection.imageCaption}
              />
              <Separator />
              <div className="space-y-3">
                <span className="text-xs font-semibold">
                  4 Trust Stats (Leave value blank to use live database count)
                </span>
                {content.trustSection.stats.map((stat, idx) => (
                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-[140px_minmax(0,1fr)]" key={idx}>
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold">Value override</span>
                      <Input
                        className="h-9 font-mono text-xs"
                        onChange={(e) => {
                          const stats = [...content.trustSection.stats];
                          stats[idx] = { ...stat, valueOverride: e.target.value };
                          setContent({
                            ...content,
                            trustSection: { ...content.trustSection, stats },
                          });
                        }}
                        placeholder="Auto live count"
                        value={stat.valueOverride}
                      />
                    </div>
                    <BilingualField
                      label={`Stat #${idx + 1} Label`}
                      langView={langView}
                      onChange={(label) => {
                        const stats = [...content.trustSection.stats];
                        stats[idx] = { ...stat, label };
                        setContent({
                          ...content,
                          trustSection: { ...content.trustSection, stats },
                        });
                      }}
                      value={stat.label}
                    />
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {/* 6. How It Works */}
          {activeTab === "howItWorksSection" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">How It Works Header</h3>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(kicker) =>
                    setContent({
                      ...content,
                      howItWorksSection: { ...content.howItWorksSection, kicker },
                    })
                  }
                  value={content.howItWorksSection.kicker}
                />
                <BilingualField
                  label="Heading"
                  langView={langView}
                  onChange={(title) =>
                    setContent({
                      ...content,
                      howItWorksSection: { ...content.howItWorksSection, title },
                    })
                  }
                  value={content.howItWorksSection.title}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(description) =>
                    setContent({
                      ...content,
                      howItWorksSection: { ...content.howItWorksSection, description },
                    })
                  }
                  value={content.howItWorksSection.description}
                />
                <BilingualField
                  label="Security Note"
                  langView={langView}
                  onChange={(securityNote) =>
                    setContent({
                      ...content,
                      howItWorksSection: { ...content.howItWorksSection, securityNote },
                    })
                  }
                  value={content.howItWorksSection.securityNote}
                />
              </Card>

              {content.howItWorksSection.steps.map((step, sIdx) => (
                <Card className="space-y-3 p-5" key={step.num}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Step {step.num} — {step.title.en}
                    </h3>
                    <select
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      onChange={(e) => {
                        const steps = [...content.howItWorksSection.steps];
                        steps[sIdx] = { ...step, icon: e.target.value as HowItWorksIconKey };
                        setContent({
                          ...content,
                          howItWorksSection: { ...content.howItWorksSection, steps },
                        });
                      }}
                      value={step.icon}
                    >
                      {HOW_ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>
                          icon: {ic}
                        </option>
                      ))}
                    </select>
                  </div>
                  <BilingualField
                    label="Step Title"
                    langView={langView}
                    onChange={(title) => {
                      const steps = [...content.howItWorksSection.steps];
                      steps[sIdx] = { ...step, title };
                      setContent({
                        ...content,
                        howItWorksSection: { ...content.howItWorksSection, steps },
                      });
                    }}
                    value={step.title}
                  />
                  <BilingualField
                    label="Step Description"
                    langView={langView}
                    multiline
                    onChange={(body) => {
                      const steps = [...content.howItWorksSection.steps];
                      steps[sIdx] = { ...step, body };
                      setContent({
                        ...content,
                        howItWorksSection: { ...content.howItWorksSection, steps },
                      });
                    }}
                    value={step.body}
                  />
                  <BilingualField
                    label="Preview Card Title"
                    langView={langView}
                    onChange={(previewTitle) => {
                      const steps = [...content.howItWorksSection.steps];
                      steps[sIdx] = { ...step, previewTitle };
                      setContent({
                        ...content,
                        howItWorksSection: { ...content.howItWorksSection, steps },
                      });
                    }}
                    value={step.previewTitle}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold">CTA Link URL</span>
                      <Input
                        className="h-9 font-mono text-xs"
                        onChange={(e) => {
                          const steps = [...content.howItWorksSection.steps];
                          steps[sIdx] = { ...step, previewHref: e.target.value };
                          setContent({
                            ...content,
                            howItWorksSection: { ...content.howItWorksSection, steps },
                          });
                        }}
                        value={step.previewHref}
                      />
                    </div>
                  </div>
                  <BilingualField
                    label="Preview CTA Label"
                    langView={langView}
                    onChange={(previewCta) => {
                      const steps = [...content.howItWorksSection.steps];
                      steps[sIdx] = { ...step, previewCta };
                      setContent({
                        ...content,
                        howItWorksSection: { ...content.howItWorksSection, steps },
                      });
                    }}
                    value={step.previewCta}
                  />
                  <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                    <span className="text-xs font-semibold">Bullet Points</span>
                    {step.items.map((bullet, bIdx) => (
                      <BilingualField
                        key={bIdx}
                        label={`Bullet #${bIdx + 1}`}
                        langView={langView}
                        onChange={(nextBullet) => {
                          const nextItems = [...step.items];
                          nextItems[bIdx] = nextBullet;
                          const steps = [...content.howItWorksSection.steps];
                          steps[sIdx] = { ...step, items: nextItems };
                          setContent({
                            ...content,
                            howItWorksSection: { ...content.howItWorksSection, steps },
                          });
                        }}
                        value={bullet}
                      />
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          ) : null}

          {/* 7. FAQ Manager */}
          {activeTab === "faqSection" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">FAQ Header</h3>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(kicker) =>
                    setContent({ ...content, faqSection: { ...content.faqSection, kicker } })
                  }
                  value={content.faqSection.kicker}
                />
                <BilingualField
                  label="Heading"
                  langView={langView}
                  onChange={(title) =>
                    setContent({ ...content, faqSection: { ...content.faqSection, title } })
                  }
                  value={content.faqSection.title}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(description) =>
                    setContent({ ...content, faqSection: { ...content.faqSection, description } })
                  }
                  value={content.faqSection.description}
                />
              </Card>

              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  FAQ Items ({content.faqSection.items.length})
                </h3>
                <Button
                  className="!h-8 !px-3 !text-xs !font-semibold !text-foreground"
                  onClick={() =>
                    setContent({
                      ...content,
                      faqSection: {
                        ...content.faqSection,
                        items: [
                          ...content.faqSection.items,
                          {
                            question: { en: "New Question?", bn: "নতুন প্রশ্ন?" },
                            answer: { en: "Write a clear answer.", bn: "স্পষ্ট উত্তর লিখুন।" },
                          },
                        ],
                      },
                    })
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Add FAQ
                </Button>
              </div>

              {content.faqSection.items.map((faq, idx) => (
                <Card className="space-y-3 p-4" key={idx}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      FAQ #{idx + 1}
                    </span>
                    {content.faqSection.items.length > 1 ? (
                      <Button
                        className="!h-8 !w-8 !p-0 !text-rose-600 hover:!bg-rose-50 hover:!text-rose-700"
                        onClick={() => {
                          const items = content.faqSection.items.filter((_, i) => i !== idx);
                          setContent({ ...content, faqSection: { ...content.faqSection, items } });
                        }}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="size-3.5 !text-rose-600" />
                      </Button>
                    ) : null}
                  </div>
                  <BilingualField
                    label="Question"
                    langView={langView}
                    onChange={(question) => {
                      const items = [...content.faqSection.items];
                      items[idx] = { ...faq, question };
                      setContent({ ...content, faqSection: { ...content.faqSection, items } });
                    }}
                    value={faq.question}
                  />
                  <BilingualField
                    label="Answer"
                    langView={langView}
                    multiline
                    onChange={(answer) => {
                      const items = [...content.faqSection.items];
                      items[idx] = { ...faq, answer };
                      setContent({ ...content, faqSection: { ...content.faqSection, items } });
                    }}
                    value={faq.answer}
                  />
                </Card>
              ))}
            </div>
          ) : null}

          {/* 8. Closing CTA & Floating Consult Widget */}
          {activeTab === "closingAndFloating" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Homepage Closing CTA Banner</h3>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(kicker) =>
                    setContent({ ...content, closingCta: { ...content.closingCta, kicker } })
                  }
                  value={content.closingCta.kicker}
                />
                <BilingualField
                  label="Heading"
                  langView={langView}
                  onChange={(title) =>
                    setContent({ ...content, closingCta: { ...content.closingCta, title } })
                  }
                  value={content.closingCta.title}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(description) =>
                    setContent({ ...content, closingCta: { ...content.closingCta, description } })
                  }
                  value={content.closingCta.description}
                />
                <BilingualField
                  label="Primary Button Text"
                  langView={langView}
                  onChange={(primaryLabel) =>
                    setContent({ ...content, closingCta: { ...content.closingCta, primaryLabel } })
                  }
                  value={content.closingCta.primaryLabel}
                />
                <div className="space-y-1">
                  <span className="text-xs font-semibold">Primary Button Link</span>
                  <Input
                    className="h-9 font-mono text-xs"
                    onChange={(e) =>
                      setContent({
                        ...content,
                        closingCta: { ...content.closingCta, primaryHref: e.target.value },
                      })
                    }
                    value={content.closingCta.primaryHref}
                  />
                </div>
                <BilingualField
                  label="Secondary Button (Guest)"
                  langView={langView}
                  onChange={(secondaryGuestLabel) =>
                    setContent({
                      ...content,
                      closingCta: { ...content.closingCta, secondaryGuestLabel },
                    })
                  }
                  value={content.closingCta.secondaryGuestLabel}
                />
                <BilingualField
                  label="Secondary Button (Signed-in)"
                  langView={langView}
                  onChange={(secondaryMemberLabel) =>
                    setContent({
                      ...content,
                      closingCta: { ...content.closingCta, secondaryMemberLabel },
                    })
                  }
                  value={content.closingCta.secondaryMemberLabel}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Floating Consult Widget (Bottom-right)</h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      checked={content.floatingConsult.enabled}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          floatingConsult: {
                            ...content.floatingConsult,
                            enabled: e.target.checked,
                          },
                        })
                      }
                      type="checkbox"
                    />
                    Show widget
                  </label>
                </div>
                <ImageSlotEditor
                  defaultValue={defaults.floatingConsult.image}
                  label="Floating Widget Thumbnail"
                  mediaLibrary={mediaLibrary}
                  onChange={(image) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, image },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.floatingConsult.image}
                />
                <BilingualField
                  label="Collapsed Pill Label"
                  langView={langView}
                  onChange={(pillLabel) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, pillLabel },
                    })
                  }
                  value={content.floatingConsult.pillLabel}
                />
                <BilingualField
                  label="Expanded Header Label"
                  langView={langView}
                  onChange={(headerLabel) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, headerLabel },
                    })
                  }
                  value={content.floatingConsult.headerLabel}
                />
                <BilingualField
                  label="Widget Title"
                  langView={langView}
                  onChange={(title) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, title },
                    })
                  }
                  value={content.floatingConsult.title}
                />
                <BilingualField
                  label="Widget Subtitle"
                  langView={langView}
                  onChange={(subtitle) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, subtitle },
                    })
                  }
                  value={content.floatingConsult.subtitle}
                />
                <BilingualField
                  label="CTA Button Label"
                  langView={langView}
                  onChange={(ctaLabel) =>
                    setContent({
                      ...content,
                      floatingConsult: { ...content.floatingConsult, ctaLabel },
                    })
                  }
                  value={content.floatingConsult.ctaLabel}
                />
              </Card>
            </div>
          ) : null}

          {/* 9. Footer & Auth Screens */}
          {activeTab === "footerAndAuth" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Global Footer Copy & Social Links</h3>
                <BilingualField
                  label="Footer Brand Summary"
                  langView={langView}
                  multiline
                  onChange={(brandDescription) =>
                    setContent({
                      ...content,
                      footer: { ...content.footer, brandDescription },
                    })
                  }
                  value={content.footer.brandDescription}
                />
                <div className="space-y-1">
                  <span className="text-xs font-semibold">Custom Copyright Line (optional)</span>
                  <Input
                    className="h-9 text-sm"
                    onChange={(e) =>
                      setContent({
                        ...content,
                        footer: { ...content.footer, copyrightOverride: e.target.value },
                      })
                    }
                    placeholder="Leave blank for automatic © Year Brand. All rights reserved."
                    value={content.footer.copyrightOverride}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["facebookUrl", "Facebook URL"],
                      ["youtubeUrl", "YouTube URL"],
                      ["instagramUrl", "Instagram URL"],
                      ["linkedinUrl", "LinkedIn URL"],
                    ] as const
                  ).map(([key, label]) => (
                    <div className="space-y-1" key={key}>
                      <span className="text-xs font-semibold">{label}</span>
                      <Input
                        className="h-9 font-mono text-xs"
                        onChange={(e) =>
                          setContent({
                            ...content,
                            footer: { ...content.footer, [key]: e.target.value },
                          })
                        }
                        placeholder="https://..."
                        value={content.footer[key]}
                      />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Login & Register Side Panel</h3>
                <BilingualField
                  label="Top Badge"
                  langView={langView}
                  onChange={(badge) =>
                    setContent({ ...content, authShell: { ...content.authShell, badge } })
                  }
                  value={content.authShell.badge}
                />
                <BilingualField
                  label="Brand Headline"
                  langView={langView}
                  onChange={(headline) =>
                    setContent({ ...content, authShell: { ...content.authShell, headline } })
                  }
                  value={content.authShell.headline}
                />
                <BilingualField
                  label="Bottom Tagline"
                  langView={langView}
                  onChange={(footerTagline) =>
                    setContent({
                      ...content,
                      authShell: { ...content.authShell, footerTagline },
                    })
                  }
                  value={content.authShell.footerTagline}
                />
                <Separator />
                {content.authShell.highlights.map((hl, idx) => (
                  <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3" key={idx}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Highlight #{idx + 1}</span>
                      <select
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                        onChange={(e) => {
                          const highlights = [...content.authShell.highlights];
                          highlights[idx] = {
                            ...hl,
                            icon: e.target.value as AuthHighlightItem["icon"],
                          };
                          setContent({
                            ...content,
                            authShell: { ...content.authShell, highlights },
                          });
                        }}
                        value={hl.icon}
                      >
                        {AUTH_ICON_OPTIONS.map((ic) => (
                          <option key={ic} value={ic}>
                            icon: {ic}
                          </option>
                        ))}
                      </select>
                    </div>
                    <BilingualField
                      label="Title"
                      langView={langView}
                      onChange={(title) => {
                        const highlights = [...content.authShell.highlights];
                        highlights[idx] = { ...hl, title };
                        setContent({
                          ...content,
                          authShell: { ...content.authShell, highlights },
                        });
                      }}
                      value={hl.title}
                    />
                    <BilingualField
                      label="Subtitle"
                      langView={langView}
                      onChange={(subtitle) => {
                        const highlights = [...content.authShell.highlights];
                        highlights[idx] = { ...hl, subtitle };
                        setContent({
                          ...content,
                          authShell: { ...content.authShell, highlights },
                        });
                      }}
                      value={hl.subtitle}
                    />
                  </div>
                ))}
              </Card>
            </div>
          ) : null}

          {/* 10. Inner Page Headers & Founder */}
          {activeTab === "pageHeaders" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Catalog & Directory Titles</h3>
                <BilingualField
                  label="Shop Page Title (/shop)"
                  langView={langView}
                  onChange={(shopTitle) =>
                    setContent({ ...content, pageHeaders: { ...content.pageHeaders, shopTitle } })
                  }
                  value={content.pageHeaders.shopTitle}
                />
                <BilingualField
                  label="Courses Page Title (/courses)"
                  langView={langView}
                  onChange={(coursesTitle) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, coursesTitle },
                    })
                  }
                  value={content.pageHeaders.coursesTitle}
                />
                <BilingualField
                  label="Doctors Directory Title (/our-expertise)"
                  langView={langView}
                  onChange={(doctorsTitle) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, doctorsTitle },
                    })
                  }
                  value={content.pageHeaders.doctorsTitle}
                />
                <BilingualField
                  label="Appointment Eyebrow (/appointment)"
                  langView={langView}
                  onChange={(appointmentEyebrow) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, appointmentEyebrow },
                    })
                  }
                  value={content.pageHeaders.appointmentEyebrow}
                />
                <BilingualField
                  label="Appointment Title (/appointment)"
                  langView={langView}
                  onChange={(appointmentTitle) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, appointmentTitle },
                    })
                  }
                  value={content.pageHeaders.appointmentTitle}
                />
                <BilingualField
                  label="Blog Kicker (/blog)"
                  langView={langView}
                  onChange={(blogKicker) =>
                    setContent({ ...content, pageHeaders: { ...content.pageHeaders, blogKicker } })
                  }
                  value={content.pageHeaders.blogKicker}
                />
                <BilingualField
                  label="Blog Title (/blog)"
                  langView={langView}
                  onChange={(blogTitle) =>
                    setContent({ ...content, pageHeaders: { ...content.pageHeaders, blogTitle } })
                  }
                  value={content.pageHeaders.blogTitle}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Founder Profile Overrides (/about-dr-kawsar-ahmed)</h3>
                  <Button
                    className="!h-8 !px-3 !text-xs !font-semibold"
                    onClick={() => setActiveTab("meetOurFounder")}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Open full Meet Our Founder editor →
                  </Button>
                </div>
                <ImageSlotEditor
                  defaultValue=""
                  label="Founder Portrait Override (optional)"
                  mediaLibrary={mediaLibrary}
                  onChange={(founderImage) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, founderImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.pageHeaders.founderImage}
                />
                <BilingualField
                  hint="Leave blank to use Doctor profile name"
                  label="Founder Display Name Override"
                  langView={langView}
                  onChange={(founderTitle) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, founderTitle },
                    })
                  }
                  value={content.pageHeaders.founderTitle}
                />
                <BilingualField
                  label="Founder Role Label"
                  langView={langView}
                  onChange={(founderRole) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, founderRole },
                    })
                  }
                  value={content.pageHeaders.founderRole}
                />
                <BilingualField
                  hint="Leave blank to use Doctor profile bio"
                  label="Founder Bio Override"
                  langView={langView}
                  multiline
                  onChange={(founderBio) =>
                    setContent({
                      ...content,
                      pageHeaders: { ...content.pageHeaders, founderBio },
                    })
                  }
                  value={content.pageHeaders.founderBio}
                />
              </Card>
            </div>
          ) : null}

          {/* 11. About Holy Life */}
          {activeTab === "aboutHolyLife" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Navbar Dropdown Option 01</h3>
                  <Badge variant="outline">/about</Badge>
                </div>
                <BilingualField
                  label="Menu Label"
                  langView={langView}
                  onChange={(menuLabel) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, menuLabel },
                    })
                  }
                  value={content.aboutHolyLife.menuLabel}
                />
                <BilingualField
                  label="Menu Subtitle"
                  langView={langView}
                  onChange={(menuSubtitle) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, menuSubtitle },
                    })
                  }
                  value={content.aboutHolyLife.menuSubtitle}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Hero Section</h3>
                <ImageSlotEditor
                  defaultValue={defaults.aboutHolyLife.heroImage}
                  label="About Holy Life Hero Photo"
                  mediaLibrary={mediaLibrary}
                  onChange={(heroImage) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.aboutHolyLife.heroImage}
                />
                <BilingualField
                  label="Hero Image Alt Text"
                  langView={langView}
                  onChange={(heroImageAlt) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroImageAlt },
                    })
                  }
                  value={content.aboutHolyLife.heroImageAlt}
                />
                <BilingualField
                  label="Eyebrow / Badge"
                  langView={langView}
                  onChange={(heroEyebrow) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroEyebrow },
                    })
                  }
                  value={content.aboutHolyLife.heroEyebrow}
                />
                <BilingualField
                  label="Hero Headline"
                  langView={langView}
                  onChange={(heroTitle) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroTitle },
                    })
                  }
                  value={content.aboutHolyLife.heroTitle}
                />
                <BilingualField
                  label="Hero Description"
                  langView={langView}
                  multiline
                  onChange={(heroDescription) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroDescription },
                    })
                  }
                  value={content.aboutHolyLife.heroDescription}
                />
                <BilingualField
                  hint="Short trust strip beneath the hero buttons"
                  label="Hero Trust Note"
                  langView={langView}
                  onChange={(heroTrustNote) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, heroTrustNote },
                    })
                  }
                  value={content.aboutHolyLife.heroTrustNote}
                />
                <Separator />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button Label"
                      langView={langView}
                      onChange={(primaryCtaLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, primaryCtaLabel },
                        })
                      }
                      value={content.aboutHolyLife.primaryCtaLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, primaryCtaHref: e.target.value },
                        })
                      }
                      placeholder="/services"
                      value={content.aboutHolyLife.primaryCtaHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button Label"
                      langView={langView}
                      onChange={(secondaryCtaLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, secondaryCtaLabel },
                        })
                      }
                      value={content.aboutHolyLife.secondaryCtaLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, secondaryCtaHref: e.target.value },
                        })
                      }
                      placeholder="/our-expertise"
                      value={content.aboutHolyLife.secondaryCtaHref}
                    />
                  </div>
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Highlights / Key Stats Strip</h3>
                    <p className="text-xs text-muted-foreground">Up to 6 quick stat items below the hero.</p>
                  </div>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.aboutHolyLife.highlights.length >= 6}
                    onClick={() =>
                      setContent({
                        ...content,
                        aboutHolyLife: {
                          ...content.aboutHolyLife,
                          highlights: [
                            ...content.aboutHolyLife.highlights,
                            { value: "NEW", label: { en: "Highlight label", bn: "বৈশিষ্ট্য" } },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add stat
                  </Button>
                </div>
                {content.aboutHolyLife.highlights.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    No highlights configured. Click &quot;Add stat&quot; to display the highlights strip.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {content.aboutHolyLife.highlights.map((stat, idx) => (
                      <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">Stat #{idx + 1}</span>
                          <Button
                            className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                            onClick={() =>
                              setContent({
                                ...content,
                                aboutHolyLife: {
                                  ...content.aboutHolyLife,
                                  highlights: content.aboutHolyLife.highlights.filter((_, i) => i !== idx),
                                },
                              })
                            }
                            size="sm"
                            type="button"
                            variant="ghost"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-foreground">Value</span>
                          <Input
                            className="h-9 font-mono text-sm"
                            onChange={(e) => {
                              const highlights = [...content.aboutHolyLife.highlights];
                              highlights[idx] = { ...stat, value: e.target.value };
                              setContent({
                                ...content,
                                aboutHolyLife: { ...content.aboutHolyLife, highlights },
                              });
                            }}
                            placeholder="100% / 360° / 24/7"
                            value={stat.value}
                          />
                        </div>
                        <BilingualField
                          label="Label"
                          langView={langView}
                          onChange={(label) => {
                            const highlights = [...content.aboutHolyLife.highlights];
                            highlights[idx] = { ...stat, label };
                            setContent({
                              ...content,
                              aboutHolyLife: { ...content.aboutHolyLife, highlights },
                            });
                          }}
                          value={stat.label}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <ImageSlotEditor
                  defaultValue={defaults.aboutHolyLife.storyImage}
                  label="Story Section Editorial Photo (optional)"
                  mediaLibrary={mediaLibrary}
                  onChange={(storyImage) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, storyImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.aboutHolyLife.storyImage}
                />
                <BilingualField
                  hint="Caption displayed over the story photo"
                  label="Story Photo Caption"
                  langView={langView}
                  onChange={(storyImageCaption) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, storyImageCaption },
                    })
                  }
                  value={content.aboutHolyLife.storyImageCaption}
                />
                <Separator />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Story Blocks (Problem, Mission, Vision, Belief)</h3>
                    <p className="text-xs text-muted-foreground">Separate paragraphs with a blank line. At least 1 block recommended.</p>
                  </div>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.aboutHolyLife.storyBlocks.length >= 8}
                    onClick={() =>
                      setContent({
                        ...content,
                        aboutHolyLife: {
                          ...content.aboutHolyLife,
                          storyBlocks: [
                            ...content.aboutHolyLife.storyBlocks,
                            {
                              id: `story-${Date.now()}`,
                              eyebrow: { en: "Section", bn: "অংশ" },
                              title: { en: "New story section", bn: "নতুন শিরোনাম" },
                              body: { en: "Write your story here.", bn: "এখানে বিস্তারিত লিখুন।" },
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add block
                  </Button>
                </div>
                <div className="space-y-4">
                  {content.aboutHolyLife.storyBlocks.map((block, idx) => (
                    <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4" key={block.id || idx}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          Block #{idx + 1} — {block.eyebrow.en || block.title.en}
                        </span>
                        <Button
                          className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                          disabled={content.aboutHolyLife.storyBlocks.length <= 1}
                          onClick={() =>
                            setContent({
                              ...content,
                              aboutHolyLife: {
                                ...content.aboutHolyLife,
                                storyBlocks: content.aboutHolyLife.storyBlocks.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      <BilingualField
                        label="Eyebrow"
                        langView={langView}
                        onChange={(eyebrow) => {
                          const storyBlocks = [...content.aboutHolyLife.storyBlocks];
                          storyBlocks[idx] = { ...block, eyebrow };
                          setContent({
                            ...content,
                            aboutHolyLife: { ...content.aboutHolyLife, storyBlocks },
                          });
                        }}
                        value={block.eyebrow}
                      />
                      <BilingualField
                        label="Title"
                        langView={langView}
                        onChange={(title) => {
                          const storyBlocks = [...content.aboutHolyLife.storyBlocks];
                          storyBlocks[idx] = { ...block, title };
                          setContent({
                            ...content,
                            aboutHolyLife: { ...content.aboutHolyLife, storyBlocks },
                          });
                        }}
                        value={block.title}
                      />
                      <BilingualField
                        label="Body Copy"
                        langView={langView}
                        multiline
                        onChange={(body) => {
                          const storyBlocks = [...content.aboutHolyLife.storyBlocks];
                          storyBlocks[idx] = { ...block, body };
                          setContent({
                            ...content,
                            aboutHolyLife: { ...content.aboutHolyLife, storyBlocks },
                          });
                        }}
                        value={block.body}
                      />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Core Values Grid</h3>
                    <p className="text-xs text-muted-foreground">Up to 8 value cards highlighting why people choose Holy Life.</p>
                  </div>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.aboutHolyLife.values.length >= 8}
                    onClick={() =>
                      setContent({
                        ...content,
                        aboutHolyLife: {
                          ...content.aboutHolyLife,
                          values: [
                            ...content.aboutHolyLife.values,
                            {
                              icon: "shield",
                              title: { en: "New value", bn: "নতুন মূল্যবোধ" },
                              description: { en: "Describe this value.", bn: "বিস্তারিত লিখুন।" },
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add value card
                  </Button>
                </div>
                <BilingualField
                  label="Values Eyebrow"
                  langView={langView}
                  onChange={(valuesEyebrow) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, valuesEyebrow },
                    })
                  }
                  value={content.aboutHolyLife.valuesEyebrow}
                />
                <BilingualField
                  label="Values Title"
                  langView={langView}
                  onChange={(valuesTitle) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, valuesTitle },
                    })
                  }
                  value={content.aboutHolyLife.valuesTitle}
                />
                <BilingualField
                  label="Values Description"
                  langView={langView}
                  multiline
                  onChange={(valuesDescription) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, valuesDescription },
                    })
                  }
                  value={content.aboutHolyLife.valuesDescription}
                />
                <Separator />
                {content.aboutHolyLife.values.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    No value cards added. Click &quot;Add value card&quot; to show the values section.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {content.aboutHolyLife.values.map((card, idx) => (
                      <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold">Value #{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <select
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                              onChange={(e) => {
                                const values = [...content.aboutHolyLife.values];
                                values[idx] = { ...card, icon: e.target.value as AboutIconKey };
                                setContent({
                                  ...content,
                                  aboutHolyLife: { ...content.aboutHolyLife, values },
                                });
                              }}
                              value={card.icon}
                            >
                              {ABOUT_ICON_OPTIONS.map((ic) => (
                                <option key={ic} value={ic}>
                                  icon: {ic}
                                </option>
                              ))}
                            </select>
                            <Button
                              className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                              onClick={() =>
                                setContent({
                                  ...content,
                                  aboutHolyLife: {
                                    ...content.aboutHolyLife,
                                    values: content.aboutHolyLife.values.filter((_, i) => i !== idx),
                                  },
                                })
                              }
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                        <BilingualField
                          label="Title"
                          langView={langView}
                          onChange={(title) => {
                            const values = [...content.aboutHolyLife.values];
                            values[idx] = { ...card, title };
                            setContent({
                              ...content,
                              aboutHolyLife: { ...content.aboutHolyLife, values },
                            });
                          }}
                          value={card.title}
                        />
                        <BilingualField
                          label="Description"
                          langView={langView}
                          multiline
                          onChange={(description) => {
                            const values = [...content.aboutHolyLife.values];
                            values[idx] = { ...card, description };
                            setContent({
                              ...content,
                              aboutHolyLife: { ...content.aboutHolyLife, values },
                            });
                          }}
                          value={card.description}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Founder Spotlight Card on /about</h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      checked={content.aboutHolyLife.showFounderSpotlight}
                      className="size-4 accent-[#0C2E28]"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: {
                            ...content.aboutHolyLife,
                            showFounderSpotlight: e.target.checked,
                          },
                        })
                      }
                      type="checkbox"
                    />
                    Show spotlight
                  </label>
                </div>
                <ImageSlotEditor
                  defaultValue=""
                  label="Spotlight Portrait Override (optional)"
                  mediaLibrary={mediaLibrary}
                  onChange={(founderSpotlightImage) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, founderSpotlightImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.aboutHolyLife.founderSpotlightImage}
                />
                <BilingualField
                  label="Spotlight Badge"
                  langView={langView}
                  onChange={(founderSpotlightBadge) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, founderSpotlightBadge },
                    })
                  }
                  value={content.aboutHolyLife.founderSpotlightBadge}
                />
                <BilingualField
                  hint="Leave blank to use Meet Our Founder name"
                  label="Spotlight Name Override"
                  langView={langView}
                  onChange={(founderSpotlightName) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, founderSpotlightName },
                    })
                  }
                  value={content.aboutHolyLife.founderSpotlightName}
                />
                <BilingualField
                  hint="Leave blank to use Meet Our Founder bio"
                  label="Spotlight Bio Override"
                  langView={langView}
                  multiline
                  onChange={(founderSpotlightBio) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, founderSpotlightBio },
                    })
                  }
                  value={content.aboutHolyLife.founderSpotlightBio}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button Label"
                      langView={langView}
                      onChange={(founderSpotlightPrimaryLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: {
                            ...content.aboutHolyLife,
                            founderSpotlightPrimaryLabel,
                          },
                        })
                      }
                      value={content.aboutHolyLife.founderSpotlightPrimaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: {
                            ...content.aboutHolyLife,
                            founderSpotlightPrimaryHref: e.target.value,
                          },
                        })
                      }
                      value={content.aboutHolyLife.founderSpotlightPrimaryHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button Label"
                      langView={langView}
                      onChange={(founderSpotlightSecondaryLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: {
                            ...content.aboutHolyLife,
                            founderSpotlightSecondaryLabel,
                          },
                        })
                      }
                      value={content.aboutHolyLife.founderSpotlightSecondaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: {
                            ...content.aboutHolyLife,
                            founderSpotlightSecondaryHref: e.target.value,
                          },
                        })
                      }
                      value={content.aboutHolyLife.founderSpotlightSecondaryHref}
                    />
                  </div>
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Closing Call-to-Action Banner</h3>
                <BilingualField
                  label="CTA Eyebrow"
                  langView={langView}
                  onChange={(ctaEyebrow) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, ctaEyebrow },
                    })
                  }
                  value={content.aboutHolyLife.ctaEyebrow}
                />
                <BilingualField
                  label="CTA Title"
                  langView={langView}
                  onChange={(ctaTitle) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, ctaTitle },
                    })
                  }
                  value={content.aboutHolyLife.ctaTitle}
                />
                <BilingualField
                  label="CTA Description"
                  langView={langView}
                  multiline
                  onChange={(ctaDescription) =>
                    setContent({
                      ...content,
                      aboutHolyLife: { ...content.aboutHolyLife, ctaDescription },
                    })
                  }
                  value={content.aboutHolyLife.ctaDescription}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button Label"
                      langView={langView}
                      onChange={(ctaPrimaryLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, ctaPrimaryLabel },
                        })
                      }
                      value={content.aboutHolyLife.ctaPrimaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, ctaPrimaryHref: e.target.value },
                        })
                      }
                      value={content.aboutHolyLife.ctaPrimaryHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button Label"
                      langView={langView}
                      onChange={(ctaSecondaryLabel) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, ctaSecondaryLabel },
                        })
                      }
                      value={content.aboutHolyLife.ctaSecondaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          aboutHolyLife: { ...content.aboutHolyLife, ctaSecondaryHref: e.target.value },
                        })
                      }
                      value={content.aboutHolyLife.ctaSecondaryHref}
                    />
                  </div>
                </div>
              </Card>
            </div>
          ) : null}

          {/* 12. Meet Our Founder */}
          {activeTab === "meetOurFounder" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Navbar Dropdown Option 02</h3>
                  <Badge variant="outline">/about-dr-kawsar-ahmed</Badge>
                </div>
                <BilingualField
                  label="Menu Label"
                  langView={langView}
                  onChange={(menuLabel) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, menuLabel },
                    })
                  }
                  value={content.meetOurFounder.menuLabel}
                />
                <BilingualField
                  label="Menu Subtitle"
                  langView={langView}
                  onChange={(menuSubtitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, menuSubtitle },
                    })
                  }
                  value={content.meetOurFounder.menuSubtitle}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Founder Portrait, Identity &amp; Bio</h3>
                <ImageSlotEditor
                  defaultValue=""
                  label="Founder Portrait Photo (optional)"
                  mediaLibrary={mediaLibrary}
                  onChange={(portraitImage) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, portraitImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.meetOurFounder.portraitImage}
                />
                <div className="max-w-[180px] space-y-1">
                  <span className="text-xs font-semibold text-foreground">Fallback Initials</span>
                  <Input
                    className="h-9 font-mono text-sm uppercase"
                    maxLength={4}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        meetOurFounder: {
                          ...content.meetOurFounder,
                          portraitInitials: e.target.value,
                        },
                      })
                    }
                    placeholder="KA"
                    value={content.meetOurFounder.portraitInitials}
                  />
                </div>
                <BilingualField
                  label="Top Role Badge"
                  langView={langView}
                  onChange={(badge) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, badge },
                    })
                  }
                  value={content.meetOurFounder.badge}
                />
                <BilingualField
                  label="Founder Name"
                  langView={langView}
                  onChange={(name) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, name },
                    })
                  }
                  value={content.meetOurFounder.name}
                />
                <BilingualField
                  label="Role Title"
                  langView={langView}
                  onChange={(role) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, role },
                    })
                  }
                  value={content.meetOurFounder.role}
                />
                <BilingualField
                  label="Qualifications"
                  langView={langView}
                  onChange={(qualifications) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, qualifications },
                    })
                  }
                  value={content.meetOurFounder.qualifications}
                />
                <BilingualField
                  label="Specialization"
                  langView={langView}
                  onChange={(specialization) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, specialization },
                    })
                  }
                  value={content.meetOurFounder.specialization}
                />
                <BilingualField
                  label="Biography"
                  langView={langView}
                  multiline
                  onChange={(bio) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, bio },
                    })
                  }
                  value={content.meetOurFounder.bio}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Quick Info Cards &amp; Action Buttons</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                    <BilingualField
                      label="Experience Card Label"
                      langView={langView}
                      onChange={(experienceLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, experienceLabel },
                        })
                      }
                      value={content.meetOurFounder.experienceLabel}
                    />
                    <BilingualField
                      hint="Leave blank to use Doctor profile experience"
                      label="Experience Value Override"
                      langView={langView}
                      onChange={(experienceValue) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, experienceValue },
                        })
                      }
                      value={content.meetOurFounder.experienceValue}
                    />
                  </div>
                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                    <BilingualField
                      label="Fee Card Label"
                      langView={langView}
                      onChange={(feeLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, feeLabel },
                        })
                      }
                      value={content.meetOurFounder.feeLabel}
                    />
                    <BilingualField
                      hint="Leave blank to show live consultation fee"
                      label="Fee Value Override"
                      langView={langView}
                      onChange={(feeValueOverride) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, feeValueOverride },
                        })
                      }
                      value={content.meetOurFounder.feeValueOverride}
                    />
                  </div>
                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                    <BilingualField
                      label="Chamber Card Label"
                      langView={langView}
                      onChange={(chamberLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, chamberLabel },
                        })
                      }
                      value={content.meetOurFounder.chamberLabel}
                    />
                    <BilingualField
                      hint="Leave blank to use clinic address"
                      label="Chamber Value Override"
                      langView={langView}
                      onChange={(chamberValue) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, chamberValue },
                        })
                      }
                      value={content.meetOurFounder.chamberValue}
                    />
                  </div>
                </div>
                <Separator />
                <BilingualField
                  label="Primary CTA Label"
                  langView={langView}
                  onChange={(primaryCtaLabel) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, primaryCtaLabel },
                    })
                  }
                  value={content.meetOurFounder.primaryCtaLabel}
                />
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-foreground">Primary CTA Link</span>
                  <Input
                    className="h-9 font-mono text-xs"
                    onChange={(e) =>
                      setContent({
                        ...content,
                        meetOurFounder: {
                          ...content.meetOurFounder,
                          primaryCtaHref: e.target.value,
                        },
                      })
                    }
                    value={content.meetOurFounder.primaryCtaHref}
                  />
                </div>
                <BilingualField
                  label="WhatsApp Button Label"
                  langView={langView}
                  onChange={(whatsappCtaLabel) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, whatsappCtaLabel },
                    })
                  }
                  value={content.meetOurFounder.whatsappCtaLabel}
                />
                <BilingualField
                  label="Clinical Profile Button Label"
                  langView={langView}
                  onChange={(profileCtaLabel) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, profileCtaLabel },
                    })
                  }
                  value={content.meetOurFounder.profileCtaLabel}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Founder&apos;s Message Section</h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      checked={content.meetOurFounder.showFounderMessage}
                      className="size-4 accent-[#0C2E28]"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          meetOurFounder: {
                            ...content.meetOurFounder,
                            showFounderMessage: e.target.checked,
                          },
                        })
                      }
                      type="checkbox"
                    />
                    Show message
                  </label>
                </div>
                <BilingualField
                  label="Message Eyebrow"
                  langView={langView}
                  onChange={(messageEyebrow) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, messageEyebrow },
                    })
                  }
                  value={content.meetOurFounder.messageEyebrow}
                />
                <BilingualField
                  label="Message Headline"
                  langView={langView}
                  onChange={(messageTitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, messageTitle },
                    })
                  }
                  value={content.meetOurFounder.messageTitle}
                />
                <BilingualField
                  hint="Separate paragraphs with a blank line"
                  label="Message Body"
                  langView={langView}
                  multiline
                  onChange={(messageBody) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, messageBody },
                    })
                  }
                  value={content.meetOurFounder.messageBody}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Clinical Philosophy &amp; Care Pillars</h3>
                    <p className="text-xs text-muted-foreground">Add or edit up to 8 care pillar cards.</p>
                  </div>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.meetOurFounder.pillars.length >= 8}
                    onClick={() =>
                      setContent({
                        ...content,
                        meetOurFounder: {
                          ...content.meetOurFounder,
                          pillars: [
                            ...content.meetOurFounder.pillars,
                            {
                              icon: "heart",
                              title: { en: "New care pillar", bn: "নতুন সেবার স্তম্ভ" },
                              description: { en: "Describe this pillar.", bn: "বিস্তারিত লিখুন।" },
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add pillar
                  </Button>
                </div>
                <BilingualField
                  label="Philosophy Eyebrow"
                  langView={langView}
                  onChange={(philosophyEyebrow) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, philosophyEyebrow },
                    })
                  }
                  value={content.meetOurFounder.philosophyEyebrow}
                />
                <BilingualField
                  label="Philosophy Title"
                  langView={langView}
                  onChange={(philosophyTitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, philosophyTitle },
                    })
                  }
                  value={content.meetOurFounder.philosophyTitle}
                />
                <BilingualField
                  label="Philosophy Description"
                  langView={langView}
                  multiline
                  onChange={(philosophyDescription) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, philosophyDescription },
                    })
                  }
                  value={content.meetOurFounder.philosophyDescription}
                />
                <Separator />
                {content.meetOurFounder.pillars.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    No care pillars configured. Click &quot;Add pillar&quot; to display the grid.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {content.meetOurFounder.pillars.map((pillar, idx) => (
                      <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold">Pillar #{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <select
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                              onChange={(e) => {
                                const pillars = [...content.meetOurFounder.pillars];
                                pillars[idx] = { ...pillar, icon: e.target.value as AboutIconKey };
                                setContent({
                                  ...content,
                                  meetOurFounder: { ...content.meetOurFounder, pillars },
                                });
                              }}
                              value={pillar.icon}
                            >
                              {ABOUT_ICON_OPTIONS.map((ic) => (
                                <option key={ic} value={ic}>
                                  icon: {ic}
                                </option>
                              ))}
                            </select>
                            <Button
                              className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                              onClick={() =>
                                setContent({
                                  ...content,
                                  meetOurFounder: {
                                    ...content.meetOurFounder,
                                    pillars: content.meetOurFounder.pillars.filter((_, i) => i !== idx),
                                  },
                                })
                              }
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                        <BilingualField
                          label="Title"
                          langView={langView}
                          onChange={(title) => {
                            const pillars = [...content.meetOurFounder.pillars];
                            pillars[idx] = { ...pillar, title };
                            setContent({
                              ...content,
                              meetOurFounder: { ...content.meetOurFounder, pillars },
                            });
                          }}
                          value={pillar.title}
                        />
                        <BilingualField
                          label="Description"
                          langView={langView}
                          multiline
                          onChange={(description) => {
                            const pillars = [...content.meetOurFounder.pillars];
                            pillars[idx] = { ...pillar, description };
                            setContent({
                              ...content,
                              meetOurFounder: { ...content.meetOurFounder, pillars },
                            });
                          }}
                          value={pillar.description}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Consultation Schedule &amp; Closing Card</h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      checked={content.meetOurFounder.showScheduleSection}
                      className="size-4 accent-[#0C2E28]"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          meetOurFounder: {
                            ...content.meetOurFounder,
                            showScheduleSection: e.target.checked,
                          },
                        })
                      }
                      type="checkbox"
                    />
                    Show live schedule
                  </label>
                </div>
                <BilingualField
                  label="Schedule Title"
                  langView={langView}
                  onChange={(scheduleTitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, scheduleTitle },
                    })
                  }
                  value={content.meetOurFounder.scheduleTitle}
                />
                <BilingualField
                  label="Schedule Subtitle"
                  langView={langView}
                  onChange={(scheduleSubtitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, scheduleSubtitle },
                    })
                  }
                  value={content.meetOurFounder.scheduleSubtitle}
                />
                <BilingualField
                  label="Schedule Action Link Label"
                  langView={langView}
                  onChange={(scheduleLinkLabel) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, scheduleLinkLabel },
                    })
                  }
                  value={content.meetOurFounder.scheduleLinkLabel}
                />
                <Separator />
                <BilingualField
                  label="Closing Card Badge"
                  langView={langView}
                  onChange={(closingBadge) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, closingBadge },
                    })
                  }
                  value={content.meetOurFounder.closingBadge}
                />
                <BilingualField
                  label="Closing Card Title"
                  langView={langView}
                  onChange={(closingTitle) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, closingTitle },
                    })
                  }
                  value={content.meetOurFounder.closingTitle}
                />
                <BilingualField
                  label="Closing Card Description"
                  langView={langView}
                  multiline
                  onChange={(closingDescription) =>
                    setContent({
                      ...content,
                      meetOurFounder: { ...content.meetOurFounder, closingDescription },
                    })
                  }
                  value={content.meetOurFounder.closingDescription}
                />
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button"
                      langView={langView}
                      onChange={(closingPrimaryLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingPrimaryLabel },
                        })
                      }
                      value={content.meetOurFounder.closingPrimaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingPrimaryHref: e.target.value },
                        })
                      }
                      value={content.meetOurFounder.closingPrimaryHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button"
                      langView={langView}
                      onChange={(closingSecondaryLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingSecondaryLabel },
                        })
                      }
                      value={content.meetOurFounder.closingSecondaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingSecondaryHref: e.target.value },
                        })
                      }
                      value={content.meetOurFounder.closingSecondaryHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Tertiary Button"
                      langView={langView}
                      onChange={(closingTertiaryLabel) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingTertiaryLabel },
                        })
                      }
                      value={content.meetOurFounder.closingTertiaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          meetOurFounder: { ...content.meetOurFounder, closingTertiaryHref: e.target.value },
                        })
                      }
                      value={content.meetOurFounder.closingTertiaryHref}
                    />
                  </div>
                </div>
              </Card>
            </div>
          ) : null}

          {/* 13. Our Services */}
          {activeTab === "ourServices" ? (
            <div className="space-y-5">
              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Header Menu Label</h3>
                  <Badge variant="outline">/services</Badge>
                </div>
                <BilingualField
                  label="Navbar Menu Label"
                  langView={langView}
                  onChange={(menuLabel) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, menuLabel },
                    })
                  }
                  value={content.ourServices.menuLabel}
                />
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Hero Section</h3>
                <ImageSlotEditor
                  defaultValue={defaults.ourServices.heroImage}
                  label="Services Hero Photo"
                  mediaLibrary={mediaLibrary}
                  onChange={(heroImage) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroImage },
                    })
                  }
                  onError={(text) => setToast({ type: "error", text })}
                  onUploaded={addMediaAsset}
                  value={content.ourServices.heroImage}
                />
                <BilingualField
                  label="Hero Image Alt / Caption"
                  langView={langView}
                  onChange={(heroImageAlt) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroImageAlt },
                    })
                  }
                  value={content.ourServices.heroImageAlt}
                />
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(heroEyebrow) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroEyebrow },
                    })
                  }
                  value={content.ourServices.heroEyebrow}
                />
                <BilingualField
                  label="Headline"
                  langView={langView}
                  onChange={(heroTitle) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroTitle },
                    })
                  }
                  value={content.ourServices.heroTitle}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(heroDescription) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroDescription },
                    })
                  }
                  value={content.ourServices.heroDescription}
                />
                <BilingualField
                  label="Hero Trust Note"
                  langView={langView}
                  onChange={(heroTrustNote) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, heroTrustNote },
                    })
                  }
                  value={content.ourServices.heroTrustNote}
                />
                <Separator />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button"
                      langView={langView}
                      onChange={(primaryCtaLabel) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, primaryCtaLabel },
                        })
                      }
                      value={content.ourServices.primaryCtaLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, primaryCtaHref: e.target.value },
                        })
                      }
                      value={content.ourServices.primaryCtaHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button"
                      langView={langView}
                      onChange={(secondaryCtaLabel) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, secondaryCtaLabel },
                        })
                      }
                      value={content.ourServices.secondaryCtaLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, secondaryCtaHref: e.target.value },
                        })
                      }
                      value={content.ourServices.secondaryCtaHref}
                    />
                  </div>
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Key Highlights Strip</h3>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.ourServices.stats.length >= 6}
                    onClick={() =>
                      setContent({
                        ...content,
                        ourServices: {
                          ...content.ourServices,
                          stats: [
                            ...content.ourServices.stats,
                            { value: "NEW", label: { en: "Highlight", bn: "বৈশিষ্ট্য" } },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add stat
                  </Button>
                </div>
                {content.ourServices.stats.map((stat, idx) => (
                  <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Stat #{idx + 1}</span>
                      <Button
                        className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                        onClick={() =>
                          setContent({
                            ...content,
                            ourServices: {
                              ...content.ourServices,
                              stats: content.ourServices.stats.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    <Input
                      className="h-9 font-mono text-sm"
                      onChange={(e) => {
                        const stats = [...content.ourServices.stats];
                        stats[idx] = { ...stat, value: e.target.value };
                        setContent({ ...content, ourServices: { ...content.ourServices, stats } });
                      }}
                      value={stat.value}
                    />
                    <BilingualField
                      label="Label"
                      langView={langView}
                      onChange={(label) => {
                        const stats = [...content.ourServices.stats];
                        stats[idx] = { ...stat, label };
                        setContent({ ...content, ourServices: { ...content.ourServices, stats } });
                      }}
                      value={stat.label}
                    />
                  </div>
                ))}
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Services Catalog ({content.ourServices.services.length})</h3>
                    <p className="text-xs text-muted-foreground">Add, remove, or customize every service card and its checklist items.</p>
                  </div>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.ourServices.services.length >= 12}
                    onClick={() =>
                      setContent({
                        ...content,
                        ourServices: {
                          ...content.ourServices,
                          services: [
                            ...content.ourServices.services,
                            {
                              id: `service-${Date.now()}`,
                              icon: "stethoscope",
                              category: { en: "Service", bn: "সেবা" },
                              title: { en: "New Service", bn: "নতুন সেবা" },
                              description: { en: "Describe this service clearly.", bn: "সেবার বিবরণ লিখুন।" },
                              highlights: [{ en: "Key benefit included", bn: "মূল বৈশিষ্ট্য" }],
                              ctaLabel: { en: "Book now", bn: "বুক করুন" },
                              ctaHref: "/appointment",
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add service
                  </Button>
                </div>
                <BilingualField
                  label="Section Eyebrow"
                  langView={langView}
                  onChange={(servicesEyebrow) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, servicesEyebrow },
                    })
                  }
                  value={content.ourServices.servicesEyebrow}
                />
                <BilingualField
                  label="Section Title"
                  langView={langView}
                  onChange={(servicesTitle) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, servicesTitle },
                    })
                  }
                  value={content.ourServices.servicesTitle}
                />
                <BilingualField
                  label="Section Description"
                  langView={langView}
                  multiline
                  onChange={(servicesDescription) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, servicesDescription },
                    })
                  }
                  value={content.ourServices.servicesDescription}
                />
                <Separator />
                <div className="space-y-4">
                  {content.ourServices.services.map((service, idx) => (
                    <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4" key={service.id || idx}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          Service #{idx + 1} — {service.title.en}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                            onChange={(e) => {
                              const services = [...content.ourServices.services];
                              services[idx] = { ...service, icon: e.target.value as AboutIconKey };
                              setContent({
                                ...content,
                                ourServices: { ...content.ourServices, services },
                              });
                            }}
                            value={service.icon}
                          >
                            {ABOUT_ICON_OPTIONS.map((ic) => (
                              <option key={ic} value={ic}>
                                icon: {ic}
                              </option>
                            ))}
                          </select>
                          <Button
                            className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                            disabled={content.ourServices.services.length <= 1}
                            onClick={() =>
                              setContent({
                                ...content,
                                ourServices: {
                                  ...content.ourServices,
                                  services: content.ourServices.services.filter((_, i) => i !== idx),
                                },
                              })
                            }
                            size="sm"
                            type="button"
                            variant="ghost"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                      <BilingualField
                        label="Category Badge"
                        langView={langView}
                        onChange={(category) => {
                          const services = [...content.ourServices.services];
                          services[idx] = { ...service, category };
                          setContent({
                            ...content,
                            ourServices: { ...content.ourServices, services },
                          });
                        }}
                        value={service.category}
                      />
                      <BilingualField
                        label="Service Title"
                        langView={langView}
                        onChange={(title) => {
                          const services = [...content.ourServices.services];
                          services[idx] = { ...service, title };
                          setContent({
                            ...content,
                            ourServices: { ...content.ourServices, services },
                          });
                        }}
                        value={service.title}
                      />
                      <BilingualField
                        label="Description"
                        langView={langView}
                        multiline
                        onChange={(description) => {
                          const services = [...content.ourServices.services];
                          services[idx] = { ...service, description };
                          setContent({
                            ...content,
                            ourServices: { ...content.ourServices, services },
                          });
                        }}
                        value={service.description}
                      />
                      <div className="space-y-2 rounded-lg border border-border/80 bg-background p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold">Included Features / Checklist</span>
                          <Button
                            className="!h-7 !px-2 !text-[11px]"
                            disabled={service.highlights.length >= 8}
                            onClick={() => {
                              const services = [...content.ourServices.services];
                              services[idx] = {
                                ...service,
                                highlights: [
                                  ...service.highlights,
                                  { en: "Included item", bn: "অন্তর্ভুক্ত সুবিধা" },
                                ],
                              };
                              setContent({
                                ...content,
                                ourServices: { ...content.ourServices, services },
                              });
                            }}
                            size="sm"
                            type="button"
                            variant="outline"
                          >
                            <Plus className="mr-1 size-3" />
                            Add point
                          </Button>
                        </div>
                        {service.highlights.map((bullet, bIdx) => (
                          <div className="flex items-start gap-2" key={bIdx}>
                            <div className="min-w-0 flex-1">
                              <BilingualField
                                label={`Point ${bIdx + 1}`}
                                langView={langView}
                                onChange={(nextBullet) => {
                                  const services = [...content.ourServices.services];
                                  const nextHighlights = [...service.highlights];
                                  nextHighlights[bIdx] = nextBullet;
                                  services[idx] = { ...service, highlights: nextHighlights };
                                  setContent({
                                    ...content,
                                    ourServices: { ...content.ourServices, services },
                                  });
                                }}
                                value={bullet}
                              />
                            </div>
                            <Button
                              className="mt-6 !h-8 !px-2 text-rose-600 hover:bg-rose-50"
                              onClick={() => {
                                const services = [...content.ourServices.services];
                                services[idx] = {
                                  ...service,
                                  highlights: service.highlights.filter((_, i) => i !== bIdx),
                                };
                                setContent({
                                  ...content,
                                  ourServices: { ...content.ourServices, services },
                                });
                              }}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <BilingualField
                          label="CTA Label"
                          langView={langView}
                          onChange={(ctaLabel) => {
                            const services = [...content.ourServices.services];
                            services[idx] = { ...service, ctaLabel };
                            setContent({
                              ...content,
                              ourServices: { ...content.ourServices, services },
                            });
                          }}
                          value={service.ctaLabel}
                        />
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-foreground">CTA Link</span>
                          <Input
                            className="h-9 font-mono text-xs"
                            onChange={(e) => {
                              const services = [...content.ourServices.services];
                              services[idx] = { ...service, ctaHref: e.target.value };
                              setContent({
                                ...content,
                                ourServices: { ...content.ourServices, services },
                              });
                            }}
                            value={service.ctaHref}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">How Care Works Steps</h3>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.ourServices.careJourneySteps.length >= 6}
                    onClick={() =>
                      setContent({
                        ...content,
                        ourServices: {
                          ...content.ourServices,
                          careJourneySteps: [
                            ...content.ourServices.careJourneySteps,
                            {
                              title: { en: "New step", bn: "নতুন ধাপ" },
                              description: { en: "Step description.", bn: "ধাপের বিবরণ।" },
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add step
                  </Button>
                </div>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(careJourneyEyebrow) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, careJourneyEyebrow },
                    })
                  }
                  value={content.ourServices.careJourneyEyebrow}
                />
                <BilingualField
                  label="Title"
                  langView={langView}
                  onChange={(careJourneyTitle) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, careJourneyTitle },
                    })
                  }
                  value={content.ourServices.careJourneyTitle}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(careJourneyDescription) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, careJourneyDescription },
                    })
                  }
                  value={content.ourServices.careJourneyDescription}
                />
                {content.ourServices.careJourneySteps.map((step, idx) => (
                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Step #{idx + 1}</span>
                      <Button
                        className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                        onClick={() =>
                          setContent({
                            ...content,
                            ourServices: {
                              ...content.ourServices,
                              careJourneySteps: content.ourServices.careJourneySteps.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    <BilingualField
                      label="Title"
                      langView={langView}
                      onChange={(title) => {
                        const careJourneySteps = [...content.ourServices.careJourneySteps];
                        careJourneySteps[idx] = { ...step, title };
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, careJourneySteps },
                        });
                      }}
                      value={step.title}
                    />
                    <BilingualField
                      label="Description"
                      langView={langView}
                      multiline
                      onChange={(description) => {
                        const careJourneySteps = [...content.ourServices.careJourneySteps];
                        careJourneySteps[idx] = { ...step, description };
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, careJourneySteps },
                        });
                      }}
                      value={step.description}
                    />
                  </div>
                ))}
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Who We Serve Groups</h3>
                  <Button
                    className="!h-8 !px-3 !text-xs"
                    disabled={content.ourServices.whoWeServeItems.length >= 9}
                    onClick={() =>
                      setContent({
                        ...content,
                        ourServices: {
                          ...content.ourServices,
                          whoWeServeItems: [
                            ...content.ourServices.whoWeServeItems,
                            {
                              title: { en: "New group", bn: "নতুন দল" },
                              description: { en: "Who benefits.", bn: "কারা উপকৃত হবেন।" },
                            },
                          ],
                        },
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add group
                  </Button>
                </div>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(whoWeServeEyebrow) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, whoWeServeEyebrow },
                    })
                  }
                  value={content.ourServices.whoWeServeEyebrow}
                />
                <BilingualField
                  label="Title"
                  langView={langView}
                  onChange={(whoWeServeTitle) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, whoWeServeTitle },
                    })
                  }
                  value={content.ourServices.whoWeServeTitle}
                />
                {content.ourServices.whoWeServeItems.map((group, idx) => (
                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3" key={idx}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Group #{idx + 1}</span>
                      <Button
                        className="!h-7 !px-2 text-rose-600 hover:bg-rose-50"
                        onClick={() =>
                          setContent({
                            ...content,
                            ourServices: {
                              ...content.ourServices,
                              whoWeServeItems: content.ourServices.whoWeServeItems.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    <BilingualField
                      label="Title"
                      langView={langView}
                      onChange={(title) => {
                        const whoWeServeItems = [...content.ourServices.whoWeServeItems];
                        whoWeServeItems[idx] = { ...group, title };
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, whoWeServeItems },
                        });
                      }}
                      value={group.title}
                    />
                    <BilingualField
                      label="Description"
                      langView={langView}
                      multiline
                      onChange={(description) => {
                        const whoWeServeItems = [...content.ourServices.whoWeServeItems];
                        whoWeServeItems[idx] = { ...group, description };
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, whoWeServeItems },
                        });
                      }}
                      value={group.description}
                    />
                  </div>
                ))}
              </Card>

              <Card className="space-y-4 p-5">
                <h3 className="text-sm font-semibold">Closing Call-to-Action Banner</h3>
                <BilingualField
                  label="Eyebrow"
                  langView={langView}
                  onChange={(ctaEyebrow) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, ctaEyebrow },
                    })
                  }
                  value={content.ourServices.ctaEyebrow}
                />
                <BilingualField
                  label="Title"
                  langView={langView}
                  onChange={(ctaTitle) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, ctaTitle },
                    })
                  }
                  value={content.ourServices.ctaTitle}
                />
                <BilingualField
                  label="Description"
                  langView={langView}
                  multiline
                  onChange={(ctaDescription) =>
                    setContent({
                      ...content,
                      ourServices: { ...content.ourServices, ctaDescription },
                    })
                  }
                  value={content.ourServices.ctaDescription}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <BilingualField
                      label="Primary Button"
                      langView={langView}
                      onChange={(ctaPrimaryLabel) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, ctaPrimaryLabel },
                        })
                      }
                      value={content.ourServices.ctaPrimaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, ctaPrimaryHref: e.target.value },
                        })
                      }
                      value={content.ourServices.ctaPrimaryHref}
                    />
                  </div>
                  <div className="space-y-2">
                    <BilingualField
                      label="Secondary Button"
                      langView={langView}
                      onChange={(ctaSecondaryLabel) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, ctaSecondaryLabel },
                        })
                      }
                      value={content.ourServices.ctaSecondaryLabel}
                    />
                    <Input
                      className="h-9 font-mono text-xs"
                      onChange={(e) =>
                        setContent({
                          ...content,
                          ourServices: { ...content.ourServices, ctaSecondaryHref: e.target.value },
                        })
                      }
                      value={content.ourServices.ctaSecondaryHref}
                    />
                  </div>
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
