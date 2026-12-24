"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  PackageSearch,
  Plus,
  RotateCcw,
  Save,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_PUBLIC_NAVBAR_ITEMS,
  SUGGESTED_PUBLIC_NAV_LINKS,
  sanitizePublicNavHref,
  type PublicNavbarMenuItem,
} from "@/lib/navigation/public-navbar";

type PublicNavbarEditorProps = {
  initialItems: PublicNavbarMenuItem[];
  initialIsCustom: boolean;
  initialUpdatedAt?: string | null;
  brandName?: string;
  brandLogoUrl?: string;
};

type BannerState = {
  tone: "success" | "error";
  text: string;
} | null;

function makeDraftId(label: string, href: string): string {
  const base = `${label}-${href}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return `${base || "link"}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeSnapshot(items: PublicNavbarMenuItem[]): string {
  return JSON.stringify(
    items.map((item) => ({
      id: item.id,
      label: item.label.trim(),
      labelBn: (item.labelBn ?? "").trim(),
      href: item.href.trim(),
      isVisible: item.isVisible,
      openInNewTab: Boolean(item.openInNewTab),
    })),
  );
}

function formatUpdatedAt(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PublicNavbarEditor({
  initialItems,
  initialIsCustom,
  initialUpdatedAt = null,
  brandName = "Holy Life",
  brandLogoUrl,
}: PublicNavbarEditorProps) {
  const router = useRouter();
  const [savedItems, setSavedItems] = useState<PublicNavbarMenuItem[]>(initialItems);
  const [items, setItems] = useState<PublicNavbarMenuItem[]>(initialItems);
  const [isCustom, setIsCustom] = useState(initialIsCustom);
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialUpdatedAt);
  const [previewLocale, setPreviewLocale] = useState<"en" | "bn">("en");

  const [newLabel, setNewLabel] = useState("");
  const [newLabelBn, setNewLabelBn] = useState("");
  const [newHref, setNewHref] = useState("");
  const [newOpenInNewTab, setNewOpenInNewTab] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const isDirty = useMemo(
    () => normalizeSnapshot(items) !== normalizeSnapshot(savedItems),
    [items, savedItems],
  );
  const visibleItems = useMemo(() => items.filter((item) => item.isVisible), [items]);
  const addedHrefs = useMemo(() => new Set(items.map((item) => item.href.trim())), [items]);
  const formattedUpdated = formatUpdatedAt(updatedAt);

  const updateItem = (id: string, patch: Partial<PublicNavbarMenuItem>) => {
    setBanner(null);
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setBanner(null);
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (!moved) return current;
      next.splice(target, 0, moved);
      return next;
    });
  };

  const toggleVisible = (item: PublicNavbarMenuItem) => {
    if (item.isVisible && visibleItems.length <= 1) {
      setBanner({
        tone: "error",
        text: "At least one navbar link must remain visible.",
      });
      return;
    }
    updateItem(item.id, { isVisible: !item.isVisible });
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) {
      setBanner({
        tone: "error",
        text: "Keep at least one link in the navbar menu.",
      });
      return;
    }
    const target = items.find((item) => item.id === id);
    if (target?.isVisible && visibleItems.length <= 1) {
      setBanner({
        tone: "error",
        text: "Cannot remove the only visible navbar link. Show another link first.",
      });
      return;
    }
    setBanner(null);
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const handleHrefChange = (value: string) => {
    setNewHref(value);
    setAddError(null);
    if (value.trim().startsWith("https://")) {
      setNewOpenInNewTab(true);
    }
  };

  const handleAddCustom = () => {
    setAddError(null);
    setBanner(null);
    if (items.length >= MAX_PUBLIC_NAVBAR_ITEMS) {
      setAddError(`Maximum ${MAX_PUBLIC_NAVBAR_ITEMS} navbar links allowed.`);
      return;
    }
    const trimmedLabel = newLabel.trim();
    if (!trimmedLabel || trimmedLabel.length > 60) {
      setAddError("Enter an English label between 1 and 60 characters.");
      return;
    }
    const trimmedBn = newLabelBn.trim();
    if (trimmedBn.length > 60) {
      setAddError("Bangla label must be 60 characters or fewer.");
      return;
    }
    const sanitized = sanitizePublicNavHref(newHref);
    if (!sanitized) {
      setAddError("Enter a valid path starting with / (e.g. /services) or an https:// URL.");
      return;
    }

    const item: PublicNavbarMenuItem = {
      id: makeDraftId(trimmedLabel, sanitized),
      label: trimmedLabel,
      ...(trimmedBn ? { labelBn: trimmedBn } : {}),
      href: sanitized,
      isVisible: true,
      openInNewTab: newOpenInNewTab || sanitized.startsWith("https://"),
    };

    setItems((current) => [...current, item]);
    setNewLabel("");
    setNewLabelBn("");
    setNewHref("");
    setNewOpenInNewTab(false);
  };

  const handleQuickAdd = (preset: { label: string; labelBn: string; href: string }) => {
    setAddError(null);
    setBanner(null);
    if (addedHrefs.has(preset.href)) return;
    if (items.length >= MAX_PUBLIC_NAVBAR_ITEMS) {
      setAddError(`Maximum ${MAX_PUBLIC_NAVBAR_ITEMS} navbar links allowed.`);
      return;
    }
    setItems((current) => [
      ...current,
      {
        id: makeDraftId(preset.label, preset.href),
        label: preset.label,
        labelBn: preset.labelBn,
        href: preset.href,
        isVisible: true,
        openInNewTab: false,
      },
    ]);
  };

  const handleSave = async () => {
    setBanner(null);
    setAddError(null);

    if (items.length === 0) {
      setBanner({ tone: "error", text: "Add at least one link before saving." });
      return;
    }
    if (visibleItems.length === 0) {
      setBanner({ tone: "error", text: "At least one navbar link must remain visible." });
      return;
    }
    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      if (!row?.label.trim()) {
        setBanner({ tone: "error", text: `Link #${i + 1} is missing an English label.` });
        return;
      }
      if (!sanitizePublicNavHref(row.href)) {
        setBanner({
          tone: "error",
          text: `Link #${i + 1} has an invalid URL. Use /path or https://...`,
        });
        return;
      }
    }

    setSaving(true);
    try {
      const response = await fetch("/api/super-admin/navigation/public-navbar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          items: items.map((item) => ({
            id: item.id,
            label: item.label.trim(),
            labelBn: (item.labelBn ?? "").trim() || undefined,
            href: item.href.trim(),
            isVisible: item.isVisible,
            openInNewTab: Boolean(item.openInNewTab),
          })),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
        items?: PublicNavbarMenuItem[];
        isCustom?: boolean;
        updatedAt?: string | null;
      } | null;

      if (!response.ok || !data?.items) {
        setBanner({
          tone: "error",
          text: data?.error ?? "Could not save public navbar menu.",
        });
        return;
      }

      setSavedItems(data.items);
      setItems(data.items);
      setIsCustom(Boolean(data.isCustom));
      setUpdatedAt(data.updatedAt ?? null);
      setBanner({
        tone: "success",
        text: data.message ?? "Public navbar menu saved and live on the website.",
      });
      router.refresh();
    } catch {
      setBanner({ tone: "error", text: "Network error while saving navbar menu." });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const confirmed = window.confirm(
      "Reset the public header navbar back to the default CMS pages?",
    );
    if (!confirmed) return;

    setBanner(null);
    setAddError(null);
    setResetting(true);
    try {
      const response = await fetch("/api/super-admin/navigation/public-navbar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
        items?: PublicNavbarMenuItem[];
        isCustom?: boolean;
        updatedAt?: string | null;
      } | null;

      if (!response.ok || !data?.items) {
        setBanner({
          tone: "error",
          text: data?.error ?? "Could not reset public navbar menu.",
        });
        return;
      }

      setSavedItems(data.items);
      setItems(data.items);
      setIsCustom(false);
      setUpdatedAt(null);
      setBanner({
        tone: "success",
        text: data.message ?? "Public navbar reset to CMS defaults.",
      });
      router.refresh();
    } catch {
      setBanner({ tone: "error", text: "Network error while resetting navbar menu." });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {banner ? (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            banner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          }`}
          role="status"
        >
          {banner.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="font-medium">{banner.text}</span>
        </div>
      ) : null}

      {/* Live Preview Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-muted/30">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200">
              <Sparkles className="mr-1 size-3" />
              Live preview
            </Badge>
            <Badge variant="outline">
              {visibleItems.length} / {items.length} visible
            </Badge>
            <Badge variant={isCustom ? "secondary" : "outline"}>
              {isCustom ? "Custom menu active" : "Using CMS defaults"}
            </Badge>
          </div>
          <div className="inline-flex items-center rounded-full border border-border bg-muted/60 p-0.5 text-xs font-semibold">
            <button
              className={`rounded-full px-3 py-1 transition-colors ${
                previewLocale === "en"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setPreviewLocale("en")}
              type="button"
            >
              EN
            </button>
            <button
              className={`rounded-full px-3 py-1 transition-colors ${
                previewLocale === "bn"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setPreviewLocale("bn")}
              type="button"
            >
              BN
            </button>
          </div>
        </div>

        <div className="overflow-x-auto p-4">
          <div className="mx-auto flex h-14 min-w-[680px] items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 shadow-sm">
            <div className="inline-flex shrink-0 items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-emerald-700/15 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-950/50">
                <HolyLifeMark size={26} src={brandLogoUrl} />
              </span>
              <span className="whitespace-nowrap text-sm font-bold text-foreground">
                {brandName}
              </span>
            </div>

            <div className="flex min-w-0 flex-1 items-center justify-center">
              <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-border/80 bg-card p-1 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {visibleItems.map((item, idx) => {
                  const displayLabel =
                    previewLocale === "bn" && item.labelBn?.trim()
                      ? item.labelBn.trim()
                      : item.label.trim() || "Untitled";
                  const isExternal = Boolean(
                    item.openInNewTab || item.href.trim().startsWith("https://"),
                  );
                  return (
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                        idx === 0
                          ? "bg-emerald-50 font-semibold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "text-muted-foreground"
                      }`}
                      key={item.id}
                    >
                      <span>{displayLabel}</span>
                      {isExternal ? (
                        <ExternalLink aria-hidden="true" className="size-2.5 opacity-70" />
                      ) : null}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="flex size-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                <PackageSearch className="size-3.5" />
              </span>
              <span className="flex size-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                <ShoppingBag className="size-3.5" />
              </span>
              <span className="inline-flex h-7 items-center rounded-full bg-[#0e5849] px-2.5 text-[11px] font-semibold text-white">
                {previewLocale === "bn" ? "অ্যাকাউন্ট" : "Account"}
              </span>
            </div>
          </div>
          {visibleItems.length > 7 ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Tip: {visibleItems.length} links are visible — wide desktop headers scroll smoothly inside the center pill, and smaller screens show all links in the mobile drawer.
            </p>
          ) : null}
        </div>
      </div>

      {/* Menu Items List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Header menu links</h3>
            <p className="text-xs text-muted-foreground">
              Reorder, rename (English &amp; Bangla), change URLs, hide temporarily, or remove links.
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-[11px]">
            {items.length} / {MAX_PUBLIC_NAVBAR_ITEMS}
          </Badge>
        </div>

        <div className="space-y-2.5">
          {items.map((item, index) => {
            const isExternal = item.href.trim().startsWith("https://");
            const hrefInvalid = !sanitizePublicNavHref(item.href);

            return (
              <div
                className={`rounded-xl border p-3 transition-colors ${
                  item.isVisible
                    ? "border-border bg-card"
                    : "border-dashed border-border bg-muted/40 opacity-75"
                }`}
                key={item.id}
              >
                <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_auto]">
                  {/* Order controls */}
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-muted px-1.5 text-xs font-semibold tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <Button
                      aria-label={`Move ${item.label || "link"} up`}
                      className="size-8"
                      disabled={index === 0}
                      onClick={() => moveItem(index, -1)}
                      size="icon"
                      title="Move up"
                      type="button"
                      variant="outline"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      aria-label={`Move ${item.label || "link"} down`}
                      className="size-8"
                      disabled={index === items.length - 1}
                      onClick={() => moveItem(index, 1)}
                      size="icon"
                      title="Move down"
                      type="button"
                      variant="outline"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                  </div>

                  {/* EN Label */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-muted-foreground lg:sr-only">
                      English label
                    </label>
                    <Input
                      aria-label={`English label for item ${index + 1}`}
                      maxLength={60}
                      onChange={(e) => updateItem(item.id, { label: e.target.value })}
                      placeholder="English label (e.g. Services)"
                      value={item.label}
                    />
                  </div>

                  {/* BN Label */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-muted-foreground lg:sr-only">
                      Bangla label
                    </label>
                    <Input
                      aria-label={`Bangla label for item ${index + 1}`}
                      maxLength={60}
                      onChange={(e) => updateItem(item.id, { labelBn: e.target.value })}
                      placeholder="বাংলা লেবেল (optional)"
                      value={item.labelBn ?? ""}
                    />
                  </div>

                  {/* URL */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-muted-foreground lg:sr-only">
                      URL or path
                    </label>
                    <div className="relative">
                      <Input
                        aria-label={`URL for item ${index + 1}`}
                        className={`font-mono text-xs ${
                          hrefInvalid ? "border-rose-500 focus-visible:ring-rose-500/30" : ""
                        }`}
                        maxLength={240}
                        onChange={(e) => {
                          const value = e.target.value;
                          updateItem(item.id, {
                            href: value,
                            ...(value.trim().startsWith("https://") ? { openInNewTab: true } : {}),
                          });
                        }}
                        placeholder="/path or https://..."
                        value={item.href}
                      />
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {!item.isVisible ? (
                      <Badge className="mr-1 text-[10px]" variant="secondary">
                        Hidden
                      </Badge>
                    ) : null}
                    {isExternal ? (
                      <Badge className="mr-1 text-[10px]" variant="outline">
                        External
                      </Badge>
                    ) : null}
                    <Button
                      aria-label={item.isVisible ? `Hide ${item.label}` : `Show ${item.label}`}
                      className={`size-8 ${
                        item.isVisible
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "text-muted-foreground"
                      }`}
                      onClick={() => toggleVisible(item)}
                      size="icon"
                      title={item.isVisible ? "Visible (click to hide)" : "Hidden (click to show)"}
                      type="button"
                      variant="outline"
                    >
                      {item.isVisible ? (
                        <Eye className="size-3.5" />
                      ) : (
                        <EyeOff className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      aria-label={`Toggle open in new tab for ${item.label}`}
                      className={`size-8 ${
                        item.openInNewTab
                          ? "border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                          : "text-muted-foreground"
                      }`}
                      onClick={() =>
                        updateItem(item.id, { openInNewTab: !item.openInNewTab })
                      }
                      size="icon"
                      title={item.openInNewTab ? "Opens in new tab" : "Opens in same tab"}
                      type="button"
                      variant="outline"
                    >
                      <ExternalLink className="size-3.5" />
                    </Button>
                    <Button
                      aria-label={`Remove ${item.label}`}
                      className="size-8 text-muted-foreground hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:border-rose-900 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                      onClick={() => removeItem(item.id)}
                      size="icon"
                      title="Remove link"
                      type="button"
                      variant="outline"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                {hrefInvalid ? (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    Use an internal path starting with <code>/</code> or an <code>https://</code> URL.
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Link Section */}
      <div className="space-y-4 rounded-2xl border border-border bg-muted/25 p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Add a navbar link</h3>
          <p className="text-xs text-muted-foreground">
            Add any internal route (like <code>/services</code>) or external <code>https://</code> link.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1.3fr_auto]">
          <Input
            aria-label="New link English label"
            maxLength={60}
            onChange={(e) => {
              setNewLabel(e.target.value);
              setAddError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="English label (e.g. Packages)"
            value={newLabel}
          />
          <Input
            aria-label="New link Bangla label"
            maxLength={60}
            onChange={(e) => {
              setNewLabelBn(e.target.value);
              setAddError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="বাংলা লেবেল (optional)"
            value={newLabelBn}
          />
          <Input
            aria-label="New link URL"
            className="font-mono text-xs"
            maxLength={240}
            onChange={(e) => handleHrefChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="/packages or https://example.com"
            value={newHref}
          />
          <Button
            className="gap-1.5"
            disabled={items.length >= MAX_PUBLIC_NAVBAR_ITEMS}
            onClick={handleAddCustom}
            type="button"
            variant="secondary"
          >
            <Plus className="size-4" />
            Add link
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              checked={newOpenInNewTab}
              className="size-3.5 rounded border-border accent-[#0e5849]"
              onChange={(e) => setNewOpenInNewTab(e.target.checked)}
              type="checkbox"
            />
            Open in new tab
          </label>
          {addError ? (
            <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {addError}
            </span>
          ) : null}
        </div>

        {/* Quick add presets */}
        <div className="space-y-2 border-t border-border/70 pt-3">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Quick-add existing pages
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_PUBLIC_NAV_LINKS.map((preset) => {
              const alreadyAdded = addedHrefs.has(preset.href);
              return (
                <button
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    alreadyAdded
                      ? "cursor-default border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-border bg-card text-foreground hover:border-emerald-400 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30"
                  }`}
                  disabled={alreadyAdded || items.length >= MAX_PUBLIC_NAVBAR_ITEMS}
                  key={preset.href}
                  onClick={() => handleQuickAdd(preset)}
                  type="button"
                >
                  {alreadyAdded ? (
                    <Check className="size-3" />
                  ) : (
                    <Plus className="size-3 opacity-70" />
                  )}
                  <span>{preset.label}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {preset.labelBn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Save / Reset Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          {isDirty ? (
            <>
              <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                Unsaved changes — click Save to publish
              </span>
            </>
          ) : formattedUpdated ? (
            <span className="text-muted-foreground">
              Last saved: {formattedUpdated}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {isCustom ? "Custom menu synced with public site." : "Showing default CMS navigation."}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty ? (
            <Button
              disabled={saving || resetting}
              onClick={() => {
                setItems(savedItems);
                setBanner(null);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              Discard changes
            </Button>
          ) : null}
          <Button
            className="gap-1.5"
            disabled={saving || resetting || (!isCustom && !isDirty)}
            onClick={handleReset}
            size="sm"
            type="button"
            variant="outline"
          >
            {resetting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RotateCcw className="size-3.5" />
            )}
            Reset to defaults
          </Button>
          <Button
            className="gap-1.5 bg-[#0e5849] text-white hover:bg-[#0b473b] dark:bg-emerald-700 dark:hover:bg-emerald-600"
            disabled={saving || resetting}
            onClick={handleSave}
            size="sm"
            type="button"
          >
            {saving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save navbar menu
          </Button>
        </div>
      </div>
    </div>
  );
}
