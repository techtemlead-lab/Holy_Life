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
    <div className="topbar-search workspace-search" ref={rootRef}>
      <Icon name="search" size={18} />
      <input
        aria-autocomplete="list"
        aria-controls="workspace-search-results"
        aria-expanded={open && Boolean(query.trim())}
        aria-label={locale === "bn" ? "এই ওয়ার্কস্পেসে খুঁজুন" : "Search this workspace"}
        autoComplete="off"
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
      <kbd>Ctrl K</kbd>

      {open && query.trim() ? (
        <div className="workspace-search-popover" id="workspace-search-results" role="listbox">
          <div className="workspace-search-heading">
            <strong>{locale === "bn" ? "ওয়ার্কস্পেস ফলাফল" : "Workspace results"}</strong>
            <span>{results.length}</span>
          </div>
          {results.length ? (
            <div className="workspace-search-results">
              {results.map((item) => (
                <Link
                  className="workspace-search-result"
                  href={item.href}
                  key={item.href}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                  }}
                  role="option"
                >
                  <span className="workspace-search-result-icon"><Icon name="search" size={15} /></span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.trail}</small>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="workspace-search-empty">
              {locale === "bn" ? "কোনো পেজ বা সেকশন পাওয়া যায়নি।" : "No matching page or section."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
