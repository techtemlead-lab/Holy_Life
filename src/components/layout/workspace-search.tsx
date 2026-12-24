"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import type { NavigationItem } from "@/config/navigation";
import { localizeNavigationLabel } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/config";

type WorkspaceSearchItem = {
  href: string;
  label: string;
  trail: string;
};

function flattenNavigation(navigation: NavigationItem[], locale: Locale): WorkspaceSearchItem[] {
  const results: WorkspaceSearchItem[] = [];
  const seen = new Set<string>();

  const visit = (items: NavigationItem[], parents: string[]) => {
    for (const item of items) {
      const label = localizeNavigationLabel(locale, item.label);
      const trailParts = [...parents, label];
      if (item.href && !seen.has(item.href)) {
        seen.add(item.href);
        results.push({ href: item.href, label, trail: trailParts.join(" / ") });
      }
      if (item.children?.length) visit(item.children, trailParts);
    }
  };

  visit(navigation, []);
  return results;
}

export function WorkspaceSearch({ navigation, locale }: { navigation: NavigationItem[]; locale: Locale }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const items = useMemo(() => flattenNavigation(navigation, locale), [navigation, locale]);
  const results = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return [];
    return items
      .filter((item) => `${item.label} ${item.trail} ${item.href}`.toLocaleLowerCase().includes(normalized))
      .slice(0, 8);
  }, [items, query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <div
      className="relative hidden w-full max-w-[320px] items-center gap-2 rounded-lg border border-input bg-secondary/45 px-3 py-1.5 text-sm text-muted-foreground transition focus-within:border-ring focus-within:bg-card focus-within:ring-2 focus-within:ring-ring/20 sm:flex"
      ref={rootRef}
    >
      <Icon name="search" size={18} />
      <input
        aria-autocomplete="list"
        aria-controls="workspace-search-results"
        aria-expanded={open && Boolean(query.trim())}
        aria-label={locale === "bn" ? "এই ওয়ার্কস্পেসে খুঁজুন" : "Search this workspace"}
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={locale === "bn" ? "পেজ বা সেকশন খুঁজুন" : "Search pages or sections"}
        ref={inputRef}
        role="combobox"
        value={query}
      />
      <kbd className="hidden shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline-block">
        Ctrl K
      </kbd>

      {open && query.trim() ? (
        <div
          className="absolute left-0 top-[calc(100%+8px)] z-50 w-full min-w-[290px] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl"
          id="workspace-search-results"
          role="listbox"
        >
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <strong>{locale === "bn" ? "ওয়ার্কস্পেস ফলাফল" : "Workspace results"}</strong>
            <span>{results.length}</span>
          </div>
          {results.length ? (
            <div className="max-h-72 divide-y divide-border/60 overflow-y-auto p-1.5">
              {results.map((item) => (
                <Link
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-secondary"
                  href={item.href}
                  key={item.href}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                  }}
                  role="option"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
                    <Icon name="search" size={15} />
                  </span>
                  <span className="min-w-0">
                    <strong className="block text-xs font-semibold text-foreground">{item.label}</strong>
                    <small className="block truncate text-[11px] text-muted-foreground">{item.trail}</small>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {locale === "bn" ? "কোনো পেজ বা সেকশন পাওয়া যায়নি।" : "No matching page or section."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
